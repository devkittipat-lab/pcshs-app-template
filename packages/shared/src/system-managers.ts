import { z } from "zod";

/**
 * ผู้จัดการระบบ = คนที่เห็นและใช้เมนูของผู้ดูแลแอปนี้ (Components, สถานะเซิร์ฟเวอร์, ตรวจจับการโจมตี, ตั้งค่า Callback (SSO), ผู้จัดการระบบ)
 * รายชื่อเก็บในแอปนี้เอง (ตาราง auth.system_managers) ไม่ได้มาจากระบบกลาง ให้สิทธิ์ `system_admin` (ดู permissions.ts)
 *
 * การตั้งครั้งแรก: ขณะที่ยังไม่มีผู้จัดการระบบเลย บัญชีที่เข้าข้อใดข้อหนึ่งกด "ตั้งฉันเป็นผู้จัดการระบบ" ได้
 *   1. อีเมลของบัญชีอยู่ใน FIRST_MANAGER_EMAILS ของ .env (ผู้ติดตั้งใส่อีเมลโรงเรียนของตัวเอง ไม่ตั้ง = ไม่มีใครผ่านทางนี้)
 *   2. ระบบกลางส่งบทบาท FIRST_MANAGER_ROLE มา (ทางเดิมของ PCSHS-Core เดิม PCSHS Data Center ไม่ส่งบทบาทนี้ ทางนี้จึงไม่มีผลตอนนี้)
 *   (เปลี่ยนจากบทบาทอย่างเดียวเป็นรายชื่ออีเมล 2026-12-07 ตอนย้ายไป PCSHS Data Center ให้เจ้าของโปรเจกต์ยืนยัน)
 * คนแรกที่กดสำเร็จเป็น "เจ้าของ" (is_owner) มีได้คนเดียว และเป็นคนเดียวที่เพิ่ม/ถอนผู้จัดการคนอื่นได้ เจ้าของถอนตัวเองไม่ได้
 * เพิ่มคนอื่นได้สองทาง: เลือกจากบัญชีที่เคยเข้าสู่ระบบแอปนี้ (user_id) หรือพิมพ์อีเมลไว้ล่วงหน้า (email)
 * แบบอีเมล: แถวอยู่สถานะ "รอเข้าสู่ระบบ" (pending) จนบัญชีที่ระบบกลางส่งอีเมลตรงกันเข้าสู่ระบบครั้งถัดไป แล้วผูกกับบัญชีนั้นถาวร
 *
 * ผู้ดูแล SSO เป็นผู้จัดการระบบอัตโนมัติ (เจ้าของโปรเจกต์ขอ 2026-12-21):
 *   คนที่มีชื่อใน Profile SSO ของระบบนี้ที่ Data Center (ExtClientInfo.developer_subs จาก GET /me ของ API ข้อมูล) ได้ระดับ "owner" ทันที
 *   ไม่ต้องกดตั้งตัวเอง ไม่ต้องอยู่ใน FIRST_MANAGER_EMAILS และ **ไม่ถูกเก็บลงตาราง auth.system_managers** (ข้อมูลจากระบบกลางเป็นฐานเดียว 6.6.5)
 *   API ถามรายการนี้จาก Data Center แล้วจำไว้ไม่เกิน SSO_DEVELOPERS_TTL_MS ถอดชื่อออกจาก Profile = หมดสิทธิ์ภายในเวลานั้น
 *   ถาม Data Center ไม่ได้ = ใช้รายการล่าสุดที่เคยได้ (ยังไม่เคยได้ = ไม่มีใครได้สิทธิ์ทางนี้) ห้ามทำให้คำขอของผู้ใช้ล้ม
 *   คนกลุ่มนี้ถอนไม่ได้จากแอปนี้ (ไม่มีแถวให้ถอน) ต้องถอดชื่อที่ Data Center · can_claim ของคนกลุ่มนี้ = false เสมอ
 *
 * Endpoint (router `/system-managers` ทุกเส้นต้อง requireAuth และถูกบันทึกใน request_logs ตามปกติ)
 *   GET    /system-managers/setup              ทุกคนที่เข้าสู่ระบบ → ManagerSetupStatus
 *   POST   /system-managers/claim              ต้องเข้าเงื่อนไขการตั้งครั้งแรกด้านบน (ไม่เข้า = 403 forbidden) มีผู้จัดการอยู่แล้ว = 409 manager_setup_done → 201 SystemManager
 *   GET    /system-managers                    system_admin: read → SystemManagerList (รวม sso_developers)
 *   POST   /system-managers/candidates/search  system_admin: update, body manager_candidate_search_schema → ManagerCandidateList
 *                                              (ใช้ POST เพราะคำค้นเป็นชื่อ/อีเมล ห้ามอยู่ใน path หรือ query ที่ถูกบันทึกใน request_logs)
 *   POST   /system-managers                    system_admin: update, body add_manager_schema → 201 SystemManager
 *                                              ซ้ำกับที่มีอยู่ = 409 manager_exists · user_id ไม่มีจริง = 404 user_not_found
 *   DELETE /system-managers/:id                system_admin: update → 204 · ไม่พบ = 404 manager_not_found · ถอนเจ้าของ = 409 manager_owner_locked
 */

/**
 * บทบาทจากระบบกลางที่กดตั้งตัวเองเป็นผู้จัดการระบบคนแรกได้ (เจ้าของโปรเจกต์กำหนด 2026-12-04 สมัย PCSHS-Core)
 * PCSHS Data Center ส่งบทบาทได้แค่ student, personnel, teacher, staff และ super_admin (เฉพาะผู้พัฒนา Data Center) จึงไม่มีใครได้ school_admin
 * คงค่าไว้เพื่อไม่เปลี่ยนสิทธิ์เงียบๆ ทางที่ใช้ได้ตอนนี้คือ FIRST_MANAGER_EMAILS ใน .env
 */
export const FIRST_MANAGER_ROLE = "school_admin";

export type ManagerSetupStatus = {
  /** มีผู้จัดการระบบอย่างน้อยหนึ่งคนแล้ว */
  has_manager: boolean;
  /** ผู้เรียกกดตั้งตัวเองเป็นคนแรกได้ (ยังไม่มีผู้จัดการ และอีเมลอยู่ใน FIRST_MANAGER_EMAILS หรือมีบทบาท FIRST_MANAGER_ROLE) */
  can_claim: boolean;
};

export type SystemManager = {
  id: string;
  /** null = เพิ่มด้วยอีเมลและเจ้าของอีเมลยังไม่เคยเข้าสู่ระบบ */
  user_id: string | null;
  /** ชื่อจากระบบกลาง null เมื่อยัง pending */
  name: string | null;
  email: string | null;
  school_name: string | null;
  is_owner: boolean;
  /** true = รอเจ้าของอีเมลเข้าสู่ระบบครั้งแรก (user_id เป็น null) */
  pending: boolean;
  /** ชื่อคนที่เพิ่ม null = ตั้งตัวเอง (เจ้าของ) หรือคนเพิ่มถูกลบไปแล้ว */
  added_by_name: string | null;
  created_at: string;
};
/** ผู้ดูแล SSO ที่เคยเข้าสู่ระบบแอปนี้ (ชื่อและอีเมลอ่านจากตาราง users ของแอปนี้ ไม่เก็บเพิ่ม) */
export type SsoDeveloper = { user_id: string; name: string; email: string | null; school_name: string | null };

/** API จำรายการผู้ดูแล SSO จาก Data Center ไว้ไม่เกินนี้ */
export const SSO_DEVELOPERS_TTL_MS = 60_000;

export type SystemManagerList = {
  items: SystemManager[];
  /** ผู้ดูแล SSO ของระบบนี้ที่เคยเข้าสู่ระบบแอปนี้แล้ว (เป็นผู้จัดการระบบระดับเจ้าของโดยอัตโนมัติ) */
  sso_developers: SsoDeveloper[];
  /** ผู้ดูแล SSO ที่ยังไม่เคยเข้าสู่ระบบแอปนี้ (รู้แค่จำนวน) */
  sso_developers_pending: number;
  /** false = ยังถามรายการจาก Data Center ไม่สำเร็จเลย (ยังไม่ตั้ง CORE_API_URL หรือเชื่อมต่อไม่ได้) รายการด้านบนจึงว่าง */
  sso_developers_known: boolean;
};

/** บัญชีที่เคยเข้าสู่ระบบแอปนี้และยังไม่เป็นผู้จัดการระบบ */
export type ManagerCandidate = { user_id: string; name: string; email: string | null; school_name: string | null };
export type ManagerCandidateList = { items: ManagerCandidate[] };

/** จำนวนผลค้นหาสูงสุดต่อครั้ง */
export const MANAGER_CANDIDATE_LIMIT = 20;

/** ค้นจากชื่อหรืออีเมล (ว่าง = คนที่เข้าสู่ระบบล่าสุด) */
export const manager_candidate_search_schema = z.object({ q: z.string().trim().max(100).default("") });
export type ManagerCandidateSearchInput = z.infer<typeof manager_candidate_search_schema>;

/** เพิ่มผู้จัดการ: ระบุอย่างใดอย่างหนึ่ง user_id (บัญชีที่เคยเข้ามา) หรือ email (ล่วงหน้า เก็บเป็นตัวพิมพ์เล็ก) */
export const add_manager_schema = z.union([
  z.strictObject({ user_id: z.uuid() }),
  z.strictObject({ email: z.email().trim().toLowerCase().max(200) }),
]);
export type AddManagerInput = z.infer<typeof add_manager_schema>;
