import { z } from "zod";
import {
  NOTIFICATION_TEST_GAP_MS,
  notify_input_schema,
  type NotificationItem,
  type NotificationKind,
  type NotificationListQuery,
  type NotificationPage,
  type NotifyInput,
  type ReadAllResult,
  type UnreadCount,
} from "@pcshs/shared";
import { HttpError } from "../../lib/http-error";
import { notifications_repository as repo, type NotificationDbRow } from "./notifications.repository";

function toItem(row: NotificationDbRow): NotificationItem {
  return {
    id: row.id,
    // ค่าที่ไม่รู้จัก (เช่นจากเวอร์ชันใหม่กว่า) ส่งตามที่เก็บ: เว็บต้องรับได้อยู่แล้ว
    kind: row.kind as NotificationKind,
    title: row.title,
    body: row.body,
    url: row.url,
    created_at: row.created_at.toISOString(),
    read_at: row.read_at ? row.read_at.toISOString() : null,
  };
}

/** cursor ทึบ: base64url ของ { t: เวลาเต็มความละเอียดจากฐานข้อมูล, i: id } ของแถวสุดท้ายในหน้า */
const cursor_schema = z.object({
  t: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d{1,6})?[+-]\d{2}(:\d{2})?$/),
  i: z.uuid(),
});

function encodeCursor(created_at_text: string, id: string): string {
  return Buffer.from(JSON.stringify({ t: created_at_text, i: id }), "utf8").toString("base64url");
}

function decodeCursor(cursor: string): { created_at_text: string; id: string } {
  try {
    const parsed = cursor_schema.parse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
    return { created_at_text: parsed.t, id: parsed.i };
  } catch {
    throw new HttpError("validation_error", "cursor ไม่ถูกต้อง");
  }
}

/**
 * ส่งการแจ้งเตือนถึงผู้ใช้ (เรียกจากระบบงานฝั่ง API เท่านั้น ไม่มี endpoint ให้ผู้ใช้ส่งถึงคนอื่น)
 * ห้ามใส่ข้อมูลอ่อนไหวจาก Data Center ใน title หรือ body (ผลการเรียน ประเภทและเหตุผลการลา สุขภาพ ฯลฯ)
 * เพราะถูกเก็บลงฐานข้อมูล ให้บอกแค่ว่ามีรายการรอ แล้วชี้ url ไปหน้าที่ดึงข้อมูลสดเอง
 * ข้อมูลไม่ผ่าน notify_input_schema = โยน ZodError
 */
export async function notify(input: NotifyInput): Promise<NotificationItem> {
  const data = notify_input_schema.parse(input);
  return toItem(await repo.insert(data));
}

/**
 * notify() ที่ไม่โยนข้อผิดพลาด สำหรับผู้เรียกที่ห้ามล้มเพราะแจ้งเตือนไม่สำเร็จ (คืน null ถ้าไม่สำเร็จ)
 * บันทึกเฉพาะชื่อและข้อความของข้อผิดพลาด ไม่บันทึก title body หรือรหัสผู้ใช้
 */
export async function tryNotify(input: NotifyInput): Promise<NotificationItem | null> {
  try {
    return await notify(input);
  } catch (error) {
    const name = error instanceof Error ? error.name : "UnknownError";
    // ข้อความของ ZodError อาจมีค่าที่ส่งมา จึงไม่ใส่ message ของมัน
    const message = error instanceof Error && !(error instanceof z.ZodError) ? error.message : "";
    console.error(`[notifications] notify failed: ${name}${message ? ` ${message}` : ""}`);
    return null;
  }
}

export const notifications_service = {
  async list(user_id: string, query: NotificationListQuery): Promise<NotificationPage> {
    const after = query.cursor ? decodeCursor(query.cursor) : undefined;
    const rows = await repo.list(user_id, query.limit, after);
    const page = rows.slice(0, query.limit);
    const last = page[page.length - 1];
    return {
      items: page.map(toItem),
      next_cursor: rows.length > query.limit && last ? encodeCursor(last.created_at_text, last.id) : null,
      unread_count: await repo.countUnread(user_id),
    };
  },
  async unreadCount(user_id: string): Promise<UnreadCount> {
    return { unread_count: await repo.countUnread(user_id) };
  },
  /** อ่านแล้วซ้ำ = สำเร็จเฉยๆ ไม่ใช่ของตัวเองหรือไม่มี = 404 */
  async markRead(user_id: string, id: string): Promise<void> {
    if (!(await repo.markRead(user_id, id))) throw new HttpError("notification_not_found");
  },
  async readAll(user_id: string): Promise<ReadAllResult> {
    return { updated: await repo.markAllRead(user_id) };
  },
  /** ส่งแจ้งเตือนทดสอบถึงตัวเอง ห่างกันอย่างน้อย NOTIFICATION_TEST_GAP_MS ตัดสินจากแถวล่าสุดในฐานข้อมูล */
  async sendTest(user_id: string): Promise<NotificationItem> {
    if (await repo.hasRecentTest(user_id, NOTIFICATION_TEST_GAP_MS)) throw new HttpError("test_too_soon");
    return notify({
      user_id,
      kind: "test",
      title: "ทดสอบการแจ้งเตือน",
      body: "ถ้าเห็นข้อความนี้ กระดิ่งแจ้งเตือนทำงานปกติ",
      url: null,
    });
  },
};
