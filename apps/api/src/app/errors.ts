import type { AppErrorCode } from "@pcshs/shared";

/**
 * จุดต่อของระบบงาน (ไฟล์ของกลุ่มงาน): HTTP status และชื่อปัญหาภาษาไทยของรหัสข้อผิดพลาดของระบบงาน
 * เทมเพลตไม่แก้ไฟล์นี้หลังรุ่น 1.0.0 การอัปเดตตามเทมเพลตจึงไม่ชนกับที่เพิ่มไว้ (docs/template-update.md)
 * รหัสใหม่ = เพิ่มใน APP_ERROR_CODES (packages/shared/src/app/errors.ts) แล้วใส่คำนิยามที่นี่
 * Record บังคับให้ครบทุกรหัส: ขาดรหัสใดจะ typecheck ไม่ผ่าน
 *
 * ห้าม import ค่า (value) จาก lib/http-error.ts ที่นี่ เพราะ http-error.ts นำไฟล์นี้ไปรวมเข้าตาราง (จะเกิดวงจร import) ใช้ `import type` ได้เท่านั้น
 *
 * `example_not_found` = ของระบบตัวอย่าง (modules/examples) ลบได้พร้อมระบบตัวอย่าง
 */
export const APP_ERROR_DEFINITIONS: Record<AppErrorCode, { status: number; title: string }> = {
  example_not_found: { status: 404, title: "ไม่พบรายการ" },
};
