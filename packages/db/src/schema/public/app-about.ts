import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { AboutInfo } from "@pcshs/shared";
import { users } from "./users";

/**
 * รายละเอียดของระบบงานนี้ (หน้า "เกี่ยวกับ") แถวเดียวของทั้งแอป: id คงที่ "app" ไม่แยกตามโรงเรียน
 * content เป็น jsonb ทั้งก้อน (รูปตาม about_schema ใน @pcshs/shared ตรวจที่ API ก่อนเขียนทุกครั้ง) เพราะอ่านและเขียนพร้อมกันทั้งหน้าเสมอ ไม่มีการค้นในช่องย่อย
 */
export const app_about = pgTable("app_about", {
  id: text().primaryKey().default("app"),
  content: jsonb().$type<AboutInfo>().notNull(),
  /** ผู้แก้ล่าสุด (ลบผู้ใช้แล้วเหลือ null เนื้อหายังอยู่) */
  updated_by: uuid().references(() => users.id, { onDelete: "set null" }),
  updated_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
});

export type AppAboutRow = typeof app_about.$inferSelect;
