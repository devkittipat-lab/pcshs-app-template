import { Router } from "express";
import { set_menu_pins_schema } from "@pcshs/shared";
import { sendOk } from "../../lib/respond";
import { currentUser, requireAuth } from "../auth/auth.middleware";
import { menu_service } from "./menu.service";

/** ทางลัดของเมนู (ดาว): ทุกคนที่เข้าสู่ระบบ อ่านและเขียนได้เฉพาะของตัวเอง (user id มาจาก session เท่านั้น) */
export const menu_router = Router();
menu_router.use(requireAuth);

menu_router.get("/pins", async (req, res) => {
  sendOk(res, await menu_service.getPins(currentUser(req).id));
});

menu_router.put("/pins", async (req, res) => {
  const { pinned } = set_menu_pins_schema.parse(req.body);
  sendOk(res, await menu_service.setPins(currentUser(req).id, pinned));
});
