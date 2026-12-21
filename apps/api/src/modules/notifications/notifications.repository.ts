import { and, desc, eq, getTableColumns, isNull, sql, type SQL } from "drizzle-orm";
import { notifications } from "@pcshs/db";
import { db } from "../../lib/db";

export type NotificationDbRow = typeof notifications.$inferSelect;
export type NewNotification = {
  user_id: string;
  kind: string;
  title: string;
  body: string;
  url: string | null;
};
/** แถวที่ดึงมาพร้อมเวลาแบบข้อความเต็มความละเอียด (ไมโครวินาที) ใช้ทำ cursor ให้ตรงกับที่ฐานข้อมูลเรียง */
export type NotificationListRow = NotificationDbRow & { created_at_text: string };

export const notifications_repository = {
  async insert(input: NewNotification): Promise<NotificationDbRow> {
    const [row] = await db.insert(notifications).values(input).returning();
    if (!row) throw new Error("insert notification returned no row");
    return row;
  },
  /** ใหม่สุดก่อน (created_at desc, id desc) ของผู้ใช้คนเดียว: cursor = ตำแหน่งสุดท้ายของหน้าก่อนหน้า ขอเกิน limit 1 แถวเพื่อรู้ว่ามีหน้าถัดไป */
  async list(user_id: string, limit: number, after?: { created_at_text: string; id: string }): Promise<NotificationListRow[]> {
    const conditions: SQL[] = [eq(notifications.user_id, user_id)];
    if (after) {
      conditions.push(
        sql`(${notifications.created_at}, ${notifications.id}) < (${after.created_at_text}::timestamptz, ${after.id}::uuid)`,
      );
    }
    return db
      .select({ ...getTableColumns(notifications), created_at_text: sql<string>`${notifications.created_at}::text` })
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.created_at), desc(notifications.id))
      .limit(limit + 1);
  },
  async countUnread(user_id: string): Promise<number> {
    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.user_id, user_id), isNull(notifications.read_at)));
    return row?.count ?? 0;
  },
  /** ทำเครื่องหมายอ่านแล้ว เฉพาะของผู้ใช้คนนี้ และเฉพาะที่ยังไม่อ่าน (อ่านแล้วไม่เปลี่ยนเวลา) คืน true ถ้าแถวนี้เป็นของผู้ใช้จริง */
  async markRead(user_id: string, id: string): Promise<boolean> {
    await db
      .update(notifications)
      .set({ read_at: sql`now()` })
      .where(and(eq(notifications.id, id), eq(notifications.user_id, user_id), isNull(notifications.read_at)));
    const [owned] = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(and(eq(notifications.id, id), eq(notifications.user_id, user_id)));
    return owned !== undefined;
  },
  async markAllRead(user_id: string): Promise<number> {
    const rows = await db
      .update(notifications)
      .set({ read_at: sql`now()` })
      .where(and(eq(notifications.user_id, user_id), isNull(notifications.read_at)))
      .returning({ id: notifications.id });
    return rows.length;
  },
  /** มีการแจ้งเตือนทดสอบของผู้ใช้ที่สร้างภายใน `gap_ms` ล่าสุดหรือไม่ (เทียบเวลาด้วยนาฬิกาของฐานข้อมูล) */
  async hasRecentTest(user_id: string, gap_ms: number): Promise<boolean> {
    const [row] = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(
        and(
          eq(notifications.user_id, user_id),
          eq(notifications.kind, "test"),
          sql`${notifications.created_at} > now() - make_interval(secs => ${gap_ms / 1000})`,
        ),
      )
      .limit(1);
    return row !== undefined;
  },
};
