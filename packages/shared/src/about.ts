import { z } from "zod";

/**
 * รายละเอียดของระบบงานนี้ที่แสดงในหน้า "เกี่ยวกับ" (/dashboard/about)
 * เก็บเป็นแถวเดียวของทั้งแอป (ตาราง public.app_about) ผู้มีสิทธิ์ app_settings: update แก้จากหน้าเว็บได้
 * ยังไม่เคยบันทึก = เว็บแสดงค่าเริ่มต้นจาก apps/web/src/lib/about.ts
 * ทุกคนที่เข้าสู่ระบบอ่านได้: ห้ามใส่ข้อมูลลับ
 */
const line = (max: number) => z.string().trim().min(1).max(max);
const optional_line = (max: number) => z.string().trim().max(max).default("");

/** ลิงก์ต้องเป็น http(s) เท่านั้น (กัน javascript: และ scheme อื่นที่รันโค้ดได้เมื่อกด) */
const web_url = z
  .string()
  .trim()
  .max(500)
  .refine((value) => /^https?:\/\/[^\s]+$/i.test(value), { message: "ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https://" });

export const about_contact_schema = z.object({
  /** หน้าที่ เช่น "ผู้ดูแลระบบ" */
  role: line(100),
  name: line(150),
  email: z.union([z.literal(""), z.email().max(200)]).default(""),
  phone: optional_line(50),
  /** LINE ID หรือชื่อกลุ่ม LINE */
  line: optional_line(100),
});

export const about_link_schema = z.object({ title: line(150), href: web_url, description: optional_line(300) });

export const about_release_schema = z.object({
  version: line(50),
  /** วันที่ปล่อย รูปแบบ YYYY-MM-DD */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  changes: z.array(line(300)).min(1).max(30),
});

export const about_schema = z.object({
  /** ระบบนี้คืออะไร ทำอะไรได้ (1-3 ประโยค) */
  description: optional_line(1000),
  /** กลุ่มงานหรือหน่วยงานเจ้าของระบบ */
  owner: optional_line(150),
  /** โรงเรียนหรือหน่วยงานที่พัฒนาและดูแล */
  organization: optional_line(200),
  /** สิ่งที่ระบบทำได้ (หัวข้อสั้นๆ) */
  features: z.array(line(200)).max(30).default([]),
  /** ใครใช้ระบบนี้ */
  audience: z.array(line(150)).max(20).default([]),
  contacts: z.array(about_contact_schema).max(20).default([]),
  /** คู่มือ แบบฟอร์ม หรือระบบที่เกี่ยวข้อง */
  links: z.array(about_link_schema).max(30).default([]),
  /** ประวัติการปรับปรุง เรียงจากใหม่ไปเก่า */
  releases: z.array(about_release_schema).max(100).default([]),
});

export type AboutContact = z.infer<typeof about_contact_schema>;
export type AboutLink = z.infer<typeof about_link_schema>;
export type AboutRelease = z.infer<typeof about_release_schema>;
export type AboutInfo = z.infer<typeof about_schema>;

/** คำตอบของ GET/PUT /about: content = null เมื่อยังไม่เคยบันทึก (เว็บใช้ค่าเริ่มต้น) */
export type AboutResponse = {
  content: AboutInfo | null;
  /** เวลาที่แก้ล่าสุด (ISO 8601) และชื่อผู้แก้ */
  updated_at: string | null;
  updated_by_name: string | null;
};
