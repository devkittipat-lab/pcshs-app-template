import { Router } from "express";
import { list_logs_query_schema } from "@pcshs/shared";
import { sendOk } from "../../lib/respond";
import { requireAccess, requireAuth } from "../auth/auth.middleware";
import { logs_service } from "./logs.service";

/**
 * บันทึกการใช้งานของ API และสรุปคำขอที่น่าสงสัย: อ่านอย่างเดียว เฉพาะผู้มีสิทธิ์ system_admin: read (ผู้จัดการระบบ)
 * (มี IP และชื่อผู้ใช้ของทุกคำขอ จึงไม่เปิดให้ผู้ใช้ทั่วไป) ไม่มีเส้นทางแก้หรือลบบันทึก
 */
export const logs_router = Router();
logs_router.use(requireAuth, requireAccess("system_admin", "read"));

logs_router.get("/", async (req, res) => {
  sendOk(res, await logs_service.list(list_logs_query_schema.parse(req.query)));
});

logs_router.get("/threats", async (_req, res) => {
  sendOk(res, await logs_service.threatSummary());
});
