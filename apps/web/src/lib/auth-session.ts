import type { User } from "@pcshs/shared";

// access token และข้อมูลผู้ใช้เก็บในหน่วยความจำของแท็บเท่านั้น (ไม่ใส่ localStorage ตาม CONVENTIONS หัวข้อ 6.12)
// หมดอายุเมื่อโหลดหน้าใหม่ ให้ใช้ refresh cookie ขอ token ใหม่ผ่าน /auth/refresh (ดู ensureSession ใน auth-client.ts)
let access_token: string | null = null;
let session_user: User | null = null;

export function setAccessToken(token: string | null) {
  access_token = token;
}

export function getAccessToken() {
  return access_token;
}

export function setSessionUser(user: User | null) {
  session_user = user;
}

export function getSessionUser() {
  return session_user;
}
