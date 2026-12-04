import { Router } from "express";
import { manager_candidate_search_schema, set_menu_grant_schema } from "@pcshs/shared";
import { parseId } from "../../lib/params";
import { sendNoContent, sendOk } from "../../lib/respond";
import { currentUser, requireAccess, requireAuth } from "../auth/auth.middleware";
import { menu_grants_service } from "./menu-grants.service";

/**
 * สิทธิ์การเข้าถึงเมนู (auth.menu_grants) ทุกเส้นทาง: requireAuth → requireAccess("system_admin", "read") = Dev ทุกคนจัดการได้
 * ค้นบัญชีใช้ POST เพราะคำค้นเป็นชื่อ/อีเมล ห้ามอยู่ใน path หรือ query (ถูกบันทึกใน request_logs)
 */
export const menu_grants_router = Router();
menu_grants_router.use(requireAuth, requireAccess("system_admin", "read"));

menu_grants_router.get("/", async (_req, res) => {
  sendOk(res, await menu_grants_service.list());
});

menu_grants_router.post("/candidates/search", async (req, res) => {
  const input = manager_candidate_search_schema.parse(req.body ?? {});
  sendOk(res, await menu_grants_service.searchCandidates(input.q));
});

menu_grants_router.put("/", async (req, res) => {
  const input = set_menu_grant_schema.parse(req.body);
  const grant = await menu_grants_service.set(input, currentUser(req).id);
  if (grant) sendOk(res, grant);
  else sendNoContent(res);
});

menu_grants_router.delete("/:id", async (req, res) => {
  await menu_grants_service.remove(parseId(req.params.id));
  sendNoContent(res);
});
