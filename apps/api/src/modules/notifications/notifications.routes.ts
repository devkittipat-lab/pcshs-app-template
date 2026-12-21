import { Router } from "express";
import { notification_list_schema } from "@pcshs/shared";
import { parseId } from "../../lib/params";
import { sendNoContent, sendOk } from "../../lib/respond";
import { currentUser, requireAuth } from "../auth/auth.middleware";
import { notifications_service } from "./notifications.service";

/** กล่องแจ้งเตือนในกระดิ่ง: ทุกคนที่เข้าสู่ระบบ ทำได้เฉพาะของตัวเอง (user id มาจาก session เท่านั้น) */
export const notifications_router = Router();
notifications_router.use(requireAuth);

notifications_router.get("/", async (req, res) => {
  const query = notification_list_schema.parse(req.query);
  sendOk(res, await notifications_service.list(currentUser(req).id, query));
});

// เส้นทางคงที่ต้องมาก่อน /:id/read
notifications_router.get("/unread-count", async (req, res) => {
  sendOk(res, await notifications_service.unreadCount(currentUser(req).id));
});

notifications_router.post("/read-all", async (req, res) => {
  sendOk(res, await notifications_service.readAll(currentUser(req).id));
});

notifications_router.post("/test", async (req, res) => {
  sendOk(res, await notifications_service.sendTest(currentUser(req).id), 201);
});

notifications_router.post("/:id/read", async (req, res) => {
  await notifications_service.markRead(currentUser(req).id, parseId(req.params.id));
  sendNoContent(res);
});
