import { desc, sql } from "drizzle-orm";
import { index, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "../public/users";
import { auth_schema } from "./schema";

/**
 * กล่องแจ้งเตือนในกระดิ่ง: หนึ่งแถวต่อหนึ่งการแจ้งเตือนต่อหนึ่งผู้ใช้ (ดู packages/shared/src/notifications.ts)
 * เก็บแค่ users.id ไม่เก็บชื่อหรือข้อมูลของคนซ้ำกับระบบกลาง (CONVENTIONS 6.6.5)
 * title และ body ห้ามมีข้อมูลอ่อนไหวจาก Data Center
 */
export const notifications = auth_schema.table(
  "notifications",
  {
    id: uuid().primaryKey().defaultRandom(),
    user_id: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text().notNull(),
    title: text().notNull(),
    body: text().notNull().default(""),
    url: text(),
    created_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
    read_at: timestamp({ withTimezone: true }),
  },
  (t) => [
    index("notifications_user_created_idx").on(t.user_id, desc(t.created_at)),
    index("notifications_user_unread_idx").on(t.user_id).where(sql`${t.read_at} is null`),
  ],
);

export type NotificationRow = typeof notifications.$inferSelect;
