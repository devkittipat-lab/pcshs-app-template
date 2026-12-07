import type { ExtClientInfo } from "./core-data";

/**
 * หน้า "ตั้งค่า Callback (SSO)" (resource `system_admin` เห็นเฉพาะผู้จัดการระบบ ดู system-managers.ts)
 * แสดงค่าการเชื่อมต่อ PCSHS Data Center ที่ตั้งไว้ใน .env ของเซิร์ฟเวอร์ และตรวจกับ Data Center จริง แก้ค่าจากหน้าเว็บไม่ได้
 * (ค่าผูกกับที่อยู่ของ API ที่ deploy ไว้ ถ้าแก้ผิดจะไม่มีใครเข้าสู่ระบบได้ รวมถึงผู้ดูแลเอง)
 * callback และ secret ผู้พัฒนาระบบนี้ตั้งเองที่เมนู "SSO และ API Access" ของ Data Center
 *
 *   GET  /settings/sso                  → SsoSettings
 *   POST /settings/sso/check            → SsoCheckResult (discovery + ลองเปิดหน้า authorize ไม่แลก token)
 *   POST /settings/sso/data-api/check   → SsoDataApiCheck (เรียก GET /me ของ API ข้อมูลด้วย client_id + secret)
 *   สอง POST จำกัด 10 ครั้งต่อ IP ใน 15 นาที (แยกตัวนับ) เกิน = 429 too_many_attempts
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
  /** CORE_OIDC_REDIRECT_URI: ต้องอยู่ในรายการ Callback ของเมนู SSO และ API Access ของ Data Center ทุกตัวอักษร */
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
  /** issuer เป็น http บนเครื่องตัวเอง = ไม่ใช่ PCSHS Data Center ตัวจริง (เช่น บริการเข้าสู่ระบบที่รันบนเครื่องตอนพัฒนา) */
  uses_mock: boolean;
  /** CORE_API_URL: ที่อยู่ API ข้อมูล (ไม่ใช่ความลับ) null = ยังไม่ได้ตั้ง */
  data_api_url: string | null;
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

/**
 * ผลตรวจ API ข้อมูล: เรียก GET /me ของ Data Center ด้วย client_id + secret ของแอปนี้ (พิสูจน์ได้ว่า secret ใน .env ยังใช้ได้)
 * ok = ได้ชื่อระบบ โรงเรียนของข้อมูล และชุดข้อมูลที่ได้รับ · not_configured = ยังไม่ได้ตั้ง CORE_API_URL
 * fail = ข้อความภาษาไทยที่บอกสาเหตุและที่ต้องแก้ (code คือรหัสข้อผิดพลาดของแอปนี้ เช่น core_api_invalid_client)
 */
export type SsoDataApiCheck =
  | { status: "ok"; checked_at: string; elapsed_ms: number; client: ExtClientInfo }
  | { status: "not_configured"; checked_at: string }
  | { status: "fail"; checked_at: string; code: string; title: string; detail: string };
