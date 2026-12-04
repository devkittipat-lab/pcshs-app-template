import { date, integer, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { STATUS_COMPONENTS } from "@pcshs/shared";

/**
 * สรุปผลตรวจสถานะรายวันของแต่ละส่วน (หน้า "สถานะเซิร์ฟเวอร์") หนึ่งแถวต่อส่วนต่อวัน (วันตามเวลาประเทศไทย)
 * API ตรวจทุก 1 นาที: total_count = จำนวนครั้งที่ตรวจ, ok_count = จำนวนครั้งที่ปกติ
 * first_at = เวลาที่ตรวจครั้งแรกของวัน ใช้คิดว่า API เองหยุดไปกี่นาที (นาทีที่ไม่มีการตรวจ = API ไม่ได้ทำงาน)
 * ไม่แยกตามโรงเรียน ไม่มีข้อมูลส่วนบุคคล เก็บเกิน 90 วันได้ (วันละ 3 แถว)
 */
export const status_daily = pgTable(
  "status_daily",
  {
    component: text({ enum: STATUS_COMPONENTS }).notNull(),
    day: date().notNull(),
    ok_count: integer().notNull().default(0),
    total_count: integer().notNull().default(0),
    first_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.component, t.day] })],
);
