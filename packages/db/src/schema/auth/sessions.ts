import { index, timestamp, uuid } from "drizzle-orm/pg-core";
import { auth_schema } from "./schema";
import { users } from "../public/users";

/** refresh token แต่ละใบ (id = jti ใน JWT) ใช้หมุนเวียนและตรวจการใช้ซ้ำ ไม่เก็บตัว token */
export const refresh_tokens = auth_schema.table(
  "refresh_tokens",
  {
    id: uuid().primaryKey(),
    user_id: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expires_at: timestamp({ withTimezone: true }).notNull(),
    revoked_at: timestamp({ withTimezone: true }),
    /** เวลาที่เข้าสู่ระบบผ่าน SSO จริง (ส่งต่อทุกครั้งที่หมุน) ใช้คิดเพดานอายุ session */
    session_started_at: timestamp({ withTimezone: true }).notNull(),
    created_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("refresh_tokens_user_idx").on(t.user_id)],
);
