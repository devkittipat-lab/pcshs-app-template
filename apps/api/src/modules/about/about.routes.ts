import { Router } from "express";
import { about_schema } from "@pcshs/shared";
import { sendNoContent, sendOk } from "../../lib/respond";
import { currentUser, requireAccess, requireAuth } from "../auth/auth.middleware";
import { about_service } from "./about.service";

/**
 * หน้า "เกี่ยวกับ": รายละเอียดของระบบงานนี้ (แถวเดียวของทั้งแอป ไม่แยกตามโรงเรียน)
 * อ่าน: ทุกคนที่เข้าสู่ระบบ / แก้และคืนค่าเริ่มต้น: ผู้มีสิทธิ์ app_settings: update (Dev ให้จากหน้า "สิทธิ์การเข้าถึงเมนู" หรือ ROLE_ACCESS ใน @pcshs/shared)
 */
export const about_router = Router();
about_router.use(requireAuth);

about_router.get("/", async (_req, res) => {
  sendOk(res, await about_service.get());
});

/** บันทึกทับทั้งหน้า (PUT: ส่งเนื้อหาครบทุกช่องเสมอ) */
about_router.put("/", requireAccess("app_settings", "update"), async (req, res) => {
  const content = about_schema.parse(req.body);
  sendOk(res, await about_service.save(content, currentUser(req).id));
});

about_router.delete("/", requireAccess("app_settings", "update"), async (_req, res) => {
  await about_service.reset();
  sendNoContent(res);
});
