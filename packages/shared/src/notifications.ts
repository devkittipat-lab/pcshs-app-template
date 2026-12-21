import { z } from "zod";
import { cursor_query_schema, type CursorPage } from "./pagination";

/**
 * การแจ้งเตือน: กล่องแจ้งเตือนในกระดิ่ง ทุกคนที่เข้าสู่ระบบเห็นเฉพาะของตัวเอง (แบบเดียวกับเว็บหลัก ตัด Web Push ออก)
 * ระบบงานส่งแจ้งเตือนด้วย notify() ฝั่ง API (apps/api/src/modules/notifications/notifications.service.ts) เท่านั้น
 * ไม่มี endpoint ให้ผู้ใช้ส่งข้อความถึงคนอื่น
 *
 * Endpoint (ทุกเส้น requireAuth ไม่ต้องมีสิทธิ์ของเมนูใด ทำได้เฉพาะข้อมูลของตัวเอง):
 *   GET  /notifications?cursor&limit   → NotificationPage (ใหม่สุดก่อน + unread_count)
 *   GET  /notifications/unread-count   → UnreadCount (กระดิ่งเรียกทุก NOTIFICATION_POLL_MS ขณะแท็บเปิดอยู่)
 *   POST /notifications/:id/read       → 204 · ไม่ใช่ของตัวเองหรือไม่มี = 404 notification_not_found · อ่านแล้ว = 204 เฉยๆ
 *   POST /notifications/read-all       → ReadAllResult
 *   POST /notifications/test           → 201 NotificationItem สร้างแจ้งเตือนทดสอบถึงตัวเอง
 *                                        กดซ้ำภายใน NOTIFICATION_TEST_GAP_MS = 409 test_too_soon
 *
 * ตาราง auth.notifications (เจ้าของโปรเจกต์อนุมัติ 2026-12-21):
 *   id uuid PK · user_id uuid → users.id (cascade) · kind text · title text · body text · url text null
 *   · created_at timestamptz default now() · read_at timestamptz null
 *   index (user_id, created_at desc) และ (user_id) where read_at is null
 *
 * ข้อห้ามของ notify(): title และ body ห้ามมีข้อมูลอ่อนไหวจาก Data Center (ผลการเรียน ประเภทและเหตุผลการลา สุขภาพ ฯลฯ)
 * เพราะถูกเก็บลงฐานข้อมูล ให้บอกแค่ว่า "มีรายการรอ" แล้วชี้ url ไปหน้าที่ดึงข้อมูลสดเอง
 */

/** "system" = ระบบงานส่ง · "test" = ผู้ใช้กดส่งทดสอบถึงตัวเอง · เว็บต้องรับค่าที่ไม่รู้จักได้ (แสดงแบบ system) */
export const NOTIFICATION_KINDS = ["test", "system"] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const NOTIFICATION_TITLE_MAX = 120;
export const NOTIFICATION_BODY_MAX = 500;
/** กระดิ่งถามจำนวนที่ยังไม่อ่านทุกเท่านี้ (เฉพาะตอนแท็บมองเห็นอยู่) */
export const NOTIFICATION_POLL_MS = 60_000;
/** ระยะห่างขั้นต่ำของการกดส่งทดสอบ ต่อบัญชี */
export const NOTIFICATION_TEST_GAP_MS = 10_000;
/** ตัวเลขบนกระดิ่งแสดงไม่เกินนี้ เกินแล้วขึ้น "99+" */
export const NOTIFICATION_BADGE_MAX = 99;

export type NotificationItem = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  /** เส้นทางในเว็บที่เปิดเมื่อกด เช่น "/dashboard/examples" (null = ไม่มีหน้าให้ไป) */
  url: string | null;
  created_at: string;
  read_at: string | null;
};

export type NotificationPage = CursorPage<NotificationItem> & { unread_count: number };
export type UnreadCount = { unread_count: number };
export type ReadAllResult = { updated: number };

export const notification_list_schema = cursor_query_schema;
export type NotificationListQuery = z.infer<typeof notification_list_schema>;

export const notification_id_schema = z.object({ id: z.uuid() });

/** url ที่ notify() รับ: ต้องเป็น path ในเว็บนี้ (ขึ้นต้น / ตัวเดียว) ห้ามเป็นลิงก์ภายนอก */
export const in_app_path_schema = z
  .string()
  .max(500)
  .regex(/^\/(?!\/)/, "ต้องเป็นเส้นทางในเว็บนี้ ขึ้นต้นด้วย /");

/** สิ่งที่ระบบงานส่งให้ notify() (ตรวจด้วย schema นี้ก่อนบันทึกเสมอ) */
export const notify_input_schema = z.strictObject({
  user_id: z.uuid(),
  kind: z.enum(NOTIFICATION_KINDS).default("system"),
  title: z.string().trim().min(1).max(NOTIFICATION_TITLE_MAX),
  body: z.string().trim().max(NOTIFICATION_BODY_MAX).default(""),
  url: in_app_path_schema.nullable().default(null),
});
export type NotifyInput = z.input<typeof notify_input_schema>;

/** ข้อความบนป้ายตัวเลขของกระดิ่ง ("" = ไม่แสดงป้าย) */
export function notificationBadgeText(unread_count: number): string {
  if (!Number.isFinite(unread_count) || unread_count <= 0) return "";
  return unread_count > NOTIFICATION_BADGE_MAX ? `${NOTIFICATION_BADGE_MAX}+` : String(Math.floor(unread_count));
}
