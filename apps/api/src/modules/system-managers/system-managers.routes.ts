import { Router } from "express";
import { add_manager_schema, manager_candidate_search_schema } from "@pcshs/shared";
import { parseId } from "../../lib/params";
import { sendNoContent, sendOk } from "../../lib/respond";
import { currentUser, requireAccess, requireAuth } from "../auth/auth.middleware";
import { system_managers_service } from "./system-managers.service";

/**
 * ผู้จัดการระบบ (สิทธิ์ system_admin มาจากรายชื่อในตาราง auth.system_managers ของแอปนี้ ไม่ใช่จากส่วนกลาง)
 * /setup และ /claim: ทุกคนที่เข้าสู่ระบบ (claim ต้องมีบทบาท FIRST_MANAGER_ROLE หรืออีเมลอยู่ใน FIRST_MANAGER_EMAILS และยังไม่มีผู้จัดการ)
 * อ่านรายชื่อ: system_admin: read · เพิ่ม/ถอน/ค้นบัญชี: system_admin: update (เจ้าของ)
 * ค้นบัญชีใช้ POST เพราะคำค้นเป็นชื่อ/อีเมล ห้ามอยู่ใน path หรือ query (ถูกบันทึกใน request_logs)
 */
export const system_managers_router = Router();
system_managers_router.use(requireAuth);

system_managers_router.get("/setup", async (req, res) => {
  const user = currentUser(req);
  sendOk(res, await system_managers_service.setupStatus(user.id, user.roles));
});

system_managers_router.post("/claim", async (req, res) => {
  const user = currentUser(req);
  sendOk(res, await system_managers_service.claim(user.id, user.roles), 201);
});

system_managers_router.get("/", requireAccess("system_admin", "read"), async (_req, res) => {
  sendOk(res, await system_managers_service.list());
});

system_managers_router.post("/candidates/search", requireAccess("system_admin", "update"), async (req, res) => {
  const { q } = manager_candidate_search_schema.parse(req.body ?? {});
  sendOk(res, await system_managers_service.searchCandidates(q));
});

system_managers_router.post("/", requireAccess("system_admin", "update"), async (req, res) => {
  const input = add_manager_schema.parse(req.body);
  sendOk(res, await system_managers_service.add(input, currentUser(req).id), 201);
});

system_managers_router.delete("/:id", requireAccess("system_admin", "update"), async (req, res) => {
  await system_managers_service.remove(parseId(req.params.id));
  sendNoContent(res);
});
