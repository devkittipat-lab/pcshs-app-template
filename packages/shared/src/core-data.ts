import { z } from "zod";
import { pagination_query_schema, type Page } from "./pagination";

/**
 * API ข้อมูลของ PCSHS Data Center (ฝั่ง Data Center เรียกว่า "API สำหรับระบบย่อย" อยู่ใต้ /ext/v1)
 * ชนิดในไฟล์นี้คัดลอกมาจาก packages/shared/src/sso-clients.ts ของ PCSHS Data Center (สองโปรเจกต์ไม่ได้ใช้แพ็กเกจร่วมกัน)
 * ถ้าฝั่ง Data Center เปลี่ยนรูปข้อมูล ให้แก้ที่นี่ให้ตรงกัน แล้ว typecheck ทั้งโปรเจกต์
 *
 * ผู้เรียก: เซิร์ฟเวอร์ของแอปนี้เท่านั้น (apps/api/src/lib/core-data.ts) ห้ามเรียกจากเบราว์เซอร์ (Data Center ไม่เปิด CORS)
 * ยืนยันตัวด้วย HTTP Basic: ชื่อผู้ใช้ = CORE_OIDC_CLIENT_ID · รหัสผ่าน = CORE_OIDC_CLIENT_SECRET (ค่าเดียวกับที่ใช้เข้าสู่ระบบ)
 * ที่อยู่ = CORE_API_URL ใน .env (ค่า DATA_API_URL จากไฟล์คู่มือ ลงท้ายด้วย /ext/v1)
 *
 *   GET /me              → ExtClientInfo (ตรวจการเชื่อมต่อ ไม่ต้องได้รับชุดข้อมูลใด)
 *   GET /schools         → ExtSchoolList        ต้องได้รับชุดข้อมูล schools
 *   GET /students        → Page<ExtStudent>     ต้องได้รับ students  query ext_student_query_schema (เรียงตาม school_id, grade, room, class_number, id)
 *   GET /students/:id    → ExtStudent           ไม่พบหรืออยู่นอกโรงเรียนที่ได้รับ = 404
 *   GET /personnel       → Page<ExtPersonnel>   ต้องได้รับ personnel query ext_personnel_query_schema (เรียงตาม school_id, name, id)
 *   GET /personnel/:id   → ExtPersonnel         ไม่พบ = 404
 *
 * ข้อผิดพลาดจาก Data Center
 *   401 invalid_client       ไม่มี header, client_id หรือ secret ผิด, ยังไม่เคยสร้าง secret หรือ Profile ถูกปิด (ข้อความเดียวกันทุกกรณี)
 *   403 dataset_not_granted  ระบบนี้ไม่ได้รับชุดข้อมูลนั้น
 *   403 forbidden            ขอข้อมูลของโรงเรียนอื่นนอกจากที่ได้รับ
 *   429                      เกิน EXT_RATE_LIMIT_PER_MINUTE ครั้งต่อนาที หรือยืนยันตัวผิดเกิน EXT_AUTH_FAIL_MAX ครั้งใน EXT_AUTH_FAIL_WINDOW_MINUTES นาทีจาก IP เดียว
 *
 * ห้ามคัดลอกข้อมูลบุคคลที่ได้ไปเก็บเป็นทะเบียนของแอปนี้ (CONVENTIONS 6.6.5) เก็บเฉพาะ `sub` หรือ `id` แล้วเรียกดูเมื่อต้องใช้
 * Dev ของ Data Center เห็นบันทึกว่าระบบนี้ดึงข้อมูลชุดไหน เมื่อไร และกี่รายการ
 */

/** จำนวนคำขอสูงสุดต่อนาทีของหนึ่งระบบที่ API ข้อมูล */
export const EXT_RATE_LIMIT_PER_MINUTE = 300;
/** ยืนยันตัวผิดได้กี่ครั้งต่อ IP ในช่วง EXT_AUTH_FAIL_WINDOW_MINUTES ก่อนโดน 429 */
export const EXT_AUTH_FAIL_MAX = 20;
export const EXT_AUTH_FAIL_WINDOW_MINUTES = 15;
/** page_size สูงสุดของรายการ (ค่าเริ่มต้น 100) */
export const EXT_PAGE_SIZE_MAX = 500;
export const EXT_PAGE_SIZE_DEFAULT = 100;
/** path ท้ายของ CORE_API_URL */
export const EXT_BASE_PATH = "/ext/v1";

/* ---------------------------------------------------------------- ชุดข้อมูลและระดับ */

/** ระดับการเข้าถึงชุดข้อมูล รุ่นแรกของ Data Center ให้ได้แค่ read */
export const DATA_LEVELS = ["read", "write", "full"] as const;
export type DataLevel = (typeof DATA_LEVELS)[number];
export const DATA_LEVEL_LABELS: Record<DataLevel, string> = {
  read: "อ่านอย่างเดียว",
  write: "อ่าน เพิ่ม และแก้ไข",
  full: "อ่าน เพิ่ม แก้ไข และลบ",
};

/** ชุดข้อมูลที่ระบบย่อยขอได้ Dev ของ Data Center เลือกให้ใน Profile ของระบบนี้ */
export const EXT_DATASET_CODES = ["schools", "students", "personnel"] as const;
export type ExtDatasetCode = (typeof EXT_DATASET_CODES)[number];
export const EXT_DATASET_LABELS: Record<ExtDatasetCode, string> = {
  schools: "โรงเรียนในกลุ่ม",
  students: "ทะเบียนนักเรียน",
  personnel: "ทะเบียนบุคลากร",
};

export type SsoGrant = { dataset: ExtDatasetCode; level: DataLevel };

/* ---------------------------------------------------------------- สถานะและสายงาน (ค่าเดียวกับ Data Center) */

export const EXT_STUDENT_STATUSES = ["studying", "graduated", "on_leave", "resigned", "dismissed", "deceased", "tracking"] as const;
export type ExtStudentStatus = (typeof EXT_STUDENT_STATUSES)[number];
export const EXT_STUDENT_STATUS_LABELS: Record<ExtStudentStatus, string> = {
  studying: "กำลังเรียน",
  graduated: "จบการศึกษา",
  on_leave: "พักการเรียน",
  resigned: "ลาออก",
  dismissed: "พ้นสภาพ",
  deceased: "เสียชีวิต",
  tracking: "อยู่ระหว่างติดตาม",
};

export const EXT_PERSONNEL_STATUSES = ["active", "study_leave", "transferred", "retired", "resigned"] as const;
export type ExtPersonnelStatus = (typeof EXT_PERSONNEL_STATUSES)[number];
export const EXT_PERSONNEL_STATUS_LABELS: Record<ExtPersonnelStatus, string> = {
  active: "ปฏิบัติงาน",
  study_leave: "ลาศึกษาต่อ",
  transferred: "ย้ายออก",
  retired: "เกษียณอายุราชการ",
  resigned: "ลาออก",
};

/** teacher = ครู (สายการสอน) · staff = เจ้าหน้าที่ (สายสนับสนุน) */
export const EXT_PERSONNEL_LINES = ["teacher", "staff"] as const;
export type ExtPersonnelLine = (typeof EXT_PERSONNEL_LINES)[number];
export const EXT_PERSONNEL_LINE_LABELS: Record<ExtPersonnelLine, string> = { teacher: "ครู", staff: "เจ้าหน้าที่" };

/* ---------------------------------------------------------------- คำตอบ */

/** GET /me: ระบบนี้คือใครใน Data Center โรงเรียนของข้อมูล และชุดข้อมูลที่ได้รับ */
export type ExtClientInfo = {
  client_id: string;
  /** ชื่อ Profile ของระบบนี้ใน Data Center */
  name: string;
  /** โรงเรียนของข้อมูล null = ทุกโรงเรียนในกลุ่ม */
  school_id: string | null;
  grants: SsoGrant[];
};

export type ExtSchool = { code: string; name: string; province: string; domain: string; website: string };
export type ExtSchoolList = { items: ExtSchool[] };

export type ExtStudent = {
  /** users.id ของ Data Center (ใช้อ้างคนที่ยังไม่เคยเข้าสู่ระบบแอปนี้) */
  id: string;
  /** ตรงกับ `sub` ที่แอปนี้ได้ตอนผู้ใช้เข้าสู่ระบบ (users.sub) null = ยังไม่เคยเข้าสู่ระบบระบบใดผ่าน Data Center */
  sub: string | null;
  student_code: string | null;
  prefix: string | null;
  first_name: string;
  last_name: string | null;
  name: string;
  email: string | null;
  school_id: string;
  grade: number | null;
  room: string | null;
  class_number: number | null;
  status: ExtStudentStatus;
};

export type ExtPersonnel = {
  id: string;
  sub: string | null;
  prefix: string | null;
  first_name: string;
  last_name: string | null;
  name: string;
  email: string | null;
  school_id: string;
  line: ExtPersonnelLine;
  status: ExtPersonnelStatus;
};

export type ExtStudentPage = Page<ExtStudent>;
export type ExtPersonnelPage = Page<ExtPersonnel>;

/* ---------------------------------------------------------------- ตัวกรองของรายการ (query string) */

const ext_page_schema = pagination_query_schema.extend({
  page_size: z.coerce.number().int().min(1).max(EXT_PAGE_SIZE_MAX).default(EXT_PAGE_SIZE_DEFAULT),
});

export const ext_student_query_schema = ext_page_schema.extend({
  /** ใช้ได้เฉพาะระบบที่ได้ข้อมูลทุกโรงเรียน หรือค่าเดียวกับโรงเรียนที่ได้รับ (โรงเรียนอื่น = 403 forbidden) */
  school_id: z.string().trim().min(1).max(20).optional(),
  grade: z.coerce.number().int().min(1).max(6).optional(),
  room: z.string().trim().min(1).max(20).optional(),
  /** ไม่ส่ง = กำลังเรียน · all = ทุกสถานะ */
  status: z.enum([...EXT_STUDENT_STATUSES, "all"]).default("studying"),
});
export type ExtStudentQueryInput = z.input<typeof ext_student_query_schema>;
export type ExtStudentQuery = z.output<typeof ext_student_query_schema>;

export const ext_personnel_query_schema = ext_page_schema.extend({
  school_id: z.string().trim().min(1).max(20).optional(),
  line: z.enum(EXT_PERSONNEL_LINES).optional(),
  /** ไม่ส่ง = ยังปฏิบัติงานอยู่ (active และ study_leave) · all = ทุกสถานะ */
  status: z.enum([...EXT_PERSONNEL_STATUSES, "current", "all"]).default("current"),
});
export type ExtPersonnelQueryInput = z.input<typeof ext_personnel_query_schema>;
export type ExtPersonnelQuery = z.output<typeof ext_personnel_query_schema>;
