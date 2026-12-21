import { NOTIFICATION_KINDS, type NotificationItem, type NotificationPage, type ReadAllResult, type UnreadCount } from "@pcshs/shared";

import { authedGet, authedSend, isNoContent, isRecord, type ApiResult } from "./api-client";

function isNotificationItem(value: unknown): value is NotificationItem {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    // kind ที่ไม่รู้จักผ่านได้ (เว็บแสดงแบบ system) ขอแค่เป็นข้อความ
    typeof value.kind === "string" &&
    typeof value.title === "string" &&
    typeof value.body === "string" &&
    (value.url === null || typeof value.url === "string") &&
    typeof value.created_at === "string" &&
    (value.read_at === null || typeof value.read_at === "string")
  );
}

function isCount(value: unknown): boolean {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isNotificationPage(value: unknown): value is NotificationPage {
  return (
    isRecord(value) &&
    Array.isArray(value.items) &&
    value.items.every(isNotificationItem) &&
    (value.next_cursor === null || typeof value.next_cursor === "string") &&
    isCount(value.unread_count)
  );
}

function isUnreadCount(value: unknown): value is UnreadCount {
  return isRecord(value) && isCount(value.unread_count);
}

function isReadAllResult(value: unknown): value is ReadAllResult {
  return isRecord(value) && isCount(value.updated);
}

/** kind ที่เว็บรู้จัก ค่าอื่นให้แสดงแบบ "system" */
export function knownNotificationKind(kind: string): (typeof NOTIFICATION_KINDS)[number] {
  return (NOTIFICATION_KINDS as readonly string[]).includes(kind) ? (kind as (typeof NOTIFICATION_KINDS)[number]) : "system";
}

/** GET /notifications — ใหม่สุดก่อน แบ่งหน้าแบบ cursor พร้อมจำนวนที่ยังไม่อ่านทั้งหมด (ของตัวเองเท่านั้น) */
export function fetchNotifications(query: { cursor?: string; limit?: number } = {}): Promise<ApiResult<NotificationPage>> {
  const params = new URLSearchParams();
  if (query.cursor) params.set("cursor", query.cursor);
  if (query.limit) params.set("limit", String(query.limit));
  const qs = params.toString();
  return authedGet(`/notifications${qs ? `?${qs}` : ""}`, isNotificationPage);
}

/** GET /notifications/unread-count — ตัวเลขบนกระดิ่ง */
export function fetchUnreadCount(): Promise<ApiResult<UnreadCount>> {
  return authedGet("/notifications/unread-count", isUnreadCount);
}

/** POST /notifications/:id/read — 204 (อ่านแล้วก็ 204) ไม่ใช่ของตัวเอง = 404 */
export function markNotificationRead(id: string): Promise<ApiResult<null>> {
  return authedSend("POST", `/notifications/${encodeURIComponent(id)}/read`, undefined, isNoContent);
}

/** POST /notifications/read-all — ทำเป็นอ่านแล้วทั้งหมดของตัวเอง */
export function markAllNotificationsRead(): Promise<ApiResult<ReadAllResult>> {
  return authedSend("POST", "/notifications/read-all", undefined, isReadAllResult);
}

/** POST /notifications/test — สร้างแจ้งเตือนทดสอบถึงตัวเอง กดซ้ำเร็วเกินไป = 409 test_too_soon */
export function sendTestNotification(): Promise<ApiResult<NotificationItem>> {
  return authedSend("POST", "/notifications/test", undefined, isNotificationItem);
}
