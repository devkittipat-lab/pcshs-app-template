import { AUTH_COOKIE_PATH, COOKIE_SECURE, SSO_CALLBACK_COOKIE_PATH } from "../../config/env";

/**
 * refresh token ของแอปนี้: httpOnly, path แคบเฉพาะเส้นทาง /auth ของ API และเป็นคุกกี้ session (ไม่ใส่ expires)
 * ปิดเบราว์เซอร์แล้วต้องเข้าสู่ระบบใหม่ (กันเครื่องใช้ร่วมในโรงเรียน) ซึ่งผ่านระบบกลางจึงมักไม่ต้องพิมพ์อะไรถ้าส่วนกลางยังจำอยู่
 * ตัว token เองหมดอายุตาม SESSION_MAX_HOURS อยู่แล้วแม้เบราว์เซอร์ไม่ลบคุกกี้
 */
export const REFRESH_COOKIE_NAME = "refresh_token";
export const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: COOKIE_SECURE,
  path: AUTH_COOKIE_PATH,
};

/**
 * คุกกี้ผูกเบราว์เซอร์ของคำขอ SSO: ตั้งตอนเริ่ม ต้องกลับมาพร้อม callback (เก็บเฉพาะแฮชในฐานข้อมูล)
 * กันคนเริ่มเข้าสู่ระบบด้วยบัญชีตัวเองแล้วส่งลิงก์ callback ให้คนอื่นกด (login CSRF) และกันเปิดลิงก์ callback ซ้ำจากเครื่องอื่น
 * sameSite lax (ห้าม strict): callback เป็นการเด้งเบราว์เซอร์แบบ GET ระดับบนสุดจากระบบกลาง คุกกี้ lax จึงถูกส่งมาด้วย
 */
export const BIND_COOKIE_NAME = "sso_bind";
export const SSO_REQUEST_TTL_MS = 10 * 60 * 1000;
export const BIND_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: COOKIE_SECURE,
  path: SSO_CALLBACK_COOKIE_PATH,
};
