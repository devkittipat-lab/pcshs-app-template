import { and, count, desc, eq, gt, gte, isNull, lt, max } from "drizzle-orm";
import { login_events, refresh_tokens, sso_requests } from "@pcshs/db";
import type { LoginEventType } from "@pcshs/shared";
import { db } from "../../lib/db";

// revoked_at ของการเพิกถอนที่ "ไม่ใช่การหมุน" (ออกจากระบบ/เพิกถอนทั้งหมด) ย้อนไปไกลเกินช่วงผ่อนผันที่เป็นไปได้ใดๆ (1 ชั่วโมง)
export const OUTSIDE_GRACE_MS = 60 * 60 * 1000;

export const auth_repository = {
  async saveRefreshToken(token: { id: string; userId: string; expiresAt: Date; sessionStartedAt: Date }) {
    await db.insert(refresh_tokens).values({
      id: token.id,
      user_id: token.userId,
      expires_at: token.expiresAt,
      session_started_at: token.sessionStartedAt,
    });
  },
  /** เพิกถอนเฉพาะใบที่ยังใช้ได้ — คืน undefined ถ้าถูกใช้/เพิกถอนไปแล้ว (อะตอมมิก) */
  async revokeIfActive(id: string) {
    const [row] = await db
      .update(refresh_tokens)
      .set({ revoked_at: new Date() })
      .where(and(eq(refresh_tokens.id, id), isNull(refresh_tokens.revoked_at), gt(refresh_tokens.expires_at, new Date())))
      .returning({ userId: refresh_tokens.user_id, startedAt: refresh_tokens.session_started_at });
    return row;
  },
  /**
   * เพิกถอนเพราะออกจากระบบ (ไม่ใช่การหมุน): ตั้ง revoked_at ย้อนไปนอกช่วงผ่อนผันเสมอ
   * ไม่งั้น refresh token ที่เพิ่งออกจากระบบไปจะถูกนำกลับมาใช้ได้ภายในช่วงผ่อนผันของ findRotatedWithin
   */
  async revokeForLogout(id: string) {
    await db
      .update(refresh_tokens)
      .set({ revoked_at: new Date(Date.now() - OUTSIDE_GRACE_MS) })
      .where(and(eq(refresh_tokens.id, id), isNull(refresh_tokens.revoked_at)));
  },
  async revokeAllForUser(user_id: string) {
    await db
      .update(refresh_tokens)
      .set({ revoked_at: new Date(Date.now() - OUTSIDE_GRACE_MS) })
      .where(and(eq(refresh_tokens.user_id, user_id), isNull(refresh_tokens.revoked_at)));
  },
  /** refresh token ที่เพิ่งถูกหมุน (revoked_at อยู่ในช่วงผ่อนผัน) และยังไม่หมดอายุ — ใช้รับสองแท็บที่ refresh พร้อมกัน */
  async findRotatedWithin(id: string, grace_seconds: number) {
    if (grace_seconds <= 0) return undefined;
    const [row] = await db
      .select({ userId: refresh_tokens.user_id, startedAt: refresh_tokens.session_started_at })
      .from(refresh_tokens)
      .where(
        and(
          eq(refresh_tokens.id, id),
          gt(refresh_tokens.revoked_at, new Date(Date.now() - grace_seconds * 1000)),
          gt(refresh_tokens.expires_at, new Date()),
        ),
      );
    return row;
  },

  async saveSsoRequest(request: {
    id: string;
    stateHash: string;
    bindHash: string;
    nonce: string;
    codeVerifier: string;
    returnTo: string;
    expiresAt: Date;
  }) {
    await db.insert(sso_requests).values({
      id: request.id,
      state_hash: request.stateHash,
      bind_hash: request.bindHash,
      nonce: request.nonce,
      code_verifier: request.codeVerifier,
      return_to: request.returnTo,
      expires_at: request.expiresAt,
    });
  },
  /** ดึงคำขอ SSO ออก (ลบพร้อมคืนค่าในคำสั่งเดียว) ใช้ได้ครั้งเดียว: callback ซ้ำหรือแข่งกันสองโปรเซส มีคนได้แถวคนเดียว */
  async consumeSsoRequest(state_hash: string) {
    const [row] = await db
      .delete(sso_requests)
      .where(eq(sso_requests.state_hash, state_hash))
      .returning({
        bindHash: sso_requests.bind_hash,
        nonce: sso_requests.nonce,
        codeVerifier: sso_requests.code_verifier,
        returnTo: sso_requests.return_to,
        expiresAt: sso_requests.expires_at,
      });
    return row;
  },

  async recordLoginEvent(event: {
    userId: string | null;
    eventType: LoginEventType;
    failureReason?: string;
    ipAddress: string | null;
    deviceName: string;
    userAgent: string | null;
  }) {
    await db.insert(login_events).values({
      user_id: event.userId,
      event_type: event.eventType,
      failure_reason: event.failureReason ?? null,
      ip_address: event.ipAddress,
      device_name: event.deviceName,
      user_agent: event.userAgent,
    });
  },

  /** สถิติการเข้าสู่ระบบของทั้งแอป (ไม่ระบุตัวบุคคล): สำเร็จครั้งล่าสุด และจำนวนที่ล้มเหลวแยกตามรหัสตั้งแต่ `since` */
  async loginStats(since: Date) {
    const [[last], failures] = await Promise.all([
      db.select({ at: max(login_events.created_at) }).from(login_events).where(eq(login_events.event_type, "login")),
      db
        .select({ code: login_events.failure_reason, count: count() })
        .from(login_events)
        .where(and(eq(login_events.event_type, "login_failed"), gte(login_events.created_at, since)))
        .groupBy(login_events.failure_reason)
        .orderBy(desc(count())),
    ]);
    return { lastSuccessAt: last?.at ?? null, failures };
  },

  /** ลบคำขอ SSO และ refresh token ที่หมดอายุแล้ว (ใบที่ถูกเพิกถอนแต่ยังไม่หมดอายุเก็บไว้ เพราะใช้ตรวจการใช้ซ้ำ) */
  async purgeExpired() {
    const now = new Date();
    await db.delete(sso_requests).where(lt(sso_requests.expires_at, now));
    await db.delete(refresh_tokens).where(lt(refresh_tokens.expires_at, now));
  },
};
