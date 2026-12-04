import { sql } from "drizzle-orm";
import { index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { THREAT_TYPES } from "@pcshs/shared";
import { users } from "./users";

/**
 * บันทึกการใช้งานของ API หนึ่งแถวต่อหนึ่งคำขอ (เขียนโดย middleware request-logger เท่านั้น ห้ามแก้หรือลบจากโค้ดของระบบงาน)
 * ไม่เก็บ query string เนื้อหาของคำขอ หรือ token: path คือเส้นทางอย่างเดียว detail มีเฉพาะแถวที่ถูกจัดว่าน่าสงสัย
 * id เป็นเลขเรียง (ไม่โผล่เป็นตัวระบุใน URL) ลบอัตโนมัติเมื่อเก่ากว่า LOG_RETENTION_DAYS ใน @pcshs/shared
 */
export const request_logs = pgTable(
  "request_logs",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    created_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
    method: text().notNull(),
    path: text().notNull(),
    status: integer().notNull(),
    duration_ms: integer().notNull(),
    /** ผู้ใช้ที่เข้าสู่ระบบ (ลบผู้ใช้แล้วเหลือ null บันทึกยังอยู่) */
    user_id: uuid().references(() => users.id, { onDelete: "set null" }),
    ip: text().notNull(),
    user_agent: text().notNull().default(""),
    threat: text({ enum: THREAT_TYPES }),
    detail: text(),
  },
  (t) => [
    index("request_logs_created_idx").on(t.created_at.desc()),
    index("request_logs_threat_idx").on(t.created_at.desc()).where(sql`${t.threat} is not null`),
  ],
);
