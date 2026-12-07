import { sql } from "drizzle-orm";
import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { PermissionMap } from "@pcshs/shared";
import { newId } from "../../uuid";

/**
 * ผู้ใช้ของแอปนี้ = สำเนาข้อมูลจากระบบกลาง (PCSHS Data Center) สร้าง/อัปเดตทุกครั้งที่เข้าสู่ระบบผ่าน SSO
 * `sub` เป็นของบริการเข้าสู่ระบบที่ออกให้ ย้ายระบบกลางแล้ว sub ของคนเดิมเปลี่ยน (ดู docs/data-center-migration.md)
 * แอปไม่แก้ข้อมูลตัวตนเอง ห้ามเพิ่มช่องที่ผู้ใช้แก้ได้ในตารางนี้ (ข้อมูลเฉพาะของแอปให้แยกตาราง แล้วอ้าง users.id)
 * ตารางนี้เป็นที่เก็บเดียวของข้อมูลจาก scope ของระบบกลาง (sub ชื่อ อีเมล โรงเรียน บทบาท สิทธิ์)
 * ห้ามสร้างตารางหรือคอลัมน์อื่นที่เก็บข้อมูลกลุ่มนี้ซ้ำ ให้อ้าง users.id แล้ว join (CONVENTIONS 6.6.5)
 */
export const users = pgTable(
  "users",
  {
    id: uuid().primaryKey().$defaultFn(newId),
    /** รหัสผู้ใช้ของระบบกลาง (claim sub) ใช้จับคู่ตอนเข้าสู่ระบบครั้งถัดไป */
    sub: text().notNull().unique(),
    email: text(),
    name: text().notNull(),
    given_name: text(),
    family_name: text(),
    /** โรงเรียนตามส่วนกลาง (เก็บเป็นข้อความตามที่ส่วนกลางส่งมา ไม่มีตารางโรงเรียนในแอปนี้) */
    school_id: text(),
    school_code: text(),
    school_name: text(),
    /** บทบาทและสิทธิ์ ณ ตอนเข้าสู่ระบบครั้งล่าสุด */
    roles: text().array().notNull().default(sql`'{}'::text[]`),
    permissions: jsonb().$type<PermissionMap>().notNull().default({}),
    last_login_at: timestamp({ withTimezone: true }).notNull(),
    created_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("users_school_idx").on(t.school_id)],
);

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
