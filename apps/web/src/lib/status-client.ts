import { CONNECTION_STATES, type CentralStatus, type SystemStatus } from "@pcshs/shared";

import { API_URL, authedGet, isRecord, type ApiResult } from "./api-client";

function isConnectionState(value: unknown): boolean {
  return (CONNECTION_STATES as readonly unknown[]).includes(value);
}

function isSystemStatus(value: unknown): value is SystemStatus {
  return isRecord(value) && isConnectionState(value.central) && isConnectionState(value.database) && typeof value.checked_at === "string";
}

/** GET /status — สถานะการเชื่อมต่อระบบกลางและฐานข้อมูลของระบบงาน (ผู้ใช้ที่เข้าสู่ระบบทุกคนเรียกได้) */
export function fetchSystemStatus(): Promise<ApiResult<SystemStatus>> {
  return authedGet("/status", isSystemStatus);
}

/** ผลของการตรวจระบบกลางจากหน้า login: "unreachable" = ต่อ API ของระบบนี้ไม่ได้ (จึงไม่รู้สถานะระบบกลาง) */
export type CentralProbe = CentralStatus["central"] | "unreachable";

/** GET /status/central — สถานะระบบกลางสำหรับหน้า login (ไม่ต้องเข้าสู่ระบบ ไม่ส่งคุกกี้) รอไม่เกิน 8 วินาที */
export async function fetchCentralStatus(): Promise<CentralProbe> {
  try {
    const response = await fetch(`${API_URL}/status/central`, { signal: AbortSignal.timeout(8000) });
    const body: unknown = response.ok ? await response.json() : null;
    return isRecord(body) && isConnectionState(body.central) ? (body.central as CentralProbe) : "unreachable";
  } catch {
    return "unreachable";
  }
}
