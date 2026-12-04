import { sql } from "drizzle-orm";
import { check, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { ACCESS_ACTIONS, GRANTABLE_ACTIONS, MENU_GRANT_KINDS, type AccessAction } from "@pcshs/shared";
import { users } from "../public/users";
import { newId } from "../../uuid";
import { auth_schema } from "./schema";

const sqlList = (values: readonly string[]) => sql.raw(values.map((value) => `'${value}'`).join(","));

/**
 * สิทธิ์การเข้าถึงเมนูที่ Dev ให้จากหน้าเว็บ (ดู packages/shared/src/menu-grants.ts) หนึ่งแถว = หนึ่ง resource ต่อหนึ่งผู้รับ
 * ผู้รับ: kind role/level เก็บรหัสใน target_code (รหัสบทบาทของระบบกลาง หรือ school/group) · kind user เก็บ user_id (ชื่อ อีเมล โรงเรียน join จาก users)
 * ไม่เก็บข้อมูลของคนซ้ำกับระบบกลาง (CONVENTIONS 6.6.5)
 */
export const menu_grants = auth_schema.table(
  "menu_grants",
  {
    id: uuid().primaryKey().$defaultFn(newId),
    resource: text().notNull(),
    kind: text({ enum: MENU_GRANT_KINDS }).notNull(),
    target_code: text(),
    user_id: uuid().references(() => users.id, { onDelete: "cascade" }),
    /** เรียงตาม ACCESS_ACTIONS ไม่ซ้ำ อย่างน้อยหนึ่งรายการ */
    actions: text().array().$type<AccessAction[]>().notNull(),
    added_by: uuid().references(() => users.id, { onDelete: "set null" }),
    created_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("menu_grants_target_unique").on(t.resource, t.kind, t.target_code),
    unique("menu_grants_user_unique").on(t.resource, t.user_id),
    check("menu_grants_resource_chk", sql`${t.resource} in (${sqlList(Object.keys(GRANTABLE_ACTIONS))})`),
    check("menu_grants_kind_chk", sql`${t.kind} in (${sqlList(MENU_GRANT_KINDS)})`),
    check("menu_grants_actions_chk", sql`cardinality(${t.actions}) > 0 and ${t.actions} <@ array[${sqlList(ACCESS_ACTIONS)}]::text[]`),
    check(
      "menu_grants_target_chk",
      sql`(${t.kind} = 'user' and ${t.user_id} is not null and ${t.target_code} is null) or (${t.kind} in ('role','level') and ${t.target_code} is not null and ${t.user_id} is null)`,
    ),
  ],
);

export type MenuGrantRow = typeof menu_grants.$inferSelect;
