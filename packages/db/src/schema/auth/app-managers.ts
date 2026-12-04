import { sql } from "drizzle-orm";
import { check, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { APP_MANAGER_LEVELS } from "@pcshs/shared";
import { users } from "../public/users";
import { newId } from "../../uuid";
import { auth_schema } from "./schema";

/**
 * ผู้จัดการโรงเรียน (level school) และผู้จัดการกลุ่ม (level group) ของแอปนี้ ตั้งโดย Dev (ดู packages/shared/src/app-managers.ts)
 * โรงเรียนของผู้จัดการโรงเรียนไม่เก็บที่นี่ ใช้ users.school_id ตามระบบกลาง
 * เพิ่มด้วย user_id หรือ email ล่วงหน้า (user_id เป็น null จนเจ้าของอีเมลเข้าสู่ระบบ) คนหนึ่งมีได้หลายแถว (ระดับละแถว)
 */
export const app_managers = auth_schema.table(
  "app_managers",
  {
    id: uuid().primaryKey().$defaultFn(newId),
    level: text({ enum: APP_MANAGER_LEVELS }).notNull(),
    user_id: uuid().references(() => users.id, { onDelete: "cascade" }),
    /** ตัวพิมพ์เล็กเสมอ */
    // core-dup-ok: อีเมลของคำเชิญที่ยังไม่ผูกบัญชีเท่านั้น (เจ้าของโปรเจกต์อนุมัติ 2026-12-04) ผูกแล้วล้างเป็น null ใช้ users.email แทน
    email: text(),
    added_by: uuid().references(() => users.id, { onDelete: "set null" }),
    created_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("app_managers_user_level_unique").on(t.user_id, t.level),
    unique("app_managers_email_level_unique").on(t.email, t.level),
    check("app_managers_level_chk", sql`${t.level} in ('school','group')`),
    check("app_managers_identity_chk", sql`${t.user_id} is not null or ${t.email} is not null`),
  ],
);

export type AppManagerRow = typeof app_managers.$inferSelect;
