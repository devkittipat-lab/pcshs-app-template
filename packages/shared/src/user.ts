import { z } from "zod";

/** id ของตารางหลักในแอปนี้เป็น uuid (v7 สร้างในแอป ดู packages/db/src/uuid.ts) */
export const uuid_schema = z.uuid();

/**
 * บทบาทของระบบกลางที่รู้จัก ใช้แสดงชื่อไทยเท่านั้น (ตรงกับตัวเลือก "บทบาทที่เข้าระบบนี้ได้" ในหน้าระบบย่อยของ PCSHS-Core)
 * บทบาทของผู้ใช้จริงเป็น string ตามที่ส่วนกลางส่งมา (ส่วนกลางเพิ่มบทบาทใหม่ได้โดยแอปนี้ไม่ต้องแก้โค้ด บทบาทที่ไม่รู้จักแสดงเป็นชื่อดิบ)
 * บทบาทไหนเข้าแอปนี้ได้ ส่วนกลางเป็นผู้กำหนดตอนลงทะเบียน (ไม่อนุญาต = ส่วนกลางตอบ access_denied ตั้งแต่ก่อนมาถึงแอป)
 */
export const KNOWN_ROLES = ["personnel", "student", "parent", "alumni", "school_admin", "super_admin"] as const;
export type KnownRole = (typeof KNOWN_ROLES)[number];

/**
 * ผู้ใช้ของแอปนี้ = สำเนาข้อมูลจากระบบกลาง ณ ตอนเข้าสู่ระบบครั้งล่าสุด (อัปเดตทุกครั้งที่เข้าสู่ระบบผ่าน SSO)
 * แอปนี้ไม่สร้าง/แก้ไขบัญชีเอง ตัวตน โรงเรียน บทบาท และสิทธิ์ทั้งหมดมาจากส่วนกลาง
 */
export type User = {
  /** id ภายในแอปนี้ (ใช้อ้างในตารางของแอป เช่น created_by) */
  id: string;
  /** รหัสผู้ใช้ของระบบกลาง (claim `sub`) ไม่เปลี่ยนตลอดอายุบัญชี */
  sub: string;
  email: string | null;
  /** ชื่อเต็มสำหรับแสดงผล (claim `name`) */
  name: string;
  given_name: string | null;
  family_name: string | null;
  /** โรงเรียนที่สังกัดตามส่วนกลาง null = ไม่สังกัดโรงเรียนใด (เช่น ผู้ดูแลส่วนกลาง) */
  school_id: string | null;
  school_code: string | null;
  school_name: string | null;
  roles: string[];
  last_login_at: string;
  created_at: string;
};
