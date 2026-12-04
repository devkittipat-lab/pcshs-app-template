import { Router } from "express";
import { sendOk } from "../../lib/respond";
import { requireAccess, requireAuth } from "../auth/auth.middleware";
import { server_status_service } from "./server-status.service";
import { status_service } from "./status.service";

/**
 * สถานะการเชื่อมต่อ (แถบสถานะบนหน้าเว็บ): ผู้ใช้ที่เข้าสู่ระบบทุกคนเรียกได้ ไม่ต้องมีสิทธิ์ของระบบงานใด
 * ต้องเข้าสู่ระบบก่อนเพราะเป็นข้อมูลสภาพภายในของระบบ (/health สำหรับภายนอกตอบแค่ว่า API ยังทำงาน)
 */
export const status_router = Router();

/**
 * สถานะระบบกลางสำหรับหน้า login: ไม่ต้องเข้าสู่ระบบ (ผู้ใช้ยังไม่มีเซสชัน) ตอบแค่ ok / down
 * ซึ่งผู้ใช้รู้ได้เองอยู่แล้วจากการกดเข้าสู่ระบบ ไม่มีสถานะฐานข้อมูลหรือรายละเอียดภายใน และไม่ยิงระบบกลางทุกคำขอ (ใช้ผลที่แคชไว้)
 */
status_router.get("/central", async (_req, res) => {
  sendOk(res, await status_service.getCentral());
});

status_router.use(requireAuth);

/** การใช้ทรัพยากรของเครื่องและประวัติสถานะย้อนหลัง: เฉพาะผู้มีสิทธิ์ system_admin (ผู้จัดการระบบ ข้อมูลภายในของเซิร์ฟเวอร์) */
status_router.get("/server", requireAccess("system_admin", "read"), async (_req, res) => {
  sendOk(res, await server_status_service.get());
});

status_router.get("/", async (_req, res) => {
  sendOk(res, await status_service.get());
});
