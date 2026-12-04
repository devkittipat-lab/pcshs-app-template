import { pgSchema } from "drizzle-orm/pg-core";

/** Postgres schema `auth`: ตารางที่เกี่ยวกับการเข้าใช้งาน (คำขอ SSO, refresh token, ประวัติการเข้าสู่ระบบ) */
export const auth_schema = pgSchema("auth");
