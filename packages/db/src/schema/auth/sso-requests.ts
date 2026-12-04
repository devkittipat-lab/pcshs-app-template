import { text, timestamp, uuid } from "drizzle-orm/pg-core";
import { auth_schema } from "./schema";

/**
 * คำขอเข้าสู่ระบบผ่าน SSO ที่รอ callback จากระบบกลาง (อายุ 10 นาที ใช้ได้ครั้งเดียว: callback ลบแถวแบบอะตอมมิก)
 * เก็บในฐานข้อมูล ไม่ใช่หน่วยความจำ เพราะ callback อาจไปตกที่ API คนละโปรเซส/เครื่องกับตอนเริ่ม
 * state และคุกกี้ผูกเบราว์เซอร์เก็บเฉพาะแฮช nonce / code_verifier ต้องใช้ค่าจริงตอนแลก code
 */
export const sso_requests = auth_schema.table("sso_requests", {
  id: uuid().primaryKey(),
  state_hash: text().notNull().unique(),
  bind_hash: text().notNull(),
  nonce: text().notNull(),
  code_verifier: text().notNull(),
  /** path ในเว็บที่จะพากลับไปหลังเข้าสู่ระบบสำเร็จ (ตรวจรูปแบบแล้ว) */
  return_to: text().notNull(),
  expires_at: timestamp({ withTimezone: true }).notNull(),
  created_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
});
