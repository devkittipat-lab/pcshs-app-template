import { Building2, NotebookPen, School } from "@/components/ui/icons";
import type { AppSystem } from "./systems";

/**
 * จุดต่อของระบบงาน (ไฟล์ของกลุ่มงาน): เมนูและชื่อหน้าของระบบงานที่กลุ่มงานสร้างเอง
 * เทมเพลตไม่แก้ไฟล์นี้หลังรุ่น 1.0.0 การอัปเดตตามเทมเพลตจึงไม่ชนกับที่เพิ่มไว้ (docs/template-update.md)
 * ระบบงานใหม่ = เพิ่มหนึ่งออบเจ็กต์ใน APP_SYSTEMS กับชื่อหน้าใน APP_PAGE_TITLES ที่นี่ ไฟล์แกน systems.ts และ dashboard-shell.tsx ไม่ต้องแก้
 * (นำเข้า type จาก systems.ts เท่านั้น ห้ามนำเข้าค่าจากไฟล์นั้น ไม่เช่นนั้นเกิดการนำเข้าวนกัน)
 *
 * เพิ่มเมนูใหม่ต้องเลือก "ส่วน" (section) ตามว่าหน้านั้นให้ใครดูข้อมูลระดับไหน แล้วใช้สิทธิ์ให้ตรงกับส่วนนั้น:
 *   section "user"   หน้าที่ผู้ใช้ทุกคนดูข้อมูลของตัวเอง     resource = สิทธิ์ของระบบงานนั้น (เช่น example) หรือไม่ระบุ
 *   section "school" หน้าที่ผู้จัดการโรงเรียนดูทั้งโรงเรียน    resource และ access = "school_manager"
 *   section "group"  หน้าที่ผู้จัดการกลุ่มดูทุกโรงเรียน        resource และ access = "group_manager"
 * (section "dev" เป็นของเมนูตั้งค่าระบบของเทมเพลต ไม่ใช้กับระบบงานของกลุ่มงาน)
 * ระบบงานหนึ่งมักมีครบสามระดับ (ดูระบบตัวอย่างด้านล่าง: หน้าเดียวกันแต่ขอบเขตข้อมูลต่างกัน) แยกเป็นสามรายการตามส่วน
 * ซ่อนเมนูเป็นแค่หน้าตา ฝั่ง API ต้องตรวจสิทธิ์และจำกัดข้อมูลตามระดับเองทุกคำขอ (ดู examples.ts ใน @pcshs/shared)
 *
 * แต่ละรายการ:
 *   key       รหัสไม่ซ้ำกับรายการอื่น (ระบบเดียวกันที่อยู่หลายส่วนใช้ key ต่างกัน เช่น leave / leave_school / leave_group)
 *   resource  สิทธิ์ read ที่ต้องมีจึงจะเห็นกลุ่มเมนูนี้ (ตรงกับ APP_RESOURCES ใน packages/shared/src/app/resources.ts)
 *   nav       เมนูย่อยในกลุ่ม แต่ละรายการมี `access` = สิทธิ์ที่ต้องมีจึงจะเห็นรายการนั้น
 *             (รายการที่มีเมนูย่อยซ้อน ใส่ `items: [{ title, href, access }]`)
 *   icon      ไอคอนจาก "@/components/ui/icons" เท่านั้น (ถ้าไม่มีชื่อที่ต้องการ ดูวิธีเพิ่มใน skill ui-dev)
 *
 * `example` = ระบบตัวอย่าง (modules/examples) ลบทิ้งได้เมื่อเริ่มทำงานจริง (ลบทั้งสามรายการด้านล่างกับสามบรรทัดใน APP_PAGE_TITLES)
 */
export const APP_SYSTEMS: ReadonlyArray<AppSystem> = [
  {
    key: "example",
    name: "ระบบตัวอย่าง",
    icon: NotebookPen,
    section: "user",
    resource: "example",
    nav: [{ title: "รายการของฉัน", icon: NotebookPen, href: "/dashboard/examples", access: { resource: "example", action: "read" } }],
  },
  {
    key: "example_school",
    name: "ระบบตัวอย่าง",
    icon: NotebookPen,
    section: "school",
    resource: "school_manager",
    nav: [{ title: "รายการของโรงเรียน", icon: School, href: "/dashboard/school/examples", access: { resource: "school_manager", action: "read" } }],
  },
  {
    key: "example_group",
    name: "ระบบตัวอย่าง",
    icon: NotebookPen,
    section: "group",
    resource: "group_manager",
    nav: [{ title: "รายการทุกโรงเรียน", icon: Building2, href: "/dashboard/group/examples", access: { resource: "group_manager", action: "read" } }],
  },

  // ตัวอย่างการเพิ่มระบบที่สอง (เอา // หน้าบรรทัดออกแล้วแก้ชื่อ): ระบบ "การลา" มีหน้าของผู้ใช้ทั่วไป 2 หน้า
  // และหน้าอนุมัติของผู้จัดการโรงเรียน 1 หน้า (ใส่ resource: "leave" ใน APP_RESOURCES ของ packages/shared/src/app/resources.ts ก่อน
  // และอย่าลืมเพิ่ม import ไอคอนที่ใช้ด้านบนของไฟล์)
  // {
  //   key: "leave",
  //   name: "ระบบการลา",
  //   icon: CalendarDays,
  //   section: "user",
  //   resource: "leave",
  //   nav: [
  //     { title: "ใบลาของฉัน", icon: CalendarDays, href: "/dashboard/leave", access: { resource: "leave", action: "read" } },
  //     { title: "ยื่นใบลา", icon: FilePlus, href: "/dashboard/leave/new", access: { resource: "leave", action: "create" } },
  //   ],
  // },
  // {
  //   key: "leave_school",
  //   name: "ระบบการลา",
  //   icon: CalendarDays,
  //   section: "school",
  //   resource: "school_manager",
  //   nav: [{ title: "อนุมัติใบลา", icon: School, href: "/dashboard/school/leave", access: { resource: "school_manager", action: "read" } }],
  // },
];

/**
 * ชื่อหน้าใน breadcrumb ของหน้าที่เพิ่มเอง (key = path เต็ม) หน้าที่ไม่ได้ใส่ไว้จะขึ้นเป็น "หน้าแรก"
 * รวมหน้าที่ไม่อยู่ในเมนูด้วย เช่น หน้ารายละเอียด /dashboard/leave/new ต้องใส่ชื่อทีละ path (เส้นทางที่มีตัวแปรอย่าง [id] ใช้ไม่ได้)
 */
export const APP_PAGE_TITLES: Readonly<Record<string, string>> = {
  "/dashboard/examples": "รายการของฉัน",
  "/dashboard/school/examples": "รายการของโรงเรียน",
  "/dashboard/group/examples": "รายการทุกโรงเรียน",
  // "/dashboard/leave": "ใบลาของฉัน",
  // "/dashboard/leave/new": "ยื่นใบลา",
};
