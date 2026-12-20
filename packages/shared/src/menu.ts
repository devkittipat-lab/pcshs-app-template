import { z } from "zod";

/**
 * ทางลัดของเมนู (ดาว): ผู้ใช้ปักหมุดเมนูที่ใช้บ่อยไว้บนสุดของแถบข้าง แบบเดียวกับเว็บหลัก PCSHS Data Center
 * เก็บต่อบัญชี ใช้ได้ทุกเครื่อง ตาราง auth.menu_pins (เจ้าของโปรเจกต์อนุมัติ 2026-12-21)
 *   user_id uuid PK → users (cascade) · pinned text[] not null default '{}' · updated_at timestamptz
 *   check: จำนวนไม่เกิน MAX_MENU_PINS
 * เก็บแค่ path ของเมนู ไม่ใช่ข้อมูลของคน (CONVENTIONS 6.6.5) ยังไม่มีแถว = ยังไม่เคยปักหมุด (pinned ว่าง)
 *
 * Endpoint (requireAuth ทุกคนที่เข้าสู่ระบบ ของตัวเองเท่านั้น ไม่รับ user_id จากคำขอ)
 *   GET /menu/pins  → MenuPins
 *   PUT /menu/pins  body set_menu_pins_schema → MenuPins (แทนที่ทั้งรายการ ลำดับตามที่ส่ง)
 *
 * ทางลัดไม่ให้สิทธิ์: API เก็บ path ตามที่ส่งมาโดยไม่ตรวจว่าเมนูมีจริง เว็บแสดงเฉพาะ path ที่ตรงกับเมนูที่ผู้ใช้เห็นได้ในตอนนั้น
 * (เมนูที่ถูกถอนสิทธิ์หรือถูกลบจาก systems.ts จะไม่แสดง แต่ยังอยู่ในรายการจนกว่าผู้ใช้จะบันทึกใหม่)
 */

/** ปักหมุดได้ไม่เกินกี่เมนู (ค่าเดียวกับเว็บหลัก) */
export const MAX_MENU_PINS = 8;
export const MENU_PATH_MAX_LENGTH = 200;

/** path ของหน้าใน dashboard เช่น /dashboard/examples ไม่มี query string, # หรือโดเมน */
export const menu_path_schema = z
  .string()
  .max(MENU_PATH_MAX_LENGTH)
  .regex(/^\/dashboard(\/[a-z0-9-]+)*$/, "path ของเมนูไม่ถูกต้อง");

export const set_menu_pins_schema = z.strictObject({
  pinned: z
    .array(menu_path_schema)
    .max(MAX_MENU_PINS, `ปักหมุดได้ไม่เกิน ${MAX_MENU_PINS} เมนู`)
    .refine((items) => new Set(items).size === items.length, "มีเมนูซ้ำกัน"),
});
export type SetMenuPinsInput = z.infer<typeof set_menu_pins_schema>;

/** path ของเมนูที่ปักหมุด ตามลำดับที่ผู้ใช้จัด */
export type MenuPins = { pinned: string[] };

/** สลับสถานะปักหมุดของเมนูหนึ่งรายการ: มีอยู่ = เอาออก · ไม่มี = ต่อท้าย · เต็มแล้ว = null (ให้เว็บแจ้งผู้ใช้) */
export function toggleMenuPin(pinned: readonly string[], path: string): string[] | null {
  if (pinned.includes(path)) return pinned.filter((item) => item !== path);
  if (pinned.length >= MAX_MENU_PINS) return null;
  return [...pinned, path];
}
