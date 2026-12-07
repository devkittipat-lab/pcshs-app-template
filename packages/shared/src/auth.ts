import { z } from "zod";
import type { User } from "./user";

/** ผลลัพธ์ refresh — refresh token อยู่ใน httpOnly cookie ไม่ส่งใน body */
export type AuthSession = { user: User; access_token: string };

/** path ภายในเว็บที่จะพากลับไปหลังเข้าสู่ระบบสำเร็จ (ต้องขึ้นต้นด้วย / เดียว กันการพาออกไปเว็บอื่น) */
export const DEFAULT_RETURN_TO = "/dashboard";
const MAX_RETURN_TO_LENGTH = 300;

/** ค่าที่ผิดรูปแบบหรือไม่ส่งมา = กลับหน้าแรก (ไม่ตอบ 400 เพราะเป็นแค่ปลายทางหลังเข้าสู่ระบบ) */
export const return_to_schema = z
  .string()
  .max(MAX_RETURN_TO_LENGTH)
  .regex(/^\/(?![/\\])[^\s\\]*$/)
  .catch(DEFAULT_RETURN_TO);

/** GET /auth/login?return_to=/dashboard/... (เว็บพาเบราว์เซอร์ไปที่ลิงก์นี้ตรงๆ API ส่งต่อไปหน้าเข้าสู่ระบบของระบบกลาง) */
export const sso_login_query_schema = z.object({ return_to: return_to_schema });

/**
 * รหัสข้อผิดพลาดของการเข้าสู่ระบบผ่านระบบกลาง: API ส่งกลับมาที่หน้าเว็บเป็น /login?error=<รหัส>
 * (/auth/login และ /auth/callback เป็นการเด้งเบราว์เซอร์ ตอบ JSON ไม่ได้) เว็บแสดงข้อความจาก SSO_ERROR_MESSAGES
 */
export const SSO_ERROR_CODES = [
  "sso_unavailable",
  "sso_expired",
  "sso_browser_mismatch",
  "sso_access_denied",
  "sso_rate_limited",
  "sso_failed",
] as const;
export type SsoErrorCode = (typeof SSO_ERROR_CODES)[number];

// ข้อความสำหรับผู้ใช้ทั่วไป: บอกว่าต้องทำอะไรต่อ ไม่ใช้ศัพท์เทคนิค (สาเหตุละเอียดดูจากรหัสใน log และหน้าตั้งค่า Callback)
export const SSO_ERROR_MESSAGES: Record<SsoErrorCode, string> = {
  sso_unavailable: "ตอนนี้ต่อบริการเข้าสู่ระบบไม่ได้ รอสักครู่แล้วกดเข้าสู่ระบบอีกครั้ง",
  sso_expired: "ใช้เวลานานเกินไป หรือกดย้อนกลับมาหน้าเดิม ให้กดเข้าสู่ระบบใหม่อีกครั้ง",
  sso_browser_mismatch: "ให้กดเข้าสู่ระบบใหม่ โดยใช้แท็บเดียวและเบราว์เซอร์เดิมจนเสร็จ",
  // access_denied ของ PCSHS Data Center = ผู้ใช้กด "ไม่อนุญาต" ที่หน้าขออนุญาต (เห็นครั้งแรกที่เข้าระบบนี้)
  sso_access_denied: "คุณกด \"ไม่อนุญาต\" ไว้ ถ้าจะใช้ระบบนี้ ให้กดเข้าสู่ระบบอีกครั้งแล้วกด \"อนุญาต\"",
  sso_rate_limited: "กดเข้าสู่ระบบบ่อยเกินไป รอสักครู่แล้วลองใหม่",
  sso_failed: "ลองกดเข้าสู่ระบบอีกครั้ง ถ้ายังไม่ได้ให้ติดต่อผู้ดูแลระบบของโรงเรียน",
};

export function isSsoErrorCode(value: unknown): value is SsoErrorCode {
  return typeof value === "string" && (SSO_ERROR_CODES as readonly string[]).includes(value);
}

/** เหตุการณ์ที่บันทึกใน auth.login_events (ใช้ตรวจย้อนหลัง หน้าตั้งค่า Callback แสดงเป็นจำนวนรวม) */
export const LOGIN_EVENT_TYPES = ["login", "login_failed", "logout"] as const;
export type LoginEventType = (typeof LOGIN_EVENT_TYPES)[number];
