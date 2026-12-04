import { Activity, Building2, House, Info, KeyRound, LayoutGrid, ListChecks, NotebookPen, School, Settings, UserCog, UserRound, type LucideIcon } from "lucide-react";
import type { AccessAction, Resource } from "@pcshs/shared";
import type { NavItem } from "./nav-main";

/** รหัสระบบงานในแอปนี้ (เพิ่มเมื่อมีระบบงานใหม่) */
export type SystemKey = "example" | "example_school" | "example_group" | "dev";

/**
 * ส่วนของเมนูตาม "ระดับของผู้ใช้" (เรียงจากบนลงล่างใน sidebar):
 *   user   = ผู้ใช้งานทั่วไป      ทุกคนเห็น  ดูข้อมูลของตัวเอง
 *   school = ผู้จัดการโรงเรียน    สิทธิ์ school_manager  ดูข้อมูลของโรงเรียนที่ตัวเองสังกัด
 *   group  = ผู้จัดการกลุ่ม       สิทธิ์ group_manager   ดูข้อมูลของทุกโรงเรียน
 *   dev    = สำหรับ DEV          สิทธิ์ system_admin    ตั้งค่าระบบและกำหนดว่าใครเป็นผู้จัดการ (สีเหลือง ชิดขอบล่าง)
 * ผู้จัดการโรงเรียน/กลุ่มและ Dev ตั้งโดย Dev ที่หน้า "กำหนดผู้ดูแล" ของแอปนี้ (ไม่ได้มาจากบทบาทของระบบกลาง)
 * สิทธิ์ ดู/เพิ่ม/แก้/ลบ ของแต่ละเมนูให้เพิ่มแก่บทบาท ระดับ หรือรายบุคคลได้ที่หน้า "สิทธิ์การเข้าถึงเมนู" (บวกเพิ่มจากสิทธิ์ของระบบกลาง)
 */
export type SectionKey = "user" | "school" | "group" | "dev";

export type AppSection = {
  key: SectionKey;
  /** ชื่อส่วนแบบสั้น (หัวส่วนใน sidebar, คำกำกับไทล์เมนู, ชื่อกลุ่มในช่องค้นหาเมนู) หัวส่วนไม่มีคำอธิบายเพิ่ม ให้สั้นไว้ */
  name: string;
  /** ชื่อระดับของผู้ใช้ในหน้าบัญชีและสิทธิ์ของฉัน (ส่วนใหญ่ตรงกับ name ส่วน DEV เรียกว่า Dev (ผู้จัดการระบบ)) */
  level: string;
  /** อธิบายระดับนี้ให้ผู้ใช้ในหน้าบัญชีและสิทธิ์ของฉัน */
  detail: string;
  icon: LucideIcon;
  /** สิทธิ์ภายในแอปที่ทำให้อยู่ระดับนี้ (user ไม่ระบุ = ทุกคน) */
  resource?: Resource;
  /** bottom = ชิดขอบล่างของ sidebar แยกจากเมนูอื่น (ใช้กับเมนูของผู้ดูแล) */
  bottom?: boolean;
};

/**
 * ส่วนทั้งสี่ของเมนู เรียงตามลำดับที่แสดง ส่วนที่ผู้ใช้ไม่มีเมนูให้เห็นจะไม่แสดงเลย (ผู้ใช้ทั่วไปเห็นแค่ส่วนแรก)
 * สีประจำส่วนอยู่ที่ nav-main.tsx (NavSection): school เขียว, group ม่วง, dev เหลือง
 */
export const SECTIONS: ReadonlyArray<AppSection> = [
  { key: "user", name: "ทั่วไป", level: "ผู้ใช้งานทั่วไป", detail: "ใช้งานระบบและดูข้อมูลที่คุณสร้างเอง ทุกคนที่เข้าสู่ระบบอยู่ระดับนี้", icon: UserRound },
  {
    key: "school",
    name: "โรงเรียน",
    level: "ผู้จัดการโรงเรียน",
    detail: "ดูและจัดการข้อมูลของทุกคนในโรงเรียนที่คุณสังกัดตามระบบกลาง",
    icon: School,
    resource: "school_manager",
  },
  {
    key: "group",
    name: "กลุ่ม จภ.",
    level: "ผู้จัดการกลุ่ม",
    detail: "ดูและจัดการข้อมูลของทุกโรงเรียนในกลุ่ม",
    icon: Building2,
    resource: "group_manager",
  },
  {
    key: "dev",
    name: "DEV",
    level: "Dev (ผู้จัดการระบบ)",
    detail: "ดูแลระบบ ตั้งค่าการเชื่อมต่อ และกำหนดว่าใครเป็นผู้จัดการโรงเรียน ผู้จัดการกลุ่ม หรือ Dev",
    icon: Settings,
    resource: "system_admin",
    bottom: true,
  },
];

export function sectionOf(key: SectionKey): AppSection {
  return SECTIONS.find((section) => section.key === key) ?? SECTIONS[0]!;
}

export type AppSystem = {
  key: SystemKey;
  name: string;
  icon: LucideIcon;
  /** ส่วนของเมนูที่ระบบนี้อยู่ (ระดับของผู้ใช้ที่เห็นระบบนี้) ดูคำอธิบายที่ SectionKey */
  section: SectionKey;
  /**
   * ระบบที่ต้องมีสิทธิ์อ่าน (read) จึงจะเห็นกลุ่มเมนูของระบบนี้ (ตรงกับ RESOURCES ใน @pcshs/shared)
   * ไม่ระบุ = ทุกคนที่เข้าสู่ระบบเห็นระบบนี้ (เมนูย่อยข้างในยังกรองตามสิทธิ์ของแต่ละรายการได้)
   */
  resource?: Resource;
  /** หมายเหตุสั้นๆ ใต้ชื่อระบบในหน้าบัญชีและสิทธิ์ของฉัน (อธิบายสิทธิ์ที่ไม่ชัดจากชื่อเมนู) */
  note?: string;
  nav: ReadonlyArray<NavItem>;
};

/** ลิงก์ "หน้าแรก" รายการแรกของเมนู */
export const HOME_ITEM: NavItem = { title: "หน้าแรก", icon: House, href: "/dashboard" };

/** ลิงก์ "เกี่ยวกับ" ชิดล่างของ sidebar เหนือเส้นกั้นของส่วน DEV (รายละเอียดของระบบงานนี้ แก้เนื้อหาที่ src/lib/about.ts) ทุกคนที่เข้าสู่ระบบเห็น */
export const ABOUT_ITEM: NavItem = { title: "เกี่ยวกับ", icon: Info, href: "/dashboard/about" };

type CanFn = (resource: Resource, action: AccessAction) => boolean;

/**
 * กรองเมนูตามสิทธิ์ของผู้ใช้: รายการที่มี `access` ต้องมีสิทธิ์นั้นจึงจะแสดง ไม่มี `access` = ทุกคนที่เห็นระบบนี้เห็น
 * กลุ่มที่เมนูย่อยถูกกรองออกหมดจะซ่อนทั้งกลุ่ม เป็นเรื่องหน้าตาเท่านั้น การตรวจจริงอยู่ที่ API เสมอ
 */
export function visibleNav(items: ReadonlyArray<NavItem>, can: CanFn): NavItem[] {
  const result: NavItem[] = [];
  for (const item of items) {
    if (item.access && !can(item.access.resource, item.access.action)) continue;
    if (item.items) {
      const sub_items = item.items.filter((sub) => !sub.access || can(sub.access.resource, sub.access.action));
      if (sub_items.length === 0) continue;
      result.push({ ...item, items: sub_items });
    } else {
      result.push(item);
    }
  }
  return result;
}

/**
 * ระบบงานของแอปนี้: แต่ละระบบเป็นหนึ่งกลุ่มเมนูใน sidebar (แสดงทุกระบบที่มีสิทธิ์ในเมนูเดียว ไม่มีการสลับระบบ)
 * กลุ่มงานส่วนใหญ่มีระบบเดียว ถ้ามีหลายระบบย่อย (เช่น งานบุคคล: ทะเบียนบุคลากร / การลา / ประเมิน) เพิ่มเป็นรายการในนี้
 * `access` ของแต่ละเมนู = สิทธิ์ที่ต้องมีจึงจะเห็นรายการนั้น (สิทธิ์มาจากระบบกลาง ดู README หัวข้อ "สิทธิ์")
 *
 * เพิ่มเมนูใหม่ต้องเลือก "ส่วน" (section) ตามว่าหน้านั้นให้ใครดูข้อมูลระดับไหน แล้วใช้สิทธิ์ให้ตรงกับส่วนนั้น:
 *   section "user"   หน้าที่ผู้ใช้ทุกคนดูข้อมูลของตัวเอง     resource = สิทธิ์ของระบบงานนั้น (เช่น example) หรือไม่ระบุ
 *   section "school" หน้าที่ผู้จัดการโรงเรียนดูทั้งโรงเรียน    resource และ access = "school_manager"
 *   section "group"  หน้าที่ผู้จัดการกลุ่มดูทุกโรงเรียน        resource และ access = "group_manager"
 *   section "dev"    หน้าตั้งค่าระบบสำหรับ Dev                resource และ access = "system_admin"
 * ระบบงานหนึ่งมักมีครบสามระดับ (ดูระบบตัวอย่างด้านล่าง: หน้าเดียวกันแต่ขอบเขตข้อมูลต่างกัน) แยกเป็นสามรายการตามส่วน
 * ซ่อนเมนูเป็นแค่หน้าตา ฝั่ง API ต้องตรวจสิทธิ์และจำกัดข้อมูลตามระดับเองทุกคำขอ (ดู examples.ts ใน @pcshs/shared)
 */
export const SYSTEMS: ReadonlyArray<AppSystem> = [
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
  {
    // เมนูสำหรับผู้พัฒนา/ผู้จัดการระบบ: เห็นเฉพาะผู้มีสิทธิ์ system_admin (รายชื่อผู้จัดการ ดู system-managers.ts และ app-managers.ts ใน @pcshs/shared)
    // Dev ทุกคนกำหนดผู้จัดการโรงเรียน/ผู้จัดการกลุ่มได้ ส่วนการเพิ่ม/ถอน Dev ด้วยกันทำได้เฉพาะเจ้าของ (system_admin: update)
    // หน้า "สิทธิ์การเข้าถึงเมนู" Dev ทุกคนให้สิทธิ์เมนูแก่บทบาท/ระดับ/รายบุคคลได้ (menu-grants.ts ใน @pcshs/shared)
    key: "dev",
    name: "สำหรับ DEV",
    icon: Settings,
    section: "dev",
    resource: "system_admin",
    note: "เมนูของผู้จัดการระบบ ค่าการเชื่อมต่อดูได้อย่างเดียว",
    nav: [
      { title: "Components", icon: LayoutGrid, href: "/dashboard/components", access: { resource: "system_admin", action: "read" } },
      { title: "สถานะเซิร์ฟเวอร์", icon: Activity, href: "/dashboard/settings/server", access: { resource: "system_admin", action: "read" } },
      { title: "ตั้งค่า Callback (SSO)", icon: KeyRound, href: "/dashboard/settings/sso", access: { resource: "system_admin", action: "read" } },
      { title: "กำหนดผู้ดูแล", icon: UserCog, href: "/dashboard/settings/managers", access: { resource: "system_admin", action: "read" } },
      { title: "สิทธิ์การเข้าถึงเมนู", icon: ListChecks, href: "/dashboard/settings/menu-access", access: { resource: "system_admin", action: "read" } },
    ],
  },
];
