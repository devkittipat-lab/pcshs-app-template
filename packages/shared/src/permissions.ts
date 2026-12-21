/**
 * สิทธิ์ของแอปนี้ = สิทธิ์จากระบบกลาง + ROLE_ACCESS + สิทธิ์ที่แอปให้เอง (ผู้จัดการ, สิทธิ์การเข้าถึงเมนู) บวกกัน (effectiveAccess)
 * ระบบกลาง PCSHS Data Center ส่ง claim `permissions` รูป { "<รหัสระบบงาน>": ["read", ...] } แต่ตอนนี้เป็น {} เสมอ (เผื่อไว้)
 * สิทธิ์ใช้งานจริงของแอปนี้ตอนนี้จึงมาจากหน้า "สิทธิ์การเข้าถึงเมนู" และ "กำหนดผู้ดูแล" ที่ Dev ของแอปนี้ตั้ง
 * ค่าจากระบบกลาง (บทบาท สิทธิ์) เป็นค่า ณ ตอนเข้าสู่ระบบ มีผลเมื่อผู้ใช้เข้าสู่ระบบครั้งถัดไป (session อยู่ได้ไม่เกิน SESSION_MAX_HOURS)
 *
 * ระบบงานใหม่ได้สิทธิ์มาได้หลายแบบ (รายละเอียดใน CONVENTIONS 6.6.1)
 *   1. ให้จากหน้าเว็บ "สิทธิ์การเข้าถึงเมนู" (GRANTABLE_ACTIONS) แก่บทบาท ระดับในแอป หรือรายบุคคล (แนะนำ)
 *   2. ให้ตามบทบาทใน ROLE_ACCESS ด้านล่าง (ต้องผ่านการรีวิว)
 *   3. สิทธิ์จาก `permissions` ของระบบกลาง เมื่อ Data Center เริ่มส่ง (ตอนนี้ยังไม่ส่ง)
 * บทบาทและรหัสที่ระบบกลางส่งมาจริงดูได้ที่หน้า "บัญชีและสิทธิ์ของฉัน" (/dashboard/account) หลังเข้าสู่ระบบ
 */

import { APP_GRANTABLE_ACTIONS, APP_RESOURCES, APP_ROLE_ACCESS } from "./app/resources";

/**
 * รหัสระบบงาน (resource) ที่แอปนี้ใช้ตรวจสิทธิ์ ต้องตรงกับรหัสของส่วนกลางทุกตัวอักษร
 * เพิ่มระบบงานใหม่ = เพิ่มรหัสใน APP_RESOURCES ของ ./app/resources.ts (ไฟล์ของกลุ่มงาน ไม่แก้ไฟล์นี้) แล้วใช้กับ requireAccess (API) / useAccess().can และ systems.ts (เว็บ)
 * `app_settings` = แก้เนื้อหาหน้า "เกี่ยวกับ" ของแอปนี้ ระบบกลางไม่มีระบบงานนี้ ให้สิทธิ์ผ่าน ROLE_ACCESS หรือหน้า "สิทธิ์การเข้าถึงเมนู"
 * `system_admin` = เมนูของผู้จัดการระบบ (Components, สถานะเซิร์ฟเวอร์, ตรวจจับการโจมตี, ตั้งค่า Callback (SSO), ผู้จัดการระบบ)
 *   ไม่ได้มาจากระบบกลางและไม่ได้มาจาก ROLE_ACCESS: ได้จากรายชื่อในตาราง auth.system_managers ของแอปนี้เท่านั้น (ดู system-managers.ts)
 *   read = ผู้จัดการระบบทุกคน · update = เจ้าของ (คนแรก) ใช้เพิ่ม/ถอนผู้จัดการ
 *   ถ้าระบบกลางส่งสิทธิ์ชื่อนี้มา ให้ทิ้ง (effectiveAccess ตัดออก) กันการได้สิทธิ์จากนอกแอป
 */
export const RESOURCES = [...APP_RESOURCES, "app_settings", "system_admin", "school_manager", "group_manager"] as const;

/**
 * resource ที่แอปนี้ให้เองจากรายชื่อในฐานข้อมูลของแอป (ไม่รับจากระบบกลางและห้ามใส่ใน ROLE_ACCESS)
 *   system_admin   = Dev / ผู้จัดการระบบ (auth.system_managers)
 *   school_manager = ผู้จัดการโรงเรียน: ข้อมูลของโรงเรียนที่ตัวเองสังกัด (auth.app_managers level school)
 *   group_manager  = ผู้จัดการกลุ่ม: ข้อมูลของทุกโรงเรียน (auth.app_managers level group)
 * ระดับของข้อมูลในแต่ละระบบงาน: ผู้ใช้ทั่วไปเห็นของตัวเอง → school_manager เห็นทั้งโรงเรียนตัวเอง → group_manager เห็นทุกโรงเรียน
 */
export const LOCAL_RESOURCES = ["system_admin", "school_manager", "group_manager"] as const satisfies readonly Resource[];
export type Resource = (typeof RESOURCES)[number];

/** การกระทำที่แอปนี้ตรวจ ส่วนกลางอาจส่งการกระทำอื่นมาด้วย (เช่น approve) เพิ่มชื่อที่นี่เมื่อต้องใช้ */
export const ACCESS_ACTIONS = ["read", "create", "update", "delete"] as const;
export type AccessAction = (typeof ACCESS_ACTIONS)[number];

/**
 * resource ที่ Dev ให้สิทธิ์จากหน้าเว็บ "สิทธิ์การเข้าถึงเมนู" ได้ และการกระทำที่ให้ได้ของแต่ละตัว (ดู menu-grants.ts)
 * ห้ามใส่ LOCAL_RESOURCES ในนี้ (ระดับ Dev / ผู้จัดการ ให้จากหน้า "กำหนดผู้ดูแล" เท่านั้น) ระบบงานใหม่ที่อยากให้ตั้งสิทธิ์จากหน้าเว็บได้ให้เพิ่มที่นี่
 */
export const GRANTABLE_ACTIONS = {
  ...APP_GRANTABLE_ACTIONS,
  app_settings: ["update"],
} as const satisfies Partial<Record<Exclude<Resource, (typeof LOCAL_RESOURCES)[number]>, readonly AccessAction[]>>;
export type GrantableResource = keyof typeof GRANTABLE_ACTIONS;

/** สิทธิ์ดิบตามที่ส่วนกลางส่งมา (ชื่อระบบ → การกระทำ) เก็บทุกชื่อแม้แอปนี้ไม่ได้ใช้ */
export type PermissionMap = Record<string, string[]>;

/**
 * สิทธิ์เพิ่มเติมตามบทบาทของส่วนกลาง กำหนดในโค้ดของแอปนี้ เช่น { personnel: { example: ["read", "create"] } }
 * ชื่อบทบาทเป็นของส่วนกลาง (PCSHS Data Center ส่ง student, personnel, teacher, staff, super_admin ดู KNOWN_ROLES)
 * แก้ค่านี้ต้องผ่านการรีวิว เพราะเป็นการให้สิทธิ์ทุกคนที่มีบทบาทนั้นโดยไม่ผ่านหน้า "สิทธิ์การเข้าถึงเมนู"
 */
const CORE_ROLE_ACCESS: Readonly<Record<string, Partial<Record<Resource, readonly AccessAction[]>>>> = {
  // update = แก้เนื้อหาหน้า "เกี่ยวกับ" จากหน้าเว็บ (เจ้าของโปรเจกต์อนุมัติ 2026-12-03)
  // เมนูตั้งค่าระบบย้ายไปใช้สิทธิ์ system_admin (รายชื่อผู้จัดการระบบ) ตั้งแต่ 2026-12-04 ห้ามใส่ system_admin ในนี้
  // PCSHS Data Center ไม่ส่งบทบาท school_admin บรรทัดนี้จึงไม่ให้สิทธิ์ใครตอนนี้ (คงไว้ ไม่เปลี่ยนสิทธิ์เงียบๆ รอเจ้าของโปรเจกต์ตัดสิน 2026-12-07)
  // ระหว่างนี้ Dev ให้ app_settings: update จากหน้า "สิทธิ์การเข้าถึงเมนู" แทนได้
  school_admin: { app_settings: ["update"] },
};

/** สิทธิ์ตามบทบาท: ของแกน (ด้านบน) รวมกับของระบบงานใน ./app/resources.ts (APP_ROLE_ACCESS) การกระทำของ resource เดียวกันบวกกัน */
export const ROLE_ACCESS: Readonly<Record<string, Partial<Record<Resource, readonly AccessAction[]>>>> = mergeRoleAccess(
  CORE_ROLE_ACCESS,
  APP_ROLE_ACCESS,
);

function mergeRoleAccess(
  ...sources: Readonly<Record<string, Partial<Record<Resource, readonly AccessAction[]>>>>[]
): Record<string, Partial<Record<Resource, readonly AccessAction[]>>> {
  const merged: Record<string, Partial<Record<Resource, readonly AccessAction[]>>> = {};
  for (const source of sources) {
    for (const [role, access] of Object.entries(source)) {
      const target = (merged[role] ??= {});
      for (const [resource, actions] of Object.entries(access) as [Resource, readonly AccessAction[]][]) {
        target[resource] = [...new Set([...(target[resource] ?? []), ...actions])];
      }
    }
  }
  return merged;
}

/** สิทธิ์ที่ได้จริงของผู้ใช้ปัจจุบัน ที่ API ส่งให้เว็บใช้ซ่อน/แสดงเมนู (การตรวจจริงอยู่ที่ API เสมอ) */
export type AccessSnapshot = {
  roles: string[];
  /** สิทธิ์จากส่วนกลางรวมกับ ROLE_ACCESS และสิทธิ์ผู้จัดการระบบแล้ว */
  access: PermissionMap;
  /**
   * ระดับที่บัญชีนี้ "เห็นเพราะเป็น Dev" ไม่ใช่เพราะถูกตั้งเป็นผู้จัดการระดับนั้นจริง (ดู devViewResources)
   * เว็บใช้ติดป้ายสีเทา "Dev" ที่หัวกลุ่มเมนู และไม่นับเป็นระดับของบัญชีในหน้าบัญชี
   */
  via_dev: Resource[];
};

/** สถานะผู้จัดการระบบของผู้ใช้ (จากตาราง auth.system_managers) none = ไม่ได้เป็น */
export type ManagerLevel = "none" | "manager" | "owner";

/** สิทธิ์ system_admin ตามสถานะผู้จัดการระบบ */
export const MANAGER_ACCESS: Readonly<Record<ManagerLevel, readonly AccessAction[]>> = {
  none: [],
  manager: ["read"],
  owner: ["read", "update"],
};

/** สิทธิ์ที่แอปนี้ให้เองจากฐานข้อมูลของแอป (อ่านทุกคำขอใน requireAuth) */
export type LocalAccess = {
  /** สถานะ Dev / ผู้จัดการระบบ */
  system: ManagerLevel;
  school_manager: boolean;
  group_manager: boolean;
  /** สิทธิ์ที่ Dev ให้จากหน้า "สิทธิ์การเข้าถึงเมนู" (auth.menu_grants) รวมทุกแถวที่ตรงกับผู้ใช้แล้ว ไม่ระบุ = ไม่มี */
  grants?: PermissionMap;
};
export const NO_LOCAL_ACCESS: LocalAccess = { system: "none", school_manager: false, group_manager: false };

/** ผู้จัดการโรงเรียน/กลุ่มทำได้ครบทุกการกระทำกับข้อมูลในขอบเขตของตัวเอง (ขอบเขตโรงเรียนบังคับที่ service ของแต่ละระบบงาน) */
const DATA_MANAGER_ACTIONS: readonly AccessAction[] = ["read", "create", "update", "delete"];

/**
 * Dev (ผู้จัดการระบบทุกคน) ดู เพิ่ม แก้ และลบข้อมูลระดับโรงเรียนและระดับกลุ่มได้เท่าผู้จัดการ โดยไม่ต้องตั้งตัวเอง (เจ้าของโปรเจกต์กำหนด 2026-12-04)
 * ระดับโรงเรียนยังใช้โรงเรียนที่ Dev สังกัดตามส่วนกลาง (ไม่สังกัด = school_required) รายการที่ Dev เพิ่มเป็นของโรงเรียนที่ Dev สังกัด
 */
const DEV_DATA_ACTIONS: readonly AccessAction[] = DATA_MANAGER_ACTIONS;

/** ระดับที่ได้มาเพราะเป็น Dev เท่านั้น (ไม่ได้ถูกตั้งเป็นผู้จัดการระดับนั้น) */
export function devViewResources(local: LocalAccess): Resource[] {
  if (local.system === "none") return [];
  const result: Resource[] = [];
  if (!local.school_manager) result.push("school_manager");
  if (!local.group_manager) result.push("group_manager");
  return result;
}

/**
 * รวมสิทธิ์จากส่วนกลางกับ ROLE_ACCESS (บวกกัน) แล้วใส่สิทธิ์ที่แอปให้เอง (LOCAL_RESOURCES) ตาม `local`
 * ชื่อใน LOCAL_RESOURCES ที่มากับ `permissions` ของส่วนกลางถูกทิ้งเสมอ สิทธิ์เหล่านี้มาจาก `local` ทางเดียว
 */
export function effectiveAccess(roles: readonly string[], permissions: PermissionMap, local: LocalAccess = NO_LOCAL_ACCESS): PermissionMap {
  const merged = new Map<string, Set<string>>();
  const add = (resource: string, actions: readonly string[]) => {
    const set = merged.get(resource) ?? new Set<string>();
    for (const action of actions) set.add(action);
    merged.set(resource, set);
  };
  for (const [resource, actions] of Object.entries(permissions)) add(resource, actions);
  for (const role of roles) {
    for (const [resource, actions] of Object.entries(ROLE_ACCESS[role] ?? {})) add(resource, actions ?? []);
  }
  for (const resource of LOCAL_RESOURCES) merged.delete(resource);
  // สิทธิ์เมนูที่ Dev ให้ในแอป: รับเฉพาะ resource และการกระทำที่อยู่ใน GRANTABLE_ACTIONS (ค่าอื่นในฐานข้อมูลถูกทิ้ง)
  for (const [resource, allowed] of Object.entries(GRANTABLE_ACTIONS) as [GrantableResource, readonly AccessAction[]][]) {
    const granted = (local.grants?.[resource] ?? []).filter((action) => (allowed as readonly string[]).includes(action));
    if (granted.length > 0) add(resource, granted);
  }
  if (local.system !== "none") {
    add("system_admin", MANAGER_ACCESS[local.system]);
    add("school_manager", DEV_DATA_ACTIONS);
    add("group_manager", DEV_DATA_ACTIONS);
  }
  if (local.school_manager) add("school_manager", DATA_MANAGER_ACTIONS);
  if (local.group_manager) add("group_manager", DATA_MANAGER_ACTIONS);
  return Object.fromEntries([...merged].map(([resource, actions]) => [resource, [...actions].sort()]));
}

/** มีสิทธิ์ทำ `action` กับ `resource` ไหม (ไม่มีชื่อในรายการ = ไม่มีสิทธิ์) */
export function hasAccess(access: PermissionMap, resource: Resource, action: AccessAction): boolean {
  return access[resource]?.includes(action) === true;
}
