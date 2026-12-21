import type { AccessAction } from "../permissions";

/**
 * จุดต่อของระบบงาน (ไฟล์ของกลุ่มงาน): รหัสระบบงานและสิทธิ์ของระบบงานที่กลุ่มงานสร้างเอง
 * เทมเพลตไม่แก้ไฟล์นี้หลังรุ่น 1.0.0 การอัปเดตตามเทมเพลตจึงไม่ชนกับที่เพิ่มไว้ (docs/template-update.md)
 * ระบบงานใหม่ = เพิ่มรหัสใน APP_RESOURCES แล้วเลือกวิธีให้สิทธิ์ด้านล่าง (CONVENTIONS 6.6.1) ไฟล์แกน permissions.ts ไม่ต้องแก้
 *
 * `example` = ระบบตัวอย่าง (modules/examples) ลบทิ้งได้เมื่อเริ่มทำงานจริง
 */
export const APP_RESOURCES = ["example"] as const;
export type AppResource = (typeof APP_RESOURCES)[number];

/** resource ที่ Dev ให้สิทธิ์จากหน้าเว็บ "สิทธิ์การเข้าถึงเมนู" ได้ และการกระทำที่ให้ได้ของแต่ละตัว (แนะนำทางนี้) */
export const APP_GRANTABLE_ACTIONS = {
  example: ["read", "create", "update", "delete"],
} as const satisfies Partial<Record<AppResource, readonly AccessAction[]>>;

/**
 * สิทธิ์ตามบทบาทของส่วนกลาง เช่น { personnel: { example: ["read", "create"] } } (student, personnel, teacher, staff, super_admin)
 * ให้ทุกคนที่มีบทบาทนั้นโดยไม่ผ่านหน้า "สิทธิ์การเข้าถึงเมนู" แก้แล้วต้องผ่านการรีวิว
 */
export const APP_ROLE_ACCESS: Readonly<Record<string, Partial<Record<AppResource, readonly AccessAction[]>>>> = {};

/**
 * เมนูของระบบงานที่แสดงในหน้า "สิทธิ์การเข้าถึงเมนู" ให้ Dev ติ๊กให้สิทธิ์ได้ (ต้องมี resource นี้ใน APP_GRANTABLE_ACTIONS ด้วย)
 * name = ชื่อที่ Dev เห็น · detail = อธิบายว่าได้สิทธิ์แล้วเห็นหรือทำอะไรได้
 * เพิ่ม resource ใน APP_GRANTABLE_ACTIONS แล้วต้อง `pnpm db:push` (check constraint ของ auth.menu_grants สร้างจากรายการนี้)
 */
export const APP_MENU_GRANT_MENUS: ReadonlyArray<{ resource: keyof typeof APP_GRANTABLE_ACTIONS; name: string; detail: string }> = [
  { resource: "example", name: "ระบบตัวอย่าง", detail: "เมนู \"รายการของฉัน\" ผู้ใช้เห็นและจัดการเฉพาะรายการที่ตัวเองสร้าง" },
];
