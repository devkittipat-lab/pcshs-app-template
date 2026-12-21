import { APP_MENU_GRANT_MENUS } from "./app/resources";
import { z } from "zod";
import { ACCESS_ACTIONS, GRANTABLE_ACTIONS, type AccessAction, type GrantableResource } from "./permissions";
import { APP_MANAGER_LEVELS } from "./app-managers";

/**
 * สิทธิ์การเข้าถึงเมนู: Dev ให้สิทธิ์ของเมนู (resource) แก่ "บทบาทจากระบบกลาง" "ระดับในแอป" หรือ "รายบุคคล" จากหน้าเว็บ
 * (เจ้าของโปรเจกต์กำหนด 2026-12-04) เก็บในตาราง auth.menu_grants
 *
 * หลักการ
 *   - เป็นสิทธิ์จริง ไม่ใช่แค่ซ่อนเมนู: requireAuth อ่านทุกคำขอแล้วรวมเข้า access ผ่าน effectiveAccess (LocalAccess.grants)
 *     จึงมีผลกับ requireAccess / hasAccess ฝั่ง API และ useAccess().can ฝั่งเว็บทันทีโดยไม่ต้องเข้าสู่ระบบใหม่
 *   - บวกเพิ่มอย่างเดียว: ไม่ลดสิทธิ์ที่ระบบกลางส่งมาหรือที่ได้จาก ROLE_ACCESS
 *   - ให้ได้เฉพาะ resource ใน GRANTABLE_ACTIONS (permissions.ts) และเฉพาะการกระทำที่ระบุไว้ของ resource นั้น
 *     ระดับ Dev / ผู้จัดการโรงเรียน / ผู้จัดการกลุ่ม (LOCAL_RESOURCES) ให้จากหน้านี้ไม่ได้ ใช้หน้า "กำหนดผู้ดูแล"
 *
 * ผู้รับสิทธิ์ (target) สามแบบ
 *   role  = บทบาทจากระบบกลาง `code` คือรหัสบทบาทตามที่ระบบกลางส่งมา (เช่น personnel) ผู้ใช้ที่มีบทบาทนั้นใน users.roles ได้สิทธิ์
 *           เก็บแค่รหัสไว้อ้าง ไม่ได้เก็บทะเบียนบทบาทหรือบทบาทของใคร (CONVENTIONS 6.6.5)
 *   level = ระดับในแอป `code` คือ school (ผู้จัดการโรงเรียน) หรือ group (ผู้จัดการกลุ่ม) เฉพาะคนที่ถูกตั้งจริงใน auth.app_managers
 *           (Dev ที่เห็นระดับนั้นเพราะเป็น Dev ไม่นับ)
 *   user  = รายบุคคล อ้าง users.id (บัญชีที่เคยเข้าสู่ระบบ) ชื่อและโรงเรียน join จาก users ไม่เก็บซ้ำ
 * หนึ่งแถว = หนึ่ง resource ต่อหนึ่งผู้รับ (ซ้ำไม่ได้) สิทธิ์ของคนหนึ่ง = ผลรวมของทุกแถวที่ตรงกับเขา
 *
 * Endpoint (router `/menu-grants` ทุกเส้น requireAuth + requireAccess("system_admin", "read") = Dev ทุกคน)
 *   GET    /menu-grants                    → MenuGrantList (เรียง resource, kind (role, level, user), แล้ว created_at)
 *   PUT    /menu-grants                    body set_menu_grant_schema → 200 MenuGrant (สร้างหรือแทนที่ actions ของ resource + ผู้รับนั้น)
 *                                          actions ว่าง = ลบแถวนั้น → 204 (ไม่มีแถวอยู่แล้วก็ 204)
 *                                          user_id ไม่มีจริง = 404 user_not_found
 *   DELETE /menu-grants/:id                → 204 · ไม่พบ = 404 menu_grant_not_found
 *   POST   /menu-grants/candidates/search  body manager_candidate_search_schema → ManagerCandidateList
 *                                          (บัญชีที่เคยเข้าสู่ระบบทั้งหมด; ใช้ POST เพราะคำค้นเป็นชื่อ/อีเมล)
 */

/** เมนูที่ให้สิทธิ์จากหน้าเว็บได้ เรียงตามที่แสดง เมนูของระบบงานใหม่เพิ่มที่ APP_MENU_GRANT_MENUS ใน ./app/resources.ts (ไม่แก้ไฟล์นี้) ชื่อคือชื่อที่ Dev เห็นในหน้า "สิทธิ์การเข้าถึงเมนู" เพิ่มระบบงานใหม่ให้เพิ่มที่นี่และที่ GRANTABLE_ACTIONS */
export const MENU_GRANT_MENUS: ReadonlyArray<{ resource: GrantableResource; name: string; detail: string }> = [
  // เมนูของระบบงานที่กลุ่มงานเพิ่มเอง (./app/resources.ts)
  ...APP_MENU_GRANT_MENUS,
  { resource: "app_settings", name: "หน้าเกี่ยวกับ", detail: "ทุกคนอ่านได้อยู่แล้ว สิทธิ์นี้ใช้แก้เนื้อหาของหน้า" },
];

/** ชื่อการกระทำภาษาไทย (หัวคอลัมน์ในหน้ากำหนดสิทธิ์) */
export const ACCESS_ACTION_LABELS: Record<AccessAction, string> = { read: "ดู", create: "เพิ่ม", update: "แก้ไข", delete: "ลบ" };

export const MENU_GRANT_KINDS = ["role", "level", "user"] as const;
export type MenuGrantKind = (typeof MENU_GRANT_KINDS)[number];

export type MenuGrant = {
  id: string;
  resource: GrantableResource;
  kind: MenuGrantKind;
  /** kind role = รหัสบทบาทของระบบกลาง · kind level = "school" | "group" · kind user = null */
  code: string | null;
  /** kind user เท่านั้น */
  user_id: string | null;
  /** ชื่อ อีเมล และโรงเรียนของบุคคล (join จาก users) kind อื่น = null */
  user_name: string | null;
  user_email: string | null;
  user_school_name: string | null;
  /** เรียงตาม ACCESS_ACTIONS อย่างน้อยหนึ่งรายการ */
  actions: AccessAction[];
  updated_at: string;
};
export type MenuGrantList = { items: MenuGrant[] };

const grantable_resources = Object.keys(GRANTABLE_ACTIONS) as [GrantableResource, ...GrantableResource[]];

const menu_grant_target_schema = z.discriminatedUnion("kind", [
  /** รหัสบทบาทของระบบกลาง: ตัวพิมพ์เล็ก ตัวเลข ขีดล่าง (ส่วนกลางเพิ่มบทบาทใหม่ได้ จึงไม่จำกัดที่ KNOWN_ROLES) */
  z.strictObject({ kind: z.literal("role"), code: z.string().trim().regex(/^[a-z][a-z0-9_]{0,49}$/) }),
  z.strictObject({ kind: z.literal("level"), code: z.enum(APP_MANAGER_LEVELS) }),
  z.strictObject({ kind: z.literal("user"), user_id: z.uuid() }),
]);
export type MenuGrantTarget = z.infer<typeof menu_grant_target_schema>;

/** ตั้งสิทธิ์ของ resource หนึ่งให้ผู้รับหนึ่งราย (แทนที่ของเดิมทั้งชุด) actions ว่าง = ถอนสิทธิ์ */
export const set_menu_grant_schema = z
  .strictObject({
    resource: z.enum(grantable_resources),
    target: menu_grant_target_schema,
    actions: z.array(z.enum(ACCESS_ACTIONS)).max(ACCESS_ACTIONS.length),
  })
  .superRefine((value, ctx) => {
    const allowed: readonly AccessAction[] = GRANTABLE_ACTIONS[value.resource];
    for (const action of value.actions) {
      if (!allowed.includes(action)) ctx.addIssue({ code: "custom", path: ["actions"], message: `ให้สิทธิ์ ${action} ของ ${value.resource} ไม่ได้` });
    }
  });
export type SetMenuGrantInput = z.infer<typeof set_menu_grant_schema>;
