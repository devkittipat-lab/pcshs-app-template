import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { AuthSession, SsoErrorCode, User } from "@pcshs/shared";
import { env } from "../../config/env";
import { clampUserAgent, describeDevice } from "../../lib/device-name";
import { HttpError } from "../../lib/http-error";
import { app_managers_service } from "../app-managers/app-managers.service";
import { system_managers_service } from "../system-managers/system-managers.service";
import { users_service } from "../users/users.service";
import { SSO_REQUEST_TTL_MS } from "./auth.cookies";
import { auth_repository as repo } from "./auth.repository";
import {
  buildAuthorizationUrl,
  completeAuthorization,
  describeOidcError,
  newSsoChecks,
  probeAuthorization,
  refreshSsoConfig,
  ssoConfig,
  ssoErrorFromCallback,
  ssoErrorFromException,
  type AuthorizationProbe,
} from "./sso.client";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "./tokens";

const MS_PER_HOUR = 3_600_000;
/** state ที่ยาวเกินนี้ไม่ใช่ของเราแน่นอน (ไม่ต้องไปค้นในฐานข้อมูล) */
const MAX_STATE_LENGTH = 512;

/** ข้อมูลของคำขอที่ใช้บันทึกประวัติ (IP และ user agent) */
export type RequestContext = { ip: string | null; userAgent: string | undefined };

export type IssuedSession = { session: AuthSession; refreshToken: string; refreshExpiresAt: Date };

/** ผลของ callback: ได้ session แล้วพากลับไป returnTo หรือพากลับหน้า login พร้อมรหัสข้อผิดพลาด */
/** ผลตรวจการเชื่อมต่อระบบกลาง (หน้าตั้งค่า Callback) authorization = null เมื่อต่อระบบกลางไม่ได้ตั้งแต่ discovery */
export type CentralConnectionCheck = {
  discovery: { ok: true; elapsedMs: number } | { ok: false; reason: string };
  authorization: AuthorizationProbe | null;
};

export type SsoOutcome = { kind: "session"; issued: IssuedSession; returnTo: string } | { kind: "error"; code: SsoErrorCode };

function hashToken(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** คุกกี้ที่เบราว์เซอร์ส่งมาตรงกับแฮชที่เก็บไว้ไหม (เทียบแบบเวลาคงที่) */
function bindMatches(cookie_value: string | undefined, bind_hash: string): boolean {
  if (!cookie_value) return false;
  const actual = Buffer.from(hashToken(cookie_value), "hex");
  const expected = Buffer.from(bind_hash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** session มีเพดานอายุนับจากเข้าสู่ระบบผ่าน SSO จริง ต่ออายุกี่ครั้งก็ไม่เลื่อน */
async function issueSession(user: User, started_at: Date): Promise<IssuedSession> {
  const refresh_expires_at = new Date(started_at.getTime() + env.SESSION_MAX_HOURS * MS_PER_HOUR);
  if (refresh_expires_at.getTime() <= Date.now()) throw new HttpError("invalid_refresh_token");
  const jti = randomUUID();
  await repo.saveRefreshToken({ id: jti, userId: user.id, expiresAt: refresh_expires_at, sessionStartedAt: started_at });
  const [access_token, refresh_token] = await Promise.all([signAccessToken(user), signRefreshToken(user.id, jti, refresh_expires_at)]);
  return { session: { user, access_token }, refreshToken: refresh_token, refreshExpiresAt: refresh_expires_at };
}

async function recordEvent(
  context: RequestContext,
  event: { userId: string | null; eventType: "login" | "login_failed" | "logout"; failureReason?: string },
) {
  try {
    await repo.recordLoginEvent({
      ...event,
      ipAddress: context.ip,
      deviceName: describeDevice(context.userAgent),
      userAgent: clampUserAgent(context.userAgent),
    });
  } catch (error) {
    // บันทึกประวัติไม่ได้ไม่ควรทำให้เข้า/ออกจากระบบล้ม
    console.error("[auth] บันทึกประวัติการเข้าสู่ระบบไม่สำเร็จ", error);
  }
}

export const auth_service = {
  /**
   * เริ่มเข้าสู่ระบบผ่านระบบกลาง: สร้าง state / nonce / PKCE เก็บลงฐานข้อมูล (state และคุกกี้ผูกเบราว์เซอร์เก็บเป็นแฮช)
   * คืนที่อยู่หน้าเข้าสู่ระบบของส่วนกลาง และค่าคุกกี้ผูกเบราว์เซอร์ที่ผู้เรียกต้องตั้งให้เบราว์เซอร์
   */
  async startSso(return_to: string): Promise<{ authorizationUrl: string; bindToken: string }> {
    const checks = newSsoChecks();
    const authorization_url = await buildAuthorizationUrl(checks);
    const bind_token = randomBytes(24).toString("base64url");
    await repo.saveSsoRequest({
      id: randomUUID(),
      stateHash: hashToken(checks.state),
      bindHash: hashToken(bind_token),
      nonce: checks.nonce,
      codeVerifier: checks.codeVerifier,
      returnTo: return_to,
      expiresAt: new Date(Date.now() + SSO_REQUEST_TTL_MS),
    });
    return { authorizationUrl: authorization_url.href, bindToken: bind_token };
  },

  /**
   * ระบบกลางส่งเบราว์เซอร์กลับมา: ตรวจคำขอ (ใช้ครั้งเดียว ยังไม่หมดอายุ เบราว์เซอร์เดียวกับที่เริ่ม) แลก code อ่าน userinfo
   * แล้วบันทึกข้อมูลผู้ใช้ล่าสุดจากส่วนกลางและออก session ของแอปนี้ ไม่โยนข้อผิดพลาดของ SSO (คืนเป็นรหัสให้พากลับหน้า login)
   */
  async completeSso(
    input: { state: string | undefined; error: string | undefined; search: string; bindCookie: string | undefined },
    context: RequestContext,
  ): Promise<SsoOutcome> {
    // state ไม่มี/ไม่รู้จัก = ลิงก์ที่ไม่ได้มาจากการกดเข้าสู่ระบบ หรือหมดอายุแล้ว (ไม่บันทึกประวัติ กันบอทเขียนฐานข้อมูลรัว)
    if (!input.state || input.state.length > MAX_STATE_LENGTH) return { kind: "error", code: "sso_expired" };
    const request = await repo.consumeSsoRequest(hashToken(input.state));
    if (!request) return { kind: "error", code: "sso_expired" };

    const fail = async (code: SsoErrorCode): Promise<SsoOutcome> => {
      await recordEvent(context, { userId: null, eventType: "login_failed", failureReason: code });
      return { kind: "error", code };
    };
    if (request.expiresAt.getTime() <= Date.now()) return fail("sso_expired");
    if (!bindMatches(input.bindCookie, request.bindHash)) return fail("sso_browser_mismatch");
    if (input.error) return fail(ssoErrorFromCallback(input.error));

    let profile;
    try {
      profile = await completeAuthorization(input.search, {
        state: input.state,
        nonce: request.nonce,
        codeVerifier: request.codeVerifier,
      });
    } catch (error) {
      console.warn("[sso] แลก code / อ่านข้อมูลผู้ใช้ไม่สำเร็จ:", describeOidcError(error));
      return fail(ssoErrorFromException(error));
    }

    const user = await users_service.syncFromCentral(profile);
    // ผูกคำเชิญผู้จัดการระบบแบบอีเมล (ล้มเหลวได้ ไม่ให้กระทบการเข้าสู่ระบบ)
    await system_managers_service.bindInviteOnLogin(user.id, profile.email, profile.email_verified);
    // ผูกคำเชิญผู้จัดการโรงเรียน/กลุ่มแบบอีเมล (กติกาเดียวกัน ล้มเหลวได้)
    await app_managers_service.bindInviteOnLogin(user.id, profile.email, profile.email_verified);
    const issued = await issueSession(user, new Date());
    await recordEvent(context, { userId: user.id, eventType: "login" });
    return { kind: "session", issued, returnTo: request.returnTo };
  },

  /**
   * หมุน refresh token: ใบเก่าใช้ได้ครั้งเดียว ถ้าถูกใช้ซ้ำ = ถูกขโมย → เพิกถอนทั้งหมดของผู้ใช้
   * ยกเว้นใบที่เพิ่งถูกหมุนไปภายในช่วงผ่อนผัน (REFRESH_GRACE_SECONDS) เช่น สองแท็บ refresh พร้อมกันด้วยคุกกี้ใบเดียว
   */
  async refresh(token: string): Promise<IssuedSession> {
    const claims = await verifyRefreshToken(token);
    const revoked = await repo.revokeIfActive(claims.jti);
    if (revoked) return issueSession(await users_service.getById(revoked.userId), revoked.startedAt);

    const rotated = await repo.findRotatedWithin(claims.jti, env.REFRESH_GRACE_SECONDS);
    if (rotated) return issueSession(await users_service.getById(rotated.userId), rotated.startedAt);

    await repo.revokeAllForUser(claims.userId);
    throw new HttpError("refresh_token_reused");
  },

  /** ออกจากแอปนี้ (เพิกถอน refresh token) ไม่มีผลกับ session ที่ระบบกลาง */
  async logout(token: string | undefined, context: RequestContext): Promise<void> {
    if (token) {
      try {
        const { jti, userId } = await verifyRefreshToken(token);
        await repo.revokeForLogout(jti);
        await recordEvent(context, { userId, eventType: "logout" });
      } catch {
        /* token เสียหรือหมดอายุอยู่แล้ว — ถือว่าออกจากระบบแล้ว */
      }
    }
  },

  /** สถิติการเข้าสู่ระบบผ่านระบบกลางตั้งแต่ `since` (หน้าตั้งค่า Callback) */
  loginStats(since: Date) {
    return repo.loginStats(since);
  },

  /**
   * ระบบกลางใช้ได้หรือไม่ (แถบสถานะบนหน้าเว็บ): ใช้ค่าตั้งที่แคชไว้ของการเข้าสู่ระบบ (สำเร็จ 10 นาที · ล้มเหลว 20 วินาที)
   * จึงไม่ยิงระบบกลางทุกครั้งที่มีคนเปิดหน้าเว็บ
   */
  async isCentralReachable(): Promise<boolean> {
    try {
      await ssoConfig();
      return true;
    } catch {
      return false;
    }
  },

  /**
   * ตรวจกับระบบกลางจริง: อ่าน discovery ใหม่ แล้วลองเปิดหน้าขอเข้าสู่ระบบด้วย client_id และ callback ที่ตั้งไว้
   * ไม่สร้างคำขอ SSO ในฐานข้อมูล และไม่แลก token (การแลก token ที่ล้มเหลวนับรวมใน rate limit ของระบบกลาง)
   */
  async checkCentralConnection(): Promise<CentralConnectionCheck> {
    const started_at = Date.now();
    const discovery = await refreshSsoConfig();
    if (!discovery.ok) return { discovery, authorization: null };
    const elapsed_ms = Date.now() - started_at;
    return { discovery: { ok: true, elapsedMs: elapsed_ms }, authorization: await probeAuthorization(discovery.config) };
  },
};
