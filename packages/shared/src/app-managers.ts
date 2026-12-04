import { z } from "zod";

/**
 * ผู้ดูแลข้อมูลของแอปนี้ สองระดับ (เจ้าของโปรเจกต์กำหนด 2026-12-04) ตั้งโดย Dev (ผู้จัดการระบบ) ในแอปนี้เท่านั้น บทบาทจากระบบกลางไม่มีผล
 *   school = ผู้จัดการโรงเรียน: เห็นและจัดการข้อมูลของ "โรงเรียนที่ตัวเองสังกัดตามระบบกลาง" เท่านั้น (สิทธิ์ `school_manager`)
 *   group  = ผู้จัดการกลุ่ม: เห็นและจัดการข้อมูลของทุกโรงเรียน (สิทธิ์ `group_manager`)
 * สองระดับเป็นอิสระต่อกัน คนหนึ่งเป็นได้ทั้งสองระดับ (คนละแถว) แต่ละระดับมีได้หลายคน
 * ผู้ใช้ทั่วไป (ไม่อยู่ในรายชื่อ) เห็นเฉพาะข้อมูลของตัวเอง
 * รายชื่อเก็บในตาราง auth.app_managers เพิ่มได้สองทางเหมือนผู้จัดการระบบ: user_id (บัญชีที่เคยเข้าสู่ระบบ) หรือ email ล่วงหน้า
 * (แถวอีเมลค้าง pending จนบัญชีที่อีเมลตรงกันเข้าสู่ระบบ แล้วผูกถาวร กติกาเดียวกับ system-managers.ts)
 *
 * Endpoint (router `/app-managers` ทุกเส้น requireAuth + requireAccess("system_admin", "read") = Dev ทุกคนจัดการได้ ไม่จำกัดเฉพาะเจ้าของ)
 *   GET    /app-managers                    → AppManagerList (ทั้งสองระดับ เรียง level แล้ว created_at)
 *   POST   /app-managers/candidates/search  body app_manager_candidate_search_schema → ManagerCandidateList
 *                                           (คนที่ยังไม่มีระดับ `level` นั้น; ใช้ POST เพราะคำค้นเป็นชื่อ/อีเมล)
 *   POST   /app-managers                    body add_app_manager_schema → 201 AppManager
 *                                           ซ้ำในระดับเดียวกัน = 409 manager_exists · user_id ไม่มีจริง = 404 user_not_found
 *   DELETE /app-managers/:id                → 204 · ไม่พบ = 404 manager_not_found
 */
export const APP_MANAGER_LEVELS = ["school", "group"] as const;
export type AppManagerLevel = (typeof APP_MANAGER_LEVELS)[number];
export const APP_MANAGER_LEVEL_LABELS: Record<AppManagerLevel, string> = { school: "ผู้จัดการโรงเรียน", group: "ผู้จัดการกลุ่ม" };

export type AppManager = {
  id: string;
  level: AppManagerLevel;
  /** null = เพิ่มด้วยอีเมลและเจ้าของอีเมลยังไม่เคยเข้าสู่ระบบ */
  user_id: string | null;
  name: string | null;
  email: string | null;
  /** โรงเรียนที่บัญชีนี้สังกัดตามระบบกลาง (ระดับ school = โรงเรียนที่เขาดูแล) null = ยัง pending หรือไม่สังกัดโรงเรียน */
  school_name: string | null;
  pending: boolean;
  added_by_name: string | null;
  created_at: string;
};
export type AppManagerList = { items: AppManager[] };

export const app_manager_candidate_search_schema = z.object({
  level: z.enum(APP_MANAGER_LEVELS),
  q: z.string().trim().max(100).default(""),
});
export type AppManagerCandidateSearchInput = z.infer<typeof app_manager_candidate_search_schema>;

export const add_app_manager_schema = z.union([
  z.strictObject({ level: z.enum(APP_MANAGER_LEVELS), user_id: z.uuid() }),
  z.strictObject({ level: z.enum(APP_MANAGER_LEVELS), email: z.email().trim().toLowerCase().max(200) }),
]);
export type AddAppManagerInput = z.infer<typeof add_app_manager_schema>;
