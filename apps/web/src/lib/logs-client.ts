import type { LogFilter, RequestLogPage, ThreatSummary } from "@pcshs/shared";

import { authedGet, isRecord, type ApiResult } from "./api-client";

function isLogPage(value: unknown): value is RequestLogPage {
  return (
    isRecord(value) &&
    Array.isArray(value.items) &&
    value.items.every((item) => isRecord(item) && typeof item.id === "number" && typeof item.path === "string" && typeof item.status === "number") &&
    (value.next_before === null || typeof value.next_before === "number")
  );
}

function isThreatSummary(value: unknown): value is ThreatSummary {
  return (
    isRecord(value) &&
    typeof value.total === "number" &&
    typeof value.window_hours === "number" &&
    Array.isArray(value.by_type) &&
    Array.isArray(value.top_ips) &&
    Array.isArray(value.denied_ips) &&
    Array.isArray(value.daily)
  );
}

/** GET /logs — บันทึกการใช้งานของ API (ต้องมีสิทธิ์ system_admin: read) */
export function fetchLogs(query: { filter: LogFilter; q: string; before?: number; limit?: number }): Promise<ApiResult<RequestLogPage>> {
  const params = new URLSearchParams({ filter: query.filter, limit: String(query.limit ?? 50) });
  if (query.q) params.set("q", query.q);
  if (query.before) params.set("before", String(query.before));
  return authedGet(`/logs?${params.toString()}`, isLogPage);
}

/** GET /logs/threats — สรุปคำขอที่น่าสงสัยใน 24 ชั่วโมงล่าสุด */
export function fetchThreatSummary(): Promise<ApiResult<ThreatSummary>> {
  return authedGet("/logs/threats", isThreatSummary);
}
