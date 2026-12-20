import { eq } from "drizzle-orm";
import { menu_pins } from "@pcshs/db";
import { db } from "../../lib/db";

export const menu_repository = {
  /** path ที่ปักหมุดของผู้ใช้ (ยังไม่มีแถว = undefined) */
  async findPinned(user_id: string): Promise<string[] | undefined> {
    const [row] = await db.select({ pinned: menu_pins.pinned }).from(menu_pins).where(eq(menu_pins.user_id, user_id));
    return row?.pinned;
  },
  /** บันทึกทับทั้งรายการ (สร้างแถวถ้ายังไม่มี) คำสั่งเดียว */
  async savePinned(user_id: string, pinned: string[]): Promise<string[]> {
    const [row] = await db
      .insert(menu_pins)
      .values({ user_id, pinned })
      .onConflictDoUpdate({ target: menu_pins.user_id, set: { pinned, updated_at: new Date() } })
      .returning({ pinned: menu_pins.pinned });
    return row?.pinned ?? pinned;
  },
};
