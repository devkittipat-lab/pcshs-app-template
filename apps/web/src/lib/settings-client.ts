import { SSO_CHECK_STATUSES, type SsoCheckItem, type SsoCheckResult, type SsoDataApiCheck, type SsoSettings } from "@pcshs/shared";

import { authedGet, authedSend, isRecord, type ApiResult } from "./api-client";

/** ตัวเรียก API ของหน้าตั้งค่า (/settings) ต้องมีสิทธิ์ system_admin ตรวจรูปคำตอบก่อนใช้ทุกครั้ง */

function isSsoSettings(value: unknown): value is SsoSettings {
  return (
    isRecord(value) &&
    typeof value.redirect_uri === "string" &&
    typeof value.issuer === "string" &&
    typeof value.client_id === "string" &&
    (value.client_secret === "configured" || value.client_secret === "placeholder") &&
    typeof value.web_origin === "string" &&
    Array.isArray(value.scopes) &&
    typeof value.uses_mock === "boolean" &&
    (value.data_api_url === null || typeof value.data_api_url === "string") &&
    isRecord(value.logins) &&
    (value.logins.last_success_at === null || typeof value.logins.last_success_at === "string") &&
    typeof value.logins.window_hours === "number" &&
    Array.isArray(value.logins.failures)
  );
}

function isSsoCheckItem(value: unknown): value is SsoCheckItem {
  return (
    isRecord(value) &&
    typeof value.key === "string" &&
    (SSO_CHECK_STATUSES as readonly unknown[]).includes(value.status) &&
    typeof value.title === "string" &&
    typeof value.detail === "string"
  );
}

function isSsoCheckResult(value: unknown): value is SsoCheckResult {
  return isRecord(value) && typeof value.checked_at === "string" && Array.isArray(value.items) && value.items.every(isSsoCheckItem);
}

function isSsoDataApiCheck(value: unknown): value is SsoDataApiCheck {
  if (!isRecord(value) || typeof value.checked_at !== "string") return false;
  if (value.status === "not_configured") return true;
  if (value.status === "fail") return typeof value.code === "string" && typeof value.title === "string" && typeof value.detail === "string";
  return (
    value.status === "ok" &&
    typeof value.elapsed_ms === "number" &&
    isRecord(value.client) &&
    typeof value.client.client_id === "string" &&
    typeof value.client.name === "string" &&
    (value.client.school_id === null || typeof value.client.school_id === "string") &&
    Array.isArray(value.client.grants)
  );
}

/** GET /settings/sso — ค่าการเชื่อมต่อระบบกลางที่ใช้อยู่ และสถิติการเข้าสู่ระบบ */
export function fetchSsoSettings(): Promise<ApiResult<SsoSettings>> {
  return authedGet("/settings/sso", isSsoSettings);
}

/** POST /settings/sso/check — ตรวจกับระบบกลางจริง (จำกัดจำนวนครั้ง) */
export function checkSsoConnection(): Promise<ApiResult<SsoCheckResult>> {
  return authedSend("POST", "/settings/sso/check", undefined, isSsoCheckResult);
}

/** POST /settings/sso/data-api/check — เรียก GET /me ของ API ข้อมูลของ PCSHS Data Center (จำกัดจำนวนครั้ง) */
export function checkDataApiConnection(): Promise<ApiResult<SsoDataApiCheck>> {
  return authedSend("POST", "/settings/sso/data-api/check", undefined, isSsoDataApiCheck);
}
