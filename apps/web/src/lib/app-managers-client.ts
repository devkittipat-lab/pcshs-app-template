import type { AddAppManagerInput, AppManager, AppManagerList, AppManagerCandidateSearchInput, ManagerCandidateList } from "@pcshs/shared";

import { authedGet, authedSend, isNoContent, isRecord, type ApiResult } from "./api-client";
import { isCandidateList } from "./system-managers-client";

/** ตัวเรียก API ผู้จัดการโรงเรียน/ผู้จัดการกลุ่ม (/app-managers) ตรวจรูปคำตอบก่อนใช้ทุกครั้ง รหัสสถานะทุกกรณีดูที่ app-managers.ts ใน @pcshs/shared */

const isNullableString = (value: unknown): value is string | null => value === null || typeof value === "string";

function isAppManager(value: unknown): value is AppManager {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    (value.level === "school" || value.level === "group") &&
    isNullableString(value.user_id) &&
    isNullableString(value.name) &&
    isNullableString(value.email) &&
    isNullableString(value.school_name) &&
    typeof value.pending === "boolean" &&
    isNullableString(value.added_by_name) &&
    typeof value.created_at === "string"
  );
}

function isAppManagerList(value: unknown): value is AppManagerList {
  return isRecord(value) && Array.isArray(value.items) && value.items.every(isAppManager);
}

/** GET /app-managers — รายชื่อทั้งสองระดับ (ต้องมี system_admin: read) */
export function listAppManagers(): Promise<ApiResult<AppManagerList>> {
  return authedGet("/app-managers", isAppManagerList);
}

/** POST /app-managers/candidates/search — ค้นบัญชีที่เคยเข้าสู่ระบบและยังไม่มีระดับนี้ (q ว่าง = คนเข้าล่าสุด) ใช้ POST เพราะคำค้นห้ามอยู่ใน URL */
export function searchAppManagerCandidates(input: AppManagerCandidateSearchInput): Promise<ApiResult<ManagerCandidateList>> {
  return authedSend("POST", "/app-managers/candidates/search", input, isCandidateList);
}

/** POST /app-managers — เพิ่มด้วย user_id หรือ email 409 manager_exists = เป็นระดับนี้อยู่แล้ว, 404 user_not_found */
export function addAppManager(input: AddAppManagerInput): Promise<ApiResult<AppManager>> {
  return authedSend("POST", "/app-managers", input, isAppManager);
}

/** DELETE /app-managers/:id — ถอนออกจากระดับนั้น 404 manager_not_found */
export function removeAppManager(id: string): Promise<ApiResult<null>> {
  return authedSend("DELETE", `/app-managers/${encodeURIComponent(id)}`, undefined, isNoContent);
}
