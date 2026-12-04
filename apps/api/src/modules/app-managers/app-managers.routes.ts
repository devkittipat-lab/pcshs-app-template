import { Router } from "express";
import { add_app_manager_schema, app_manager_candidate_search_schema } from "@pcshs/shared";
import { parseId } from "../../lib/params";
import { sendNoContent, sendOk } from "../../lib/respond";
import { currentUser, requireAccess, requireAuth } from "../auth/auth.middleware";
import { app_managers_service } from "./app-managers.service";

/**
 * ผู้จัดการโรงเรียน / ผู้จัดการกลุ่ม (สิทธิ์ school_manager / group_manager มาจากรายชื่อในตาราง auth.app_managers ของแอปนี้)
 * ทุกเส้นทาง: requireAuth → requireAccess("system_admin", "read") = Dev (ผู้จัดการระบบ) ทุกคนจัดการได้ ไม่จำกัดเฉพาะเจ้าของ
 * ค้นบัญชีใช้ POST เพราะคำค้นเป็นชื่อ/อีเมล ห้ามอยู่ใน path หรือ query (ถูกบันทึกใน request_logs)
 */
export const app_managers_router = Router();
app_managers_router.use(requireAuth, requireAccess("system_admin", "read"));

app_managers_router.get("/", async (_req, res) => {
  sendOk(res, await app_managers_service.list());
});

app_managers_router.post("/candidates/search", async (req, res) => {
  const input = app_manager_candidate_search_schema.parse(req.body ?? {});
  sendOk(res, await app_managers_service.searchCandidates(input));
});

app_managers_router.post("/", async (req, res) => {
  const input = add_app_manager_schema.parse(req.body);
  sendOk(res, await app_managers_service.add(input, currentUser(req).id), 201);
});

app_managers_router.delete("/:id", async (req, res) => {
  await app_managers_service.remove(parseId(req.params.id));
  sendNoContent(res);
});
