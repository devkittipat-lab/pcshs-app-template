/**
 * หน้า "ตั้งค่า Callback" (resource `app_settings` เห็นเฉพาะผู้ดูแลโรงเรียน ดู ROLE_ACCESS)
 * แสดงค่าการเชื่อมต่อระบบกลางที่ตั้งไว้ใน .env ของเซิร์ฟเวอร์และตรวจกับระบบกลาง แก้ค่าจากหน้าเว็บไม่ได้
 * (ค่าผูกกับที่อยู่ของ API ที่ deploy ไว้ ถ้าแก้ผิดจะไม่มีใครเข้าสู่ระบบได้ รวมถึงผู้ดูแลเอง)
 */

/** จำนวนครั้งที่เข้าสู่ระบบล้มเหลวของรหัสหนึ่ง (รหัสจาก SSO_ERROR_CODES หรือ "unknown") */
export type SsoFailureCount = { code: string; count: number };

/** ประวัติการเข้าสู่ระบบผ่านระบบกลางของทั้งแอป (ไม่ระบุตัวบุคคล) */
export type SsoLoginStats = {
  /** เข้าสู่ระบบผ่านระบบกลางสำเร็จครั้งล่าสุด (ISO 8601) สำเร็จ = แลก code กับ client secret ผ่านแล้ว */
  last_success_at: string | null;
  /** ช่วงเวลาที่นับความล้มเหลว (ชั่วโมงย้อนหลัง) */
  window_hours: number;
  failures: SsoFailureCount[];
};

/** ค่าการเชื่อมต่อระบบกลางที่ API ใช้อยู่ (ไม่มี client secret: บอกแค่ว่าตั้งแล้วหรือยังเป็นค่าตัวอย่าง) */
export type SsoSettings = {
  /** CORE_OIDC_REDIRECT_URI: ต้องตรงกับ Callback URL ในหน้าระบบย่อยของระบบกลางทุกตัวอักษร */
  redirect_uri: string;
  /** CORE_OIDC_ISSUER */
  issuer: string;
  /** CORE_OIDC_CLIENT_ID (ไม่ใช่ความลับ เห็นได้ใน URL ตอนเข้าสู่ระบบอยู่แล้ว) */
  client_id: string;
  /** CORE_OIDC_CLIENT_SECRET ตั้งเป็นค่าจริงแล้ว หรือยังเป็นค่าตัวอย่าง (change-me...) */
  client_secret: "configured" | "placeholder";
  /** CORS_ORIGIN: เว็บที่ผู้ใช้ถูกพากลับหลังเข้าสู่ระบบ */
  web_origin: string;
  scopes: string[];
  /** issuer เป็น http บนเครื่องตัวเอง = ไม่ใช่ PCSHS-Core จริง (ระบบกลางทดแทนที่กลุ่มงานทำเองตอนพัฒนา) */
  uses_mock: boolean;
  logins: SsoLoginStats;
};

export const SSO_CHECK_STATUSES = ["ok", "warn", "fail", "skipped"] as const;
export type SsoCheckStatus = (typeof SSO_CHECK_STATUSES)[number];

/** discovery = ต่อระบบกลางและอ่านค่าตั้งได้ · authorization = ระบบกลางรับ client_id และ callback นี้ */
export const SSO_CHECK_KEYS = ["discovery", "authorization"] as const;
export type SsoCheckKey = (typeof SSO_CHECK_KEYS)[number];

export type SsoCheckItem = {
  key: SsoCheckKey;
  status: SsoCheckStatus;
  /** ข้อความภาษาไทยที่แสดงผู้ใช้ได้ทันที */
  title: string;
  detail: string;
};

export type SsoCheckResult = { checked_at: string; items: SsoCheckItem[] };
