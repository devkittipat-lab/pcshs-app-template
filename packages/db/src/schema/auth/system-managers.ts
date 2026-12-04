import { sql } from "drizzle-orm";
import { boolean, check, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { users } from "../public/users";
import { newId } from "../../uuid";
import { auth_schema } from "./schema";

/**
 * ผู้จัดการระบบของแอปนี้ (ได้สิทธิ์ `system_admin` ดู packages/shared/src/system-managers.ts)
 * แถวหนึ่งต่อหนึ่งคน: เพิ่มด้วย user_id (บัญชีที่เคยเข้าสู่ระบบ) หรือ email ล่วงหน้า (user_id เป็น null จนเจ้าของอีเมลเข้าสู่ระบบ)
 * มีเจ้าของ (is_owner) ได้คนเดียว บังคับด้วย partial unique index
 */
export const system_managers = auth_schema.table(
  "system_managers",
  {
    id: uuid().primaryKey().$defaultFn(newId),
    user_id: uuid().unique().references(() => users.id, { onDelete: "cascade" }),
    /** ตัวพิมพ์เล็กเสมอ ใช้กับการเพิ่มล่วงหน้า (เก็บไว้หลังผูก user_id แล้วด้วยก็ได้) */
    // core-dup-ok: อีเมลของคำเชิญที่ยังไม่ผูกบัญชีเท่านั้น (เจ้าของโปรเจกต์อนุมัติ 2026-12-04) ผูกแล้วล้างเป็น null ใช้ users.email แทน
    email: text().unique(),
    is_owner: boolean().notNull().default(false),
    added_by: uuid().references(() => users.id, { onDelete: "set null" }),
    created_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("system_managers_one_owner_idx").on(t.is_owner).where(sql`${t.is_owner} = true`),
    check("system_managers_identity_chk", sql`${t.user_id} is not null or ${t.email} is not null`),
  ],
);

export type SystemManagerRow = typeof system_managers.$inferSelect;
