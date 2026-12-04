import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { EXAMPLE_STATUSES } from "@pcshs/shared";
import { newId } from "../../uuid";
import { users } from "./users";

/**
 * ตารางของระบบตัวอย่าง (modules/examples) แสดงรูปแบบตารางงานของกลุ่ม:
 * มี school_id ทุกแถว (ข้อมูลแยกตามโรงเรียน) และ created_by อ้างผู้ใช้ของแอป
 * เริ่มงานจริงแล้วลบตารางนี้ได้ (ลบไฟล์นี้ + export ใน public/index.ts แล้ว db:push / db:generate)
 */
export const examples = pgTable(
  "examples",
  {
    id: uuid().primaryKey().$defaultFn(newId),
    school_id: text().notNull(),
    title: text().notNull(),
    detail: text().notNull().default(""),
    status: text({ enum: EXAMPLE_STATUSES }).notNull().default("draft"),
    /** ผู้สร้าง: ห้ามลบผู้ใช้ที่ยังมีข้อมูลอ้างอยู่ (restrict) */
    created_by: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    created_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("examples_school_created_idx").on(t.school_id, t.created_at.desc()), index("examples_created_by_idx").on(t.created_by)],
);

export type ExampleRow = typeof examples.$inferSelect;
export type NewExampleRow = typeof examples.$inferInsert;
