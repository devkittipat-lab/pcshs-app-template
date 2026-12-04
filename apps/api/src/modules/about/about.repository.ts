import { eq } from "drizzle-orm";
import { app_about, users } from "@pcshs/db";
import type { AboutInfo } from "@pcshs/shared";
import { db } from "../../lib/db";

/** ตารางนี้มีแถวเดียว (id คงที่) */
const ROW_ID = "app";

export type AboutRow = { content: AboutInfo; updated_at: Date; updated_by_name: string | null };

export const about_repository = {
  async find(): Promise<AboutRow | undefined> {
    const [row] = await db
      .select({ content: app_about.content, updated_at: app_about.updated_at, updated_by_name: users.name })
      .from(app_about)
      .leftJoin(users, eq(users.id, app_about.updated_by))
      .where(eq(app_about.id, ROW_ID));
    return row;
  },
  /** บันทึกทับทั้งก้อน (สร้างแถวถ้ายังไม่มี) */
  async save(content: AboutInfo, user_id: string): Promise<void> {
    const values = { content, updated_by: user_id, updated_at: new Date() };
    await db
      .insert(app_about)
      .values({ id: ROW_ID, ...values })
      .onConflictDoUpdate({ target: app_about.id, set: values });
  },
  async delete(): Promise<void> {
    await db.delete(app_about).where(eq(app_about.id, ROW_ID));
  },
};
