import type { ServerStatusResponse } from "@pcshs/shared";

import { authedGet, isRecord, type ApiResult } from "./api-client";

function isServerStatus(value: unknown): value is ServerStatusResponse {
  return (
    isRecord(value) &&
    typeof value.checked_at === "string" &&
    isRecord(value.usage) &&
    isRecord(value.usage.cpu) &&
    isRecord(value.usage.memory) &&
    isRecord(value.usage.host) &&
    isRecord(value.usage.uptime) &&
    Array.isArray(value.components) &&
    value.components.every((item) => isRecord(item) && typeof item.key === "string" && Array.isArray(item.days))
  );
}

/** GET /status/server — การใช้ทรัพยากรของเครื่องและประวัติสถานะย้อนหลัง (ต้องมีสิทธิ์ system_admin: read) */
export function fetchServerStatus(): Promise<ApiResult<ServerStatusResponse>> {
  return authedGet("/status/server", isServerStatus);
}
