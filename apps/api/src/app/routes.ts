import type { Express } from "express";
import { examples_router } from "../modules/examples/examples.routes";

/**
 * จุดต่อของระบบงาน (ไฟล์ของกลุ่มงาน): ลงทะเบียน router ของระบบงานที่กลุ่มงานสร้างเอง
 * เทมเพลตไม่แก้ไฟล์นี้หลังรุ่น 1.0.0 การอัปเดตตามเทมเพลตจึงไม่ชนกับที่เพิ่มไว้ (docs/template-update.md)
 * ระบบงานใหม่ = เพิ่ม `app.use("/<ระบบ>", <ระบบ>_router)` ที่นี่ (modules/<ระบบ>/ ใช้รูปแบบเดียวกับ modules/examples/)
 *
 * ถูกเรียกจาก apps/api/src/index.ts หลัง `requestLogger` และก่อนตัวจัดการ 404 เสมอ
 * จึงทุก router ที่นี่ถูกบันทึกลง request_logs โดยไม่ต้องทำอะไรเพิ่ม (CONVENTIONS 11.4.1) ห้ามย้ายจุดเรียกไปก่อน requestLogger
 *
 * `/examples` = ระบบตัวอย่าง (modules/examples) ลบทิ้งได้เมื่อเริ่มทำงานจริง
 */
export function registerAppRoutes(app: Express): void {
  app.use("/examples", examples_router);
}
