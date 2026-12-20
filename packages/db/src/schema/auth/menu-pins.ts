import { sql } from "drizzle-orm";
import { check, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { MAX_MENU_PINS } from "@pcshs/shared";
import { users } from "../public/users";
import { auth_schema } from "./schema";

/**
 * ทางลัดของเมนู (ดาว) ต่อบัญชี: หนึ่งผู้ใช้หนึ่งแถว (ดู packages/shared/src/menu.ts)
 * pinned เก็บแค่ path ของเมนูตามลำดับที่ผู้ใช้จัด ไม่เก็บข้อมูลของคนซ้ำกับระบบกลาง (CONVENTIONS 6.6.5)
 */
export const menu_pins = auth_schema.table(
  "menu_pins",
  {
    user_id: uuid()
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    pinned: text().array().notNull().default(sql`'{}'::text[]`),
    updated_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [check("menu_pins_pinned_max_chk", sql`cardinality(${t.pinned}) <= ${sql.raw(String(MAX_MENU_PINS))}`)],
);

export type MenuPinRow = typeof menu_pins.$inferSelect;
