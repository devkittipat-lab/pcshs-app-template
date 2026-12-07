import { z } from "zod";

/** id ของตารางหลักในแอปนี้เป็น uuid (v7 สร้างในแอป ดู packages/db/src/uuid.ts) */
export const uuid_schema = z.uuid();

/**
 * บทบาทที่ PCSHS Data Center ส่งมาใน claim `roles` ใช้แสดงชื่อไทยและเป็นรายการบทบาทในหน้า "สิทธิ์การเข้าถึงเมนู"
 *   student = นักเรียน · personnel = บุคลากร (มาคู่กับ teacher หรือ staff) · super_admin = ผู้พัฒนา Data Center ไม่กี่คน
 *   คนที่ยังไม่อยู่ในทะเบียนนักเรียนหรือบุคลากรของ Data Center ได้รายการว่าง แต่ยังเข้าสู่ระบบได้ (ใช้บัญชีโรงเรียน)
 * บทบาทของผู้ใช้จริงเป็น string ตามที่ส่วนกลางส่งมา (เพิ่มบทบาทใหม่ได้โดยแอปนี้ไม่ต้องแก้โค้ด บทบาทที่ไม่รู้จักแสดงเป็นชื่อดิบ)
 * Data Center ไม่กรองว่าบทบาทไหนเข้าแอปนี้ได้ ทุกบัญชีโรงเรียนเข้าสู่ระบบได้ แอปนี้ต้องตรวจสิทธิ์เองทุกเส้นทาง
 * (บทบาทของ PCSHS-Core เดิม parent, alumni, school_admin ไม่มีแล้ว)
 */
export const KNOWN_ROLES = ["personnel", "teacher", "staff", "student", "super_admin"] as const;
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
