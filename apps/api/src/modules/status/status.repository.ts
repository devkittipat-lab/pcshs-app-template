import { sql } from "drizzle-orm";
import { db } from "../../lib/db";

export const status_repository = {
  /** ส่งคำสั่งทดสอบไปฐานข้อมูล (ไม่อ่านตารางใด) ต่อไม่ได้หรือช้าเกินกำหนด = throw */
  async ping(): Promise<void> {
    await db.execute(sql`select 1`);
  },
};
