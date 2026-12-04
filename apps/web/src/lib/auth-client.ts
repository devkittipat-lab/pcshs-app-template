import type { AccessSnapshot } from "@pcshs/shared";

import { authedGet, isRecord, postLogout, type ApiResult } from "./api-client";
import { setAccessToken, setSessionUser } from "./auth-session";

export { ensureSession } from "./api-client";

function isAccessSnapshot(value: unknown): value is AccessSnapshot {
  return isRecord(value) && Array.isArray(value.roles) && isRecord(value.access) && Array.isArray(value.via_dev);
}

/** GET /auth/me/access — บทบาทและสิทธิ์ที่ได้จริง (จากส่วนกลาง ณ ตอนเข้าสู่ระบบ + ROLE_ACCESS) */
export function fetchAccess(): Promise<ApiResult<AccessSnapshot>> {
  return authedGet("/auth/me/access", isAccessSnapshot);
}

/**
 * ออกจากแอปนี้: เพิกถอน refresh token และล้างข้อมูลเซสชันในหน่วยความจำ
 * ไม่ได้ออกจากระบบกลาง (ส่วนกลางยังไม่รองรับ) หน้า login จึงเตือนผู้ใช้เครื่องร่วม
 */
export async function logout(): Promise<void> {
  setAccessToken(null);
  setSessionUser(null);
  try {
    await postLogout();
  } catch {
    // เชื่อมต่อเซิร์ฟเวอร์ไม่ได้: ล้างข้อมูลในแท็บแล้ว ส่วน refresh token หมดอายุเองตามเวลา
  }
}
