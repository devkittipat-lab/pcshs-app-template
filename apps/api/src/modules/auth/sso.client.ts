import * as oidc from "openid-client";
import { z } from "zod";
import type { SsoErrorCode } from "@pcshs/shared";
import { env } from "../../config/env";
import { HttpError } from "../../lib/http-error";
import type { CentralProfile } from "../users/users.service";

/**
 * ตัวเชื่อมระบบกลาง PCSHS-Core (OpenID Connect · Authorization Code + PKCE) ใช้ openid-client v6
 * ตามคู่มือระบบย่อยของ PCSHS-Core (ยืนยันแล้วจากการต่อจริงของเว็บโรงเรียน PCSHS-Phet 5.0):
 *   · ID token เซ็นด้วย ES256 มีแค่การยืนยันตัวตน (sub, nonce) ข้อมูลผู้ใช้ทั้งหมดอยู่ที่ /me
 *   · client ยืนยันตัวแบบ client_secret_basic · บังคับ PKCE (S256) + state + nonce · callback มี iss มาด้วย
 *   · code ใช้ได้ 60 วินาทีครั้งเดียว (ใช้ซ้ำ = ส่วนกลางเพิกถอน token ของ code นั้น) · access token 5 นาที ไม่มี refresh token
 *   · แลก token ล้มเหลวบ่อยเกินไปโดน 429 (รอ 15 นาที) · ยังไม่มีการออกจากระบบข้ามระบบ
 * ไฟล์นี้ไม่เก็บ token ของส่วนกลาง: ใช้ access token อ่าน /me ครั้งเดียวตอน callback แล้วทิ้ง
 */

/** scope ที่ขอจากส่วนกลาง: school / roles / permissions เป็น scope เฉพาะของ PCSHS-Core */
export const SSO_SCOPES = ["openid", "profile", "email", "school", "roles", "permissions"] as const;

const DISCOVERY_OK_TTL_MS = 10 * 60 * 1000;
/** discovery ล้มแล้วจำไว้สั้นๆ กันยิงส่วนกลางรัวตอนส่วนกลางล่ม (ส่วนกลางมี rate limit) */
const DISCOVERY_FAIL_TTL_MS = 20 * 1000;
const HTTP_TIMEOUT_SECONDS = 15;

type DiscoveryCache = { at: number; config: oidc.Configuration | null };
let cache: DiscoveryCache | null = null;
let inflight: Promise<oidc.Configuration> | null = null;
/** สาเหตุที่อ่าน discovery ไม่ได้ครั้งล่าสุด (ไม่มี secret) ใช้แสดงในหน้าตั้งค่า Callback */
let last_discovery_error: string | null = null;

async function discover(): Promise<oidc.Configuration> {
  try {
    const config = await oidc.discovery(
      new URL(env.CORE_OIDC_ISSUER),
      env.CORE_OIDC_CLIENT_ID,
      { id_token_signed_response_alg: "ES256" },
      oidc.ClientSecretBasic(env.CORE_OIDC_CLIENT_SECRET),
      {
        timeout: HTTP_TIMEOUT_SECONDS,
        // ตรวจลายเซ็น ES256 ของ ID token กับ JWKS ของส่วนกลางด้วย (ค่าเริ่มต้นของไลบรารีตรวจแค่ claim)
        // http อนุญาตเฉพาะ issuer บนเครื่องตัวเอง (env.ts บังคับ https ในโปรดักชันแล้ว)
        execute: [oidc.enableNonRepudiationChecks, ...(env.CORE_OIDC_ISSUER.startsWith("http://") ? [oidc.allowInsecureRequests] : [])],
      },
    );
    cache = { at: Date.now(), config };
    last_discovery_error = null;
    return config;
  } catch (error) {
    cache = { at: Date.now(), config: null };
    last_discovery_error = describeOidcError(error);
    console.error("[sso] อ่าน discovery ของระบบกลางไม่สำเร็จ:", last_discovery_error);
    throw new HttpError("sso_unavailable");
  } finally {
    inflight = null;
  }
}

/** ค่าตั้งของระบบกลาง (แคชต่อโปรเซส: สำเร็จ 10 นาที · ล้มเหลว 20 วินาที) ล้มเหลว = HttpError("sso_unavailable") */
export async function ssoConfig(): Promise<oidc.Configuration> {
  if (cache) {
    const age = Date.now() - cache.at;
    if (cache.config && age < DISCOVERY_OK_TTL_MS) return cache.config;
    if (!cache.config && age < DISCOVERY_FAIL_TTL_MS) throw new HttpError("sso_unavailable");
  }
  inflight ??= discover();
  return inflight;
}

/**
 * อ่าน discovery ใหม่โดยไม่ใช้แคช (ปุ่ม "ตรวจการเชื่อมต่อ" ของหน้าตั้งค่า) ผลใหม่แทนที่แคชของการเข้าสู่ระบบด้วย
 * ล้มเหลว = { ok: false } พร้อมสาเหตุสั้นๆ ที่ไม่มี secret
 */
export async function refreshSsoConfig(): Promise<{ ok: true; config: oidc.Configuration } | { ok: false; reason: string }> {
  try {
    inflight ??= discover();
    return { ok: true, config: await inflight };
  } catch {
    return { ok: false, reason: last_discovery_error ?? "ไม่ทราบสาเหตุ" };
  }
}

/** ผลการลองขอเข้าสู่ระบบกับระบบกลาง (ไม่มีผู้ใช้ ไม่บันทึกคำขอ ไม่ได้ code) */
export type AuthorizationProbe =
  /** ระบบกลางพาไปหน้าเข้าสู่ระบบของตัวเอง = รับ client_id และ callback นี้ */
  | { kind: "accepted" }
  /** ระบบกลางแสดงหน้า error เอง เช่น invalid_redirect_uri (callback ไม่ตรง) · invalid_client (client ผิดหรือถูกปิด) */
  | { kind: "rejected"; error: string }
  /** ระบบกลางส่งกลับมาที่ callback พร้อม ?error= (client และ callback ถูก แต่คำขอมีปัญหาอื่น) */
  | { kind: "error_redirect"; error: string }
  | { kind: "rate_limited" }
  | { kind: "unreachable"; reason: string };

/** อ่านหน้า error ของระบบกลางแค่ส่วนต้น (หน้า error จริงสั้นมาก) */
const MAX_PROBE_BODY = 64 * 1024;

/**
 * ลองเปิดหน้า authorize ของระบบกลางด้วย client_id และ callback ที่ตั้งไว้ แล้วดูว่าระบบกลางตอบอย่างไร (ไม่ตามการ redirect)
 * ระบบกลางจริง: รับ = 303 ไปหน้าเข้าสู่ระบบ · ไม่รับ = 400 หน้า HTML ที่มี <code>invalid_redirect_uri</code> หรือ <code>invalid_client</code>
 */
export async function probeAuthorization(config: oidc.Configuration): Promise<AuthorizationProbe> {
  // ค่าสุ่มชุดใหม่ที่ไม่บันทึกไว้ที่ใด: ต่อให้มี code กลับมา callback ก็ไม่รู้จัก state นี้
  const url = await authorizationUrlFor(config, newSsoChecks());
  let response: Response;
  try {
    response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(HTTP_TIMEOUT_SECONDS * 1000) });
  } catch (error) {
    return { kind: "unreachable", reason: describeOidcError(error) };
  }
  const location = response.headers.get("location");
  const is_redirect = response.status >= 300 && response.status < 400 && location !== null;
  // ไม่อ่านเนื้อหาของคำตอบที่ไม่ใช้ ปิดทิ้งเพื่อคืนการเชื่อมต่อ
  if (response.status === 429 || is_redirect) await response.body?.cancel();
  if (response.status === 429) return { kind: "rate_limited" };

  if (is_redirect && location) {
    const target = new URL(location, url);
    const callback = new URL(env.CORE_OIDC_REDIRECT_URI);
    const error = target.searchParams.get("error");
    if (target.origin === callback.origin && target.pathname === callback.pathname && error) {
      return { kind: "error_redirect", error: error.slice(0, 100) };
    }
    return { kind: "accepted" };
  }

  const body = (await response.text()).slice(0, MAX_PROBE_BODY);
  const error = /<code>\s*([a-z_]{3,60})\s*<\/code>/.exec(body)?.[1] ?? /\b(invalid_[a-z_]+|unauthorized_client)\b/.exec(body)?.[1];
  if (error) return { kind: "rejected", error };
  if (response.ok) return { kind: "accepted" };
  return { kind: "rejected", error: `HTTP ${response.status}` };
}

/** ค่าสุ่มของคำขอหนึ่งครั้ง (state / nonce / PKCE verifier) */
export type SsoChecks = { state: string; nonce: string; codeVerifier: string };

export function newSsoChecks(): SsoChecks {
  return { state: oidc.randomState(), nonce: oidc.randomNonce(), codeVerifier: oidc.randomPKCECodeVerifier() };
}

export async function buildAuthorizationUrl(checks: SsoChecks): Promise<URL> {
  return authorizationUrlFor(await ssoConfig(), checks);
}

async function authorizationUrlFor(config: oidc.Configuration, checks: SsoChecks): Promise<URL> {
  return oidc.buildAuthorizationUrl(config, {
    response_type: "code",
    redirect_uri: env.CORE_OIDC_REDIRECT_URI,
    scope: SSO_SCOPES.join(" "),
    code_challenge: await oidc.calculatePKCECodeChallenge(checks.codeVerifier),
    code_challenge_method: "S256",
    state: checks.state,
    nonce: checks.nonce,
  });
}

const MAX_TEXT = 300;
const MAX_LIST = 200;
/** อ่านแบบไม่ไว้ใจรูป: ฟิลด์ที่ผิดชนิดถือว่าไม่มี (ไม่ทำให้เข้าสู่ระบบล้ม) ยกเว้น sub ที่ต้องมีเสมอ */
const optional_text = z.string().trim().min(1).max(MAX_TEXT).nullish().catch(null);
const text_list = z.array(z.string().trim().min(1).max(100)).max(MAX_LIST).catch([]);
const claims_schema = z.object({
  sub: z.string().min(1).max(MAX_TEXT),
  email: optional_text,
  // ไม่ส่งมา/รูปผิด = null (ไม่ทราบ) ไม่ทำให้เข้าสู่ระบบล้ม
  email_verified: z.union([z.boolean(), z.enum(["true", "false"]).transform((value) => value === "true")]).nullish().catch(null),
  name: optional_text,
  given_name: optional_text,
  family_name: optional_text,
  // บางระบบส่งรหัสเป็นตัวเลข แปลงเป็นข้อความเสมอ
  school_id: z.union([z.string(), z.number()]).transform(String).pipe(z.string().trim().min(1).max(MAX_TEXT)).nullish().catch(null),
  school_code: z.union([z.string(), z.number()]).transform(String).pipe(z.string().trim().min(1).max(MAX_TEXT)).nullish().catch(null),
  school_name: optional_text,
  roles: z.union([text_list, z.string().transform((value) => value.split(/[\s,]+/).filter(Boolean))]).catch([]),
  permissions: z.record(z.string().max(100), text_list).catch({}),
});

/** รวม ID token กับ /me: ส่วนกลางจริงส่งข้อมูลผู้ใช้ที่ /me เท่านั้น ถ้าวันหน้า ID token มีข้อมูลด้วย ค่าจาก /me ทับเสมอ */
function toProfile(id_token_claims: Record<string, unknown>, userinfo: Record<string, unknown>): CentralProfile {
  // ช่องที่ /me ไม่ส่งมา (undefined) ใช้ค่าจาก ID token
  const merged: Record<string, unknown> = { ...id_token_claims };
  for (const [key, value] of Object.entries(userinfo)) if (value !== undefined && value !== null) merged[key] = value;
  const parsed = claims_schema.parse(merged);
  const name = parsed.name ?? ([parsed.given_name, parsed.family_name].filter(Boolean).join(" ") || parsed.email || parsed.sub);
  return {
    sub: parsed.sub,
    email: parsed.email ?? null,
    email_verified: parsed.email_verified ?? null,
    name,
    given_name: parsed.given_name ?? null,
    family_name: parsed.family_name ?? null,
    school_id: parsed.school_id ?? null,
    school_code: parsed.school_code ?? null,
    school_name: parsed.school_name ?? null,
    roles: [...new Set(parsed.roles)],
    permissions: parsed.permissions,
  };
}

/**
 * ขั้น callback: แลก code เป็น token (ไลบรารีตรวจ iss/state/PKCE และ ID token: ลายเซ็น ES256 · iss · aud · exp · nonce)
 * แล้วอ่าน /me (ตรวจว่า sub ตรงกับ ID token) คืนข้อมูลผู้ใช้ ไม่คืน token ใดๆ
 * callback_search = query string ของคำขอ callback จริง (?code=...&state=...&iss=...)
 */
export async function completeAuthorization(callback_search: string, checks: SsoChecks): Promise<CentralProfile> {
  const config = await ssoConfig();
  const current_url = new URL(env.CORE_OIDC_REDIRECT_URI);
  current_url.search = callback_search;
  const tokens = await oidc.authorizationCodeGrant(config, current_url, {
    pkceCodeVerifier: checks.codeVerifier,
    expectedState: checks.state,
    expectedNonce: checks.nonce,
    idTokenExpected: true,
  });
  const claims = tokens.claims();
  if (!claims) throw new Error("ระบบกลางไม่ส่ง ID token กลับมา");
  const userinfo = await oidc.fetchUserInfo(config, tokens.access_token, claims.sub);
  return toProfile(claims, userinfo);
}

/** รหัสข้อผิดพลาดที่ส่วนกลางส่งกลับมาทาง callback (?error=) → รหัสที่แสดงให้ผู้ใช้ */
export function ssoErrorFromCallback(error: string): SsoErrorCode {
  return error === "access_denied" ? "sso_access_denied" : "sso_failed";
}

/** แปลงข้อผิดพลาดของ openid-client เป็นรหัสที่แสดงให้ผู้ใช้ (รายละเอียดอยู่ใน log ฝั่งเซิร์ฟเวอร์เท่านั้น) */
export function ssoErrorFromException(error: unknown): SsoErrorCode {
  if (error instanceof HttpError && error.code === "sso_unavailable") return "sso_unavailable";
  if (error instanceof oidc.ResponseBodyError || error instanceof oidc.WWWAuthenticateChallengeError) {
    return error.status === 429 ? "sso_rate_limited" : "sso_failed";
  }
  if (error instanceof oidc.AuthorizationResponseError) return ssoErrorFromCallback(error.error);
  if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError" || /fetch failed/i.test(error.message))) {
    return "sso_unavailable";
  }
  return "sso_failed";
}

/**
 * ข้อความสำหรับ log: ชื่อชนิด รหัส และสถานะ HTTP เท่านั้น ไม่ใส่ข้อความเต็มของคำขอ/คำตอบ (อาจมี code หรือ token)
 * และลบ client secret ที่อาจติดมาในข้อความ
 */
export function describeOidcError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const record = error as Error & { code?: unknown; error?: unknown; status?: unknown };
  const parts = [error.name, record.code, record.error, record.status, error.message.slice(0, 200)].filter(
    (part) => part !== undefined && part !== "",
  );
  return parts.map(String).join(" · ").split(env.CORE_OIDC_CLIENT_SECRET).join("[ลบแล้ว]");
}
