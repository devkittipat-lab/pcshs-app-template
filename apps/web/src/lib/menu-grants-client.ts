import { ACCESS_ACTIONS, MENU_GRANT_KINDS, type ManagerCandidateList, type ManagerCandidateSearchInput, type MenuGrant, type MenuGrantList, type SetMenuGrantInput } from "@pcshs/shared";

import { authedGet, authedSend, isNoContent, isRecord, type ApiResult } from "./api-client";
import { isCandidateList } from "./system-managers-client";

/** ตัวเรียก API สิทธิ์การเข้าถึงเมนู (/menu-grants) ตรวจรูปคำตอบก่อนใช้ทุกครั้ง รหัสสถานะทุกกรณีดูที่ menu-grants.ts ใน @pcshs/shared */

const isNullableString = (value: unknown): value is string | null => value === null || typeof value === "string";

function isMenuGrant(value: unknown): value is MenuGrant {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.resource === "string" &&
    (MENU_GRANT_KINDS as readonly unknown[]).includes(value.kind) &&
    isNullableString(value.code) &&
    isNullableString(value.user_id) &&
    isNullableString(value.user_name) &&
    isNullableString(value.user_email) &&
    isNullableString(value.user_school_name) &&
    Array.isArray(value.actions) &&
    value.actions.every((action) => (ACCESS_ACTIONS as readonly unknown[]).includes(action)) &&
    typeof value.updated_at === "string"
  );
}

function isMenuGrantList(value: unknown): value is MenuGrantList {
  return isRecord(value) && Array.isArray(value.items) && value.items.every(isMenuGrant);
}

/** PUT ตอบ 200 MenuGrant (ตั้งแล้ว) หรือ 204 (actions ว่าง = ถอนแล้ว) */
function isMenuGrantOrNoContent(value: unknown): value is MenuGrant | null {
  return isNoContent(value) || isMenuGrant(value);
}

/** GET /menu-grants — สิทธิ์ทั้งหมดที่ตั้งไว้ (ต้องมี system_admin: read) */
export function listMenuGrants(): Promise<ApiResult<MenuGrantList>> {
  return authedGet("/menu-grants", isMenuGrantList);
}

/** PUT /menu-grants — ตั้งสิทธิ์ของเมนูหนึ่งให้ผู้รับหนึ่งราย (แทนที่ทั้งชุด) data = null เมื่อ actions ว่างและถอนแล้ว, 404 user_not_found */
export function setMenuGrant(input: SetMenuGrantInput): Promise<ApiResult<MenuGrant | null>> {
  return authedSend("PUT", "/menu-grants", input, isMenuGrantOrNoContent);
}

/** DELETE /menu-grants/:id — ลบแถวสิทธิ์ 404 menu_grant_not_found */
export function deleteMenuGrant(id: string): Promise<ApiResult<null>> {
  return authedSend("DELETE", `/menu-grants/${encodeURIComponent(id)}`, undefined, isNoContent);
}

/** POST /menu-grants/candidates/search — ค้นบัญชีที่เคยเข้าสู่ระบบ (q ว่าง = คนเข้าล่าสุด) ใช้ POST เพราะคำค้นห้ามอยู่ใน URL */
export function searchMenuGrantCandidates(input: ManagerCandidateSearchInput): Promise<ApiResult<ManagerCandidateList>> {
  return authedSend("POST", "/menu-grants/candidates/search", input, isCandidateList);
}
