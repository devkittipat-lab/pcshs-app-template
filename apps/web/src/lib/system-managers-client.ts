import type {
  AddManagerInput,
  ManagerCandidate,
  ManagerCandidateList,
  ManagerSetupStatus,
  SsoDeveloper,
  SystemManager,
  SystemManagerList,
} from "@pcshs/shared";

import { authedGet, authedSend, isNoContent, isRecord, type ApiResult } from "./api-client";

/** ตัวเรียก API ผู้จัดการระบบ (/system-managers) ตรวจรูปคำตอบก่อนใช้ทุกครั้ง รหัสสถานะทุกกรณีดูที่ system-managers.ts ใน @pcshs/shared */

const isNullableString = (value: unknown): value is string | null => value === null || typeof value === "string";

function isSetupStatus(value: unknown): value is ManagerSetupStatus {
  return isRecord(value) && typeof value.has_manager === "boolean" && typeof value.can_claim === "boolean";
}

function isSystemManager(value: unknown): value is SystemManager {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    isNullableString(value.user_id) &&
    isNullableString(value.name) &&
    isNullableString(value.email) &&
    isNullableString(value.school_name) &&
    typeof value.is_owner === "boolean" &&
    typeof value.pending === "boolean" &&
    isNullableString(value.added_by_name) &&
    typeof value.created_at === "string"
  );
}

function isSsoDeveloper(value: unknown): value is SsoDeveloper {
  return isRecord(value) && typeof value.user_id === "string" && typeof value.name === "string" && isNullableString(value.email) && isNullableString(value.school_name);
}

/** ฟิลด์ผู้ดูแล SSO เป็นของใหม่: API รุ่นเก่าไม่ส่งมา ถือว่าไม่มี ([] / 0 / false) หน้าจะได้ไม่พัง */
function isManagerListShape(value: unknown): value is Record<string, unknown> & { items: SystemManager[] } {
  return isRecord(value) && Array.isArray(value.items) && value.items.every(isSystemManager);
}

function normalizeManagerList(value: Record<string, unknown> & { items: SystemManager[] }): SystemManagerList {
  return {
    items: value.items,
    sso_developers: Array.isArray(value.sso_developers) ? value.sso_developers.filter(isSsoDeveloper) : [],
    sso_developers_pending: typeof value.sso_developers_pending === "number" ? value.sso_developers_pending : 0,
    sso_developers_known: value.sso_developers_known === true,
  };
}

function isCandidate(value: unknown): value is ManagerCandidate {
  return isRecord(value) && typeof value.user_id === "string" && typeof value.name === "string" && isNullableString(value.email) && isNullableString(value.school_name);
}

export function isCandidateList(value: unknown): value is ManagerCandidateList {
  return isRecord(value) && Array.isArray(value.items) && value.items.every(isCandidate);
}

/** GET /system-managers/setup — ทุกคนที่เข้าสู่ระบบ: มีผู้จัดการแล้วหรือยัง และผู้เรียกกดตั้งตัวเองเป็นคนแรกได้ไหม */
export function fetchManagerSetup(): Promise<ApiResult<ManagerSetupStatus>> {
  return authedGet("/system-managers/setup", isSetupStatus);
}

/** POST /system-managers/claim — ตั้งตัวเองเป็นผู้จัดการระบบคนแรก (เจ้าของ) 403 = บทบาทไม่พอ, 409 manager_setup_done = มีคนตั้งไปแล้ว */
export function claimFirstManager(): Promise<ApiResult<SystemManager>> {
  return authedSend("POST", "/system-managers/claim", undefined, isSystemManager);
}

/** GET /system-managers — รายชื่อผู้จัดการระบบ (ต้องมีสิทธิ์ system_admin: read) */
export async function listManagers(): Promise<ApiResult<SystemManagerList>> {
  const result = await authedGet("/system-managers", isManagerListShape);
  return result.ok ? { ...result, data: normalizeManagerList(result.data) } : result;
}

/** POST /system-managers/candidates/search — ค้นบัญชีที่เคยเข้าสู่ระบบ (q ว่าง = คนเข้าล่าสุด) ใช้ POST เพราะคำค้นห้ามอยู่ใน URL (ต้องมี system_admin: update) */
export function searchManagerCandidates(q: string): Promise<ApiResult<ManagerCandidateList>> {
  return authedSend("POST", "/system-managers/candidates/search", { q }, isCandidateList);
}

/** POST /system-managers — เพิ่มผู้จัดการ (user_id หรือ email) 409 manager_exists = เป็นอยู่แล้ว, 404 user_not_found (ต้องมี system_admin: update) */
export function addManager(input: AddManagerInput): Promise<ApiResult<SystemManager>> {
  return authedSend("POST", "/system-managers", input, isSystemManager);
}

/** DELETE /system-managers/:id — ถอนผู้จัดการ 404 manager_not_found, 409 manager_owner_locked (ต้องมี system_admin: update) */
export function removeManager(id: string): Promise<ApiResult<null>> {
  return authedSend("DELETE", `/system-managers/${encodeURIComponent(id)}`, undefined, isNoContent);
}
