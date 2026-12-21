import type { CoreErrorCode, ErrorCode } from "@pcshs/shared";
import { env } from "../config/env";
import { APP_ERROR_DEFINITIONS } from "../app/errors";

/**
 * HTTP status และชื่อปัญหาภาษาไทยของรหัสแกนเทมเพลต (Record บังคับให้ครบทุกรหัส)
 * รหัสของระบบงานที่กลุ่มงานเพิ่มเองอยู่ที่ apps/api/src/app/errors.ts ไม่ต้องแก้ไฟล์นี้
 */
const CORE_ERROR_DEFINITIONS: Record<CoreErrorCode, { status: number; title: string }> = {
  validation_error: { status: 400, title: "ข้อมูลที่ส่งมาไม่ถูกต้อง" },
  invalid_json: { status: 400, title: "รูปแบบ JSON ไม่ถูกต้อง" },
  invalid_id: { status: 400, title: "รหัสไม่ถูกต้อง" },
  missing_token: { status: 401, title: "ไม่พบโทเคนยืนยันตัวตน" },
  invalid_token: { status: 401, title: "โทเคนไม่ถูกต้องหรือหมดอายุ" },
  missing_refresh_token: { status: 401, title: "ไม่พบโทเคนสำหรับต่ออายุ" },
  invalid_refresh_token: { status: 401, title: "โทเคนสำหรับต่ออายุไม่ถูกต้องหรือหมดอายุ" },
  refresh_token_reused: { status: 401, title: "ตรวจพบการใช้โทเคนซ้ำ กรุณาเข้าสู่ระบบใหม่" },
  sso_unavailable: { status: 503, title: "เชื่อมต่อบริการเข้าสู่ระบบของ PCSHS Data Center ไม่ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง" },
  forbidden: { status: 403, title: "ไม่มีสิทธิ์เข้าถึง" },
  // ระบบงานที่ข้อมูลแยกตามโรงเรียน แต่บัญชีนี้ไม่ได้สังกัดโรงเรียนใดในระบบกลาง
  school_required: { status: 403, title: "บัญชีนี้ยังไม่ได้สังกัดโรงเรียนในระบบกลาง จึงใช้ระบบงานนี้ไม่ได้" },
  school_not_found: { status: 404, title: "ไม่พบโรงเรียนนี้ในระบบ (ต้องมีบัญชีของโรงเรียนนั้นเคยเข้าสู่ระบบก่อน)" },
  user_not_found: { status: 404, title: "ไม่พบผู้ใช้" },
  menu_grant_not_found: { status: 404, title: "ไม่พบสิทธิ์เมนูรายการนี้" },
  notification_not_found: { status: 404, title: "ไม่พบการแจ้งเตือนนี้" },
  test_too_soon: { status: 409, title: "เพิ่งส่งทดสอบไป กรุณารอสักครู่แล้วลองใหม่" },
  manager_not_found: { status: 404, title: "ไม่พบผู้จัดการรายนี้" },
  manager_exists: { status: 409, title: "บัญชีหรืออีเมลนี้เป็นผู้จัดการในระดับนี้อยู่แล้ว" },
  manager_setup_done: { status: 409, title: "มีผู้จัดการระบบแล้ว ไม่สามารถตั้งเป็นคนแรกได้อีก" },
  manager_owner_locked: { status: 409, title: "ถอนเจ้าของระบบไม่ได้" },
  // API ข้อมูลของ PCSHS Data Center (lib/core-data.ts) เป็นปัญหาระหว่างเซิร์ฟเวอร์ จึงไม่ใช้ 401 (เว็บจะเข้าใจว่าผู้ใช้หลุดจากระบบ)
  core_api_not_configured: { status: 503, title: "ระบบนี้ยังไม่ได้ตั้งค่าการดึงข้อมูลจาก PCSHS Data Center" },
  core_api_unavailable: { status: 503, title: "ดึงข้อมูลจาก PCSHS Data Center ไม่ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง" },
  core_api_invalid_client: { status: 502, title: "PCSHS Data Center ไม่รับรหัสเชื่อมต่อของระบบนี้ ติดต่อผู้ดูแลระบบ" },
  core_dataset_not_granted: { status: 403, title: "ระบบนี้ยังไม่ได้รับอนุญาตให้ใช้ข้อมูลชุดนี้จาก PCSHS Data Center" },
  // กรอง (เช่น ชั้น ห้อง สายงาน สถานะ) ด้วยกลุ่มช่องที่ Dev ของ Data Center ยังไม่ได้ให้ระบบนี้
  core_field_not_granted: { status: 403, title: "ตัวกรองนี้ต้องใช้ช่องข้อมูลที่ Dev ของ PCSHS Data Center ยังไม่ได้ให้ระบบนี้" },
  core_api_forbidden: { status: 403, title: "ระบบนี้ดูข้อมูลของโรงเรียนนี้จาก PCSHS Data Center ไม่ได้" },
  core_api_rate_limited: { status: 429, title: "ดึงข้อมูลจาก PCSHS Data Center ถี่เกินไป รอสักครู่แล้วลองใหม่" },
  // รายการที่อ้างถึงไม่มีที่ Data Center หรืออยู่นอกโรงเรียนที่ระบบนี้ได้รับ (เช่น ภาคเรียน เล่มหลักสูตร รายการที่จะแก้หรือลบ)
  core_data_not_found: { status: 404, title: "ไม่พบข้อมูลนี้ที่ PCSHS Data Center" },
  // Data Center ตรวจข้อมูลหรือตัวกรองที่ส่งไปแล้วไม่รับ (400 validation_error)
  core_data_invalid: { status: 400, title: "PCSHS Data Center ไม่รับข้อมูลที่ส่งไป" },
  // การเขียนขัดกับกติกาของข้อมูลที่ Data Center (เช่น รหัสซ้ำ หรือรายการยังถูกใช้อยู่)
  core_data_conflict: { status: 409, title: "PCSHS Data Center บันทึกไม่ได้เพราะขัดกับข้อมูลที่มีอยู่" },
  route_not_found: { status: 404, title: "ไม่พบเส้นทางที่ร้องขอ" },
  too_many_attempts: { status: 429, title: "ลองหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่" },
  internal_error: { status: 500, title: "เกิดข้อผิดพลาดภายในระบบ" },
};

/** คำนิยามของทุกรหัส = แกนเทมเพลต + ระบบงาน (ขาดรหัสใดใน ERROR_CODES จะ typecheck ไม่ผ่านที่ตารางของส่วนนั้น) */
export const ERROR_DEFINITIONS: Record<ErrorCode, { status: number; title: string }> = {
  ...CORE_ERROR_DEFINITIONS,
  ...APP_ERROR_DEFINITIONS,
};

const ERROR_TYPE_BASE_URL = (env.API_PUBLIC_URL ?? `http://localhost:${env.API_PORT}`).replace(
  /\/$/,
  "",
);

/** สร้าง `type` (absolute URI) จาก code ที่เดียว เพื่อให้ `type` กับ `code` ตรงกันเสมอ */
export function errorTypeUri(code: ErrorCode): string {
  return `${ERROR_TYPE_BASE_URL}/errors/${code}`;
}

/**
 * โยนด้วยรหัส เช่น `throw new HttpError("example_not_found")`
 * ใส่ `detail` (ภาษาไทย) เฉพาะเมื่อมีบริบทที่ช่วยผู้ใช้
 * ห้ามใส่ข้อมูลที่เปิดเผยความลับ (เช่น รายละเอียดข้อผิดพลาดจากระบบกลางที่อาจมีค่าลับติดมา)
 */
export class HttpError extends Error {
  readonly status: number;

  constructor(
    public code: ErrorCode,
    public detail?: string,
  ) {
    super(detail ?? ERROR_DEFINITIONS[code].title);
    this.status = ERROR_DEFINITIONS[code].status;
  }
}
