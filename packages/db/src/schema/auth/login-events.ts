import { index, inet, integer, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { LOGIN_EVENT_TYPES } from "@pcshs/shared";
import { users } from "../public/users";
import { auth_schema } from "./schema";

/**
 * ประวัติการเข้า/ออกจากระบบของแอปนี้ (ใช้ตรวจย้อนหลัง) ห้ามเก็บ token, code หรือ client secret ในตารางนี้
 * แถวเก่าควรลบตามอายุที่โรงเรียนกำหนด (ยังไม่มีงานลบอัตโนมัติ)
 */
export const login_events = auth_schema.table(
  "login_events",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    /** null ได้: เข้าสู่ระบบล้มเหลวก่อนรู้ว่าเป็นใคร */
    user_id: uuid().references(() => users.id, { onDelete: "set null" }),
    event_type: text({ enum: LOGIN_EVENT_TYPES }).notNull(),
    /** รหัสข้อผิดพลาด (SsoErrorCode) เฉพาะ login_failed */
    failure_reason: text(),
    ip_address: inet(),
    /** ชื่ออ่านง่ายจาก user agent เช่น "Chrome บน Windows" */
    device_name: text(),
    user_agent: text(),
    created_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("login_events_user_idx").on(t.user_id, t.created_at.desc()), index("login_events_created_idx").on(t.created_at)],
);
