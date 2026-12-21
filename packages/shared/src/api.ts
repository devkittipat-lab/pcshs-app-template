import { APP_ERROR_CODES } from "./app/errors";

/**
 * รหัสข้อผิดพลาดของ API — web ใช้ `code` ตัดสินใจ (เช่น แสดงช่องที่ผิด, แปลภาษา)
 * ส่วนข้อความภาษาไทยและ HTTP status กำหนดฝั่ง API (apps/api/src/lib/http-error.ts)
 */


export const ERROR_CODES = [
  "validation_error",
  "invalid_json",
  "invalid_id",
  "missing_token",
  "invalid_token",
  "missing_refresh_token",
  "invalid_refresh_token",
  "refresh_token_reused",
  "sso_unavailable",
  "forbidden",
  "school_required",
  "school_not_found",
  "user_not_found",
  "manager_not_found",
  "manager_exists",
  "menu_grant_not_found",
  "notification_not_found",
  "test_too_soon",
  "manager_setup_done",
  "manager_owner_locked",
  "core_api_not_configured",
  "core_api_unavailable",
  "core_api_invalid_client",
  "core_dataset_not_granted",
  "core_field_not_granted",
  "core_api_forbidden",
  "core_api_rate_limited",
  "core_data_not_found",
  "core_data_invalid",
  "core_data_conflict",
  "route_not_found",
  "too_many_attempts",
  "internal_error",
  // รหัสของระบบงานที่กลุ่มงานเพิ่มเอง (./app/errors.ts)
  ...APP_ERROR_CODES,
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];
/** รหัสข้อผิดพลาดของระบบงานที่กลุ่มงานเพิ่มเอง (ต้องมีครบใน apps/api/src/app/errors.ts) */
export type AppErrorCode = (typeof APP_ERROR_CODES)[number];
/** รหัสของแกนเทมเพลต (ต้องมีครบใน apps/api/src/lib/http-error.ts) */
export type CoreErrorCode = Exclude<ErrorCode, AppErrorCode>;

/** รายละเอียดช่องที่ validate ไม่ผ่าน (ใช้กับ validation_error) */
export type ValidationDetail = { path: string; message: string };

/**
 * รูปแบบข้อผิดพลาดตาม RFC 9457 (Problem Details)
 * ตอบด้วย Content-Type: application/problem+json และ Content-Language: th
 * ส่วนกรณีสำเร็จ API ตอบข้อมูลตรงๆ ไม่ห่อ (ผลสำเร็จ/ล้มเหลวดูจาก HTTP status)
 */
export type ProblemDetails = {
  /** absolute URI ระบุชนิดของปัญหา เช่น "https://api.example.com/errors/example_not_found" (สร้างจาก code) */
  type: string;
  /** ชื่อปัญหาภาษาไทย คงที่ตามชนิด */
  title: string;
  /** เลขสถานะ HTTP (ตรงกับ status ของ response) */
  status: number;
  /** รายละเอียดเฉพาะครั้งนี้ภาษาไทย (ถ้ามี) เช่น "ไม่พบโรงเรียนรหัส 999" */
  detail?: string;
  /** รหัสข้อผิดพลาดของเรา ให้ web ใช้ตัดสินใจ */
  code: ErrorCode;
  /** ช่องที่ validate ไม่ผ่าน (เฉพาะ validation_error) */
  errors?: ValidationDetail[];
};
