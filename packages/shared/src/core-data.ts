import { z } from "zod";
import { pagination_query_schema, type Page } from "./pagination";

/**
 * API ข้อมูลของ PCSHS Data Center (ฝั่ง Data Center เรียกว่า "API สำหรับระบบย่อย" อยู่ใต้ /ext/v1)
 * ชนิดในไฟล์นี้คัดลอกมาจาก packages/shared/src/sso-clients.ts ของ PCSHS Data Center (สองโปรเจกต์ไม่ได้ใช้แพ็กเกจร่วมกัน)
 * ถ้าฝั่ง Data Center เปลี่ยนรูปข้อมูล ให้แก้ที่นี่ให้ตรงกัน (และ schema ใน apps/api/src/lib/core-data.ts) แล้ว typecheck ทั้งโปรเจกต์
 *
 * ผู้เรียก: เซิร์ฟเวอร์ของแอปนี้เท่านั้น (apps/api/src/lib/core-data.ts) ห้ามเรียกจากเบราว์เซอร์ (Data Center ไม่เปิด CORS)
 * ยืนยันตัวด้วย HTTP Basic: ชื่อผู้ใช้ = CORE_OIDC_CLIENT_ID · รหัสผ่าน = CORE_OIDC_CLIENT_SECRET (ค่าเดียวกับที่ใช้เข้าสู่ระบบ)
 * ที่อยู่ = CORE_API_URL ใน .env (ค่า DATA_API_URL จากไฟล์คู่มือ ลงท้ายด้วย /ext/v1)
 *
 *   GET /me              → ExtClientInfo (ตรวจการเชื่อมต่อ ไม่ต้องได้รับชุดข้อมูลใด) บอกชุดข้อมูลและกลุ่มช่องที่ได้รับ
 *   GET /schools         → ExtSchoolList        ต้องได้รับชุดข้อมูล schools (ได้ทุกช่อง)
 *   GET /students        → Page<ExtStudent>     ต้องได้รับ students  query ext_student_query_schema (เรียงตาม school_id, grade, room, class_number, id)
 *   GET /students/:id    → ExtStudent           ไม่พบหรืออยู่นอกโรงเรียนที่ได้รับ = 404
 *   GET /personnel       → Page<ExtPersonnel>   ต้องได้รับ personnel query ext_personnel_query_schema (เรียงตาม school_id, name, id)
 *   GET /personnel/:id   → ExtPersonnel         ไม่พบ = 404
 *
 * ช่องของนักเรียนและบุคลากร (Dev ของ Data Center เลือกให้ทีละกลุ่มช่อง EXT_FIELDS ต่อระบบ):
 *   คำตอบมีแค่ id, sub, school_id (EXT_ALWAYS_FIELDS) กับ key ของกลุ่มช่องที่ได้รับ
 *   กลุ่มที่ได้รับแต่ทะเบียนไม่มีข้อมูล = key อยู่ ค่าเป็น null · กลุ่มที่ไม่ได้รับ = ไม่มี key นั้นเลย
 *   โค้ดต้องรับมือกับ key ที่ไม่มีเสมอ (ชนิดในไฟล์นี้เป็น optional) ห้ามเดาว่ามีช่องใด ต้องการเพิ่มให้ขอ Dev ของ Data Center
 *   ช่องที่เป็นค่าชุด (status, line, position, gender, level ของวุฒิ) อาจมีค่าใหม่ที่แอปนี้ยังไม่รู้จัก (OpenValue) แสดงด้วย extValueLabel
 *   ช่องวันที่เป็นข้อความตามที่ Data Center ส่งมา (ปกติ YYYY-MM-DD) แอปนี้ไม่ตรวจรูปแบบ
 *
 * ข้อผิดพลาดจาก Data Center
 *   401 invalid_client       ไม่มี header, client_id หรือ secret ผิด, ยังไม่เคยสร้าง secret หรือ Profile ถูกปิด (ข้อความเดียวกันทุกกรณี)
 *   403 dataset_not_granted  ระบบนี้ไม่ได้รับชุดข้อมูลนั้น
 *   403 field_not_granted    กรองด้วยช่องที่ระบบนี้ไม่ได้รับ (EXT_FILTER_FIELDS) เช่น ส่ง grade โดยไม่ได้รับกลุ่มช่อง class
 *   403 forbidden            ขอข้อมูลของโรงเรียนอื่นนอกจากที่ได้รับ
 *   429                      เกิน EXT_RATE_LIMIT_PER_MINUTE ครั้งต่อนาที หรือยืนยันตัวผิดเกิน EXT_AUTH_FAIL_MAX ครั้งใน EXT_AUTH_FAIL_WINDOW_MINUTES นาทีจาก IP เดียว
 *
 * ห้ามคัดลอกข้อมูลบุคคลที่ได้ไปเก็บเป็นทะเบียนของแอปนี้ (CONVENTIONS 6.6.5) เก็บเฉพาะ `sub` หรือ `id` แล้วเรียกดูเมื่อต้องใช้
 * ช่องระดับ sensitive (เลขบัตร วันเกิด ศาสนา สุขภาพ ครอบครัว) เป็นข้อมูลอ่อนไหวตาม พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล ห้ามเก็บ ห้าม log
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

/* ---------------------------------------------------------------- ช่องข้อมูลที่เลือกได้ */

/**
 * ความอ่อนไหวของกลุ่มช่อง
 *   general   = ข้อมูลทั่วไปในโรงเรียน
 *   contact   = ช่องทางติดต่อส่วนตัว
 *   sensitive = ข้อมูลอ่อนไหวตาม พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล (เลขบัตร วันเกิด ศาสนา สุขภาพ ครอบครัว รายได้) แอปนี้ห้ามเก็บและห้าม log
 */
export const EXT_FIELD_TIERS = ["general", "contact", "sensitive"] as const;
export type ExtFieldTier = (typeof EXT_FIELD_TIERS)[number];
export const EXT_FIELD_TIER_LABELS: Record<ExtFieldTier, string> = {
  general: "ข้อมูลทั่วไป",
  contact: "ข้อมูลติดต่อส่วนตัว",
  sensitive: "ข้อมูลอ่อนไหว",
};
export const EXT_FIELD_TIER_DETAILS: Record<ExtFieldTier, string> = {
  general: "ข้อมูลที่ใช้กันทั่วไปในโรงเรียน",
  contact: "ช่องทางติดต่อส่วนตัวของบุคคล ใช้เฉพาะเมื่อต้องติดต่อคนจริง",
  sensitive: "ข้อมูลอ่อนไหวตามกฎหมายคุ้มครองข้อมูลส่วนบุคคล แอปนี้ห้ามเก็บลงฐานข้อมูลและห้าม log ใช้แสดงเท่าที่จำเป็นเท่านั้น",
};

export type ExtFieldGroup = {
  name: string;
  tier: ExtFieldTier;
  /** ชื่อช่อง (key) ในคำตอบของ API ที่กลุ่มนี้ให้ */
  keys: readonly string[];
};

/** ช่องที่ได้เสมอเมื่อได้รับชุดข้อมูลนักเรียนหรือบุคลากร (ใช้จับคู่คนและแยกโรงเรียน) */
export const EXT_ALWAYS_FIELDS = ["id", "sub", "school_id"] as const;

/** กลุ่มช่องที่ Dev ของ Data Center เลือกให้ได้ต่อชุดข้อมูล (ชุด schools ไม่มีกลุ่มช่อง ได้ทุกช่อง) */
export const EXT_FIELDS = {
  students: {
    name: { name: "ชื่อ-สกุล", tier: "general", keys: ["prefix", "first_name", "last_name", "name"] },
    name_en: { name: "ชื่อ-สกุลภาษาอังกฤษ", tier: "general", keys: ["first_name_en", "last_name_en"] },
    nickname: { name: "ชื่อเล่น", tier: "general", keys: ["nickname"] },
    gender: { name: "เพศ", tier: "general", keys: ["gender"] },
    email: { name: "อีเมลโรงเรียน", tier: "general", keys: ["email"] },
    student_code: { name: "รหัสนักเรียน", tier: "general", keys: ["student_code"] },
    class: { name: "ชั้น ห้อง เลขที่", tier: "general", keys: ["grade", "room", "class_number"] },
    enrollment: { name: "ระดับและปีที่เข้าเรียน", tier: "general", keys: ["education_level", "enrollment_year"] },
    status: { name: "สถานะนักเรียน", tier: "general", keys: ["status"] },
    dormitory: { name: "หอพัก", tier: "general", keys: ["dormitory"] },
    previous_school: { name: "โรงเรียนเดิม", tier: "general", keys: ["previous_school", "previous_school_province"] },
    phone: { name: "เบอร์โทรศัพท์", tier: "contact", keys: ["phone"] },
    personal_email: { name: "อีเมลส่วนตัว", tier: "contact", keys: ["personal_email"] },
    address: { name: "ที่อยู่", tier: "contact", keys: ["address"] },
    emergency_contact: { name: "ผู้ติดต่อฉุกเฉิน", tier: "contact", keys: ["emergency_contact_name", "emergency_contact_phone"] },
    national_id: { name: "เลขประจำตัวประชาชน", tier: "sensitive", keys: ["national_id"] },
    birth_date: { name: "วันเกิด", tier: "sensitive", keys: ["birth_date"] },
    religion: { name: "ศาสนา", tier: "sensitive", keys: ["religion"] },
    health: { name: "สุขภาพ (กรุ๊ปเลือด แพ้ยา/อาหาร โรคประจำตัว)", tier: "sensitive", keys: ["blood_group", "allergies", "chronic_disease"] },
    family: { name: "ครอบครัวและผู้ปกครอง (รวมเลขบัตร อาชีพ รายได้)", tier: "sensitive", keys: ["family"] },
  },
  personnel: {
    name: { name: "ชื่อ-สกุล", tier: "general", keys: ["prefix", "first_name", "last_name", "name"] },
    name_en: { name: "ชื่อ-สกุลภาษาอังกฤษ", tier: "general", keys: ["first_name_en", "last_name_en"] },
    nickname: { name: "ชื่อเล่น", tier: "general", keys: ["nickname"] },
    gender: { name: "เพศ", tier: "general", keys: ["gender"] },
    email: { name: "อีเมลโรงเรียน", tier: "general", keys: ["email"] },
    line: { name: "สายงาน (ครู / เจ้าหน้าที่)", tier: "general", keys: ["line"] },
    status: { name: "สถานะบุคลากร", tier: "general", keys: ["status"] },
    position: { name: "ตำแหน่ง", tier: "general", keys: ["position", "work_position", "position_number"] },
    academic_standing: { name: "วิทยฐานะ", tier: "general", keys: ["academic_standing"] },
    subject_group: { name: "กลุ่มสาระ", tier: "general", keys: ["subject_group"] },
    service_dates: { name: "วันบรรจุและวันเริ่มงานที่โรงเรียน", tier: "general", keys: ["civil_service_date", "school_start_date"] },
    degrees: { name: "วุฒิการศึกษา", tier: "general", keys: ["degrees"] },
    phone: { name: "เบอร์โทรศัพท์", tier: "contact", keys: ["phone"] },
    personal_email: { name: "อีเมลส่วนตัว", tier: "contact", keys: ["personal_email"] },
    address: { name: "ที่อยู่", tier: "contact", keys: ["address"] },
    national_id: { name: "เลขประจำตัวประชาชน", tier: "sensitive", keys: ["national_id"] },
    birth_date: { name: "วันเกิด", tier: "sensitive", keys: ["birth_date"] },
    religion: { name: "ศาสนา", tier: "sensitive", keys: ["religion"] },
    health: { name: "สุขภาพ (กรุ๊ปเลือด แพ้ยา/อาหาร โรคประจำตัว)", tier: "sensitive", keys: ["blood_group", "allergies", "chronic_disease"] },
  },
  schools: {},
} as const satisfies Record<ExtDatasetCode, Record<string, ExtFieldGroup>>;

export type ExtStudentFieldCode = keyof (typeof EXT_FIELDS)["students"];
export type ExtPersonnelFieldCode = keyof (typeof EXT_FIELDS)["personnel"];
export type ExtFieldCode = ExtStudentFieldCode | ExtPersonnelFieldCode;

/** กลุ่มช่องของชุดข้อมูลตามรหัส ไม่รู้จัก (เช่น Data Center เพิ่มกลุ่มใหม่ที่แอปนี้ยังไม่มี) = null */
export function extFieldGroup(dataset: ExtDatasetCode, code: string): ExtFieldGroup | null {
  const groups = EXT_FIELDS[dataset] as Record<string, ExtFieldGroup>;
  return Object.hasOwn(groups, code) ? (groups[code] ?? null) : null;
}

/** ชุดข้อมูลนี้มีกลุ่มช่องให้เลือกไหม (schools ไม่มี ได้ทุกช่อง) */
export function datasetHasFields(dataset: ExtDatasetCode): boolean {
  return Object.keys(EXT_FIELDS[dataset]).length > 0;
}

/**
 * ตัวกรองของรายการที่ต้องได้รับกลุ่มช่องก่อนจึงใช้ได้ ส่งโดยไม่ได้รับ = 403 field_not_granted
 * ค่าเริ่มต้นของ status (กำลังเรียน / ปฏิบัติงานอยู่) ใช้ได้เสมอ เพราะไม่ได้มาจากผู้เรียก
 */
export const EXT_FILTER_FIELDS = {
  students: { grade: "class", room: "class", status: "status" },
  personnel: { line: "line", status: "status" },
} as const satisfies { students: Record<string, ExtStudentFieldCode>; personnel: Record<string, ExtPersonnelFieldCode> };

/** กลุ่มช่องที่ Profile ซึ่งสร้างก่อน Data Center มีการเลือกช่องได้รับ (ระบบที่ต่ออยู่เดิมได้ช่องเท่าเดิม) */
export const EXT_DEFAULT_FIELDS = {
  students: ["name", "email", "student_code", "class", "status"],
  personnel: ["name", "email", "line", "status"],
  schools: [],
} as const satisfies { students: readonly ExtStudentFieldCode[]; personnel: readonly ExtPersonnelFieldCode[]; schools: readonly never[] };

/**
 * ชุดข้อมูลที่ระบบนี้ได้รับ fields = รหัสกลุ่มช่องที่ได้รับ (ชุด schools = [] และได้ทุกช่อง)
 * id, sub, school_id ได้เสมอ (EXT_ALWAYS_FIELDS) ไม่ต้องอยู่ใน fields
 */
export type SsoGrant = { dataset: ExtDatasetCode; level: DataLevel; fields: ExtFieldCode[] };

/** key ในคำตอบที่ grant นี้ได้ (รวม EXT_ALWAYS_FIELDS) ชุดที่ไม่มีกลุ่มช่อง = null (ทุกช่อง) ใช้ตรวจก่อนอ่านช่องใด */
export function grantedKeys(grant: SsoGrant): Set<string> | null {
  if (!datasetHasFields(grant.dataset)) return null;
  const keys = new Set<string>(EXT_ALWAYS_FIELDS);
  for (const code of grant.fields) for (const key of extFieldGroup(grant.dataset, code)?.keys ?? []) keys.add(key);
  return keys;
}

/** ระดับความอ่อนไหวสูงสุดในกลุ่มช่องที่ได้รับ ไม่มีกลุ่มช่อง = null */
export function highestTier(grant: SsoGrant): ExtFieldTier | null {
  let highest: ExtFieldTier | null = null;
  for (const code of grant.fields) {
    const tier = extFieldGroup(grant.dataset, code)?.tier;
    if (tier && (highest === null || EXT_FIELD_TIERS.indexOf(tier) > EXT_FIELD_TIERS.indexOf(highest))) highest = tier;
  }
  return highest;
}

/* ---------------------------------------------------------------- ค่าชุดคงที่ (ค่าเดียวกับ Data Center) */

/**
 * ค่าที่รู้จักตอนเขียนโค้ด หรือข้อความอื่นที่ Data Center เพิ่มภายหลัง (เช่น ตำแหน่งหรือสถานะใหม่) แอปต้องไม่ล้มเพราะค่าใหม่
 * TypeScript ยังเติมค่าที่รู้จักให้ แต่ต้องรับมือกับค่าอื่นเสมอ (แสดงด้วย extValueLabel)
 */
export type OpenValue<T extends string> = T | (string & {});

/** ชื่อไทยของค่าชุด ค่าที่ยังไม่รู้จักแสดงเป็นค่าดิบ ไม่มีค่า = null */
export function extValueLabel(labels: Readonly<Record<string, string>>, value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  return Object.hasOwn(labels, value) ? (labels[value] ?? value) : value;
}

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

export const EXT_GENDERS = ["ชาย", "หญิง"] as const;
export type ExtGender = (typeof EXT_GENDERS)[number];

export const EXT_DEGREE_LEVELS = ["ปริญญาตรี", "ปริญญาโท", "ปริญญาเอก"] as const;
export type ExtDegreeLevel = (typeof EXT_DEGREE_LEVELS)[number];

/** ตำแหน่งหลักที่มีผลของบุคลากร (ช่อง position) รหัสและชื่อตาม POSITIONS ของ Data Center */
export const EXT_POSITION_LABELS = {
  director: "ผู้อำนวยการ",
  deputy_director: "รองผู้อำนวยการ",
  civil_teacher: "ข้าราชการครู",
  assistant_teacher: "ครูผู้ช่วย",
  gov_teacher: "พนักงานราชการ (ครู)",
  contract_teacher: "ครูจ้างสอน",
  gov_staff: "พนักงานราชการ (สายสนับสนุน)",
  office_staff: "เจ้าหน้าที่สำนักงาน",
  temporary_employee: "ลูกจ้างชั่วคราว",
  assistant_director: "ผู้ช่วยผู้อำนวยการ",
  department_head: "หัวหน้ากลุ่มสาระ",
  grade_head: "หัวหน้าระดับชั้น",
  advisor: "ครูที่ปรึกษา",
  dorm_teacher: "ครูหอพัก",
} as const;
export type ExtPositionCode = keyof typeof EXT_POSITION_LABELS;
export const EXT_POSITION_CODES = Object.keys(EXT_POSITION_LABELS) as ExtPositionCode[];

/* ---------------------------------------------------------------- คำตอบ */

/** GET /me: ระบบนี้คือใครใน Data Center โรงเรียนของข้อมูล และชุดข้อมูลกับกลุ่มช่องที่ได้รับ */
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

/** วุฒิการศึกษาหนึ่งรายการ (ช่อง degrees ของบุคลากร) */
export type PersonDegree = {
  level: OpenValue<ExtDegreeLevel>;
  /** ชื่อปริญญา เช่น วิทยาศาสตรบัณฑิต */
  degree_name: string | null;
  major: string | null;
  faculty: string | null;
  institution: string | null;
};

/** บิดา มารดา หรือผู้ปกครองหนึ่งคน (ข้อมูลอ่อนไหว มีเลขบัตรและรายได้) */
export type PersonFamilyMember = {
  prefix: string | null;
  first_name: string | null;
  last_name: string | null;
  national_id: string | null;
  /** YYYY-MM-DD (ค.ศ.) */
  birth_date: string | null;
  occupation: string | null;
  phone: string | null;
  /** รายได้ต่อปี (บาท) */
  annual_income: number | null;
  workplace: string | null;
};

/** ผู้อุปการะ = ผู้ส่งเสียค่าใช้จ่าย */
export type PersonSponsor = { occupation: string | null; annual_income: number | null; workplace: string | null };

/** ครอบครัวและผู้ปกครองของนักเรียน (ช่อง family ระดับ sensitive) */
export type PersonFamily = {
  father: PersonFamilyMember | null;
  mother: PersonFamilyMember | null;
  /** relationship = ความเกี่ยวข้องกับนักเรียน */
  guardian: (PersonFamilyMember & { relationship: string | null }) | null;
  sponsor: PersonSponsor | null;
  parents_marital_status: string | null;
};

/**
 * นักเรียนหนึ่งคน: id, sub, school_id มีเสมอ ช่องอื่นมีเฉพาะกลุ่มช่องที่ระบบนี้ได้รับ (ไม่ได้รับ = ไม่มี key)
 * key ที่มี ค่าเป็น null ได้เมื่อทะเบียนไม่มีข้อมูล (ยกเว้น first_name, name, status ที่มีค่าเสมอเมื่อได้รับ)
 */
export type ExtStudent = {
  /** users.id ของ Data Center (ใช้อ้างคนที่ยังไม่เคยเข้าสู่ระบบแอปนี้) */
  id: string;
  /** ตรงกับ `sub` ที่แอปนี้ได้ตอนผู้ใช้เข้าสู่ระบบ (users.sub) null = ยังไม่เคยเข้าสู่ระบบระบบใดผ่าน Data Center */
  sub: string | null;
  school_id: string;
  // name
  prefix?: string | null;
  first_name?: string;
  last_name?: string | null;
  name?: string;
  // name_en
  first_name_en?: string | null;
  last_name_en?: string | null;
  nickname?: string | null;
  gender?: OpenValue<ExtGender> | null;
  email?: string | null;
  student_code?: string | null;
  // class
  grade?: number | null;
  room?: string | null;
  class_number?: number | null;
  // enrollment
  education_level?: string | null;
  enrollment_year?: number | null;
  status?: OpenValue<ExtStudentStatus>;
  dormitory?: string | null;
  // previous_school
  previous_school?: string | null;
  previous_school_province?: string | null;
  // contact
  phone?: string | null;
  personal_email?: string | null;
  address?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  // sensitive
  national_id?: string | null;
  /** YYYY-MM-DD (ค.ศ.) */
  birth_date?: string | null;
  religion?: string | null;
  blood_group?: string | null;
  allergies?: string | null;
  chronic_disease?: string | null;
  family?: PersonFamily | null;
};

/** บุคลากรหนึ่งคน กติกาเดียวกับ ExtStudent */
export type ExtPersonnel = {
  id: string;
  sub: string | null;
  school_id: string;
  // name
  prefix?: string | null;
  first_name?: string;
  last_name?: string | null;
  name?: string;
  // name_en
  first_name_en?: string | null;
  last_name_en?: string | null;
  nickname?: string | null;
  gender?: OpenValue<ExtGender> | null;
  email?: string | null;
  line?: OpenValue<ExtPersonnelLine>;
  status?: OpenValue<ExtPersonnelStatus>;
  // position: ตำแหน่งหลักที่มีผล (รหัส) ตำแหน่งตามทะเบียน (ข้อความ) และเลขที่ตำแหน่ง
  position?: OpenValue<ExtPositionCode> | null;
  work_position?: string | null;
  position_number?: string | null;
  academic_standing?: string | null;
  subject_group?: string | null;
  // service_dates (YYYY-MM-DD)
  civil_service_date?: string | null;
  school_start_date?: string | null;
  degrees?: PersonDegree[];
  // contact
  phone?: string | null;
  personal_email?: string | null;
  address?: string | null;
  // sensitive
  national_id?: string | null;
  birth_date?: string | null;
  religion?: string | null;
  blood_group?: string | null;
  allergies?: string | null;
  chronic_disease?: string | null;
};

export type ExtStudentPage = Page<ExtStudent>;
export type ExtPersonnelPage = Page<ExtPersonnel>;

/* ---------------------------------------------------------------- ตัวกรองของรายการ (query string) */

const ext_page_schema = pagination_query_schema.extend({
  page_size: z.coerce.number().int().min(1).max(EXT_PAGE_SIZE_MAX).default(EXT_PAGE_SIZE_DEFAULT),
});

/** grade / room ต้องได้รับกลุ่มช่อง class · status ที่ส่งเองต้องได้รับกลุ่มช่อง status (ไม่ได้รับ = 403 field_not_granted) */
export const ext_student_query_schema = ext_page_schema.extend({
  /** ใช้ได้เฉพาะระบบที่ได้ข้อมูลทุกโรงเรียน หรือค่าเดียวกับโรงเรียนที่ได้รับ (โรงเรียนอื่น = 403 forbidden) */
  school_id: z.string().trim().min(1).max(20).optional(),
  grade: z.coerce.number().int().min(1).max(6).optional(),
  room: z.string().trim().min(1).max(20).optional(),
  /** ไม่ส่ง = กำลังเรียน · all = ทุกสถานะ */
  status: z.enum([...EXT_STUDENT_STATUSES, "all"]).optional(),
});
export type ExtStudentQueryInput = z.input<typeof ext_student_query_schema>;
export type ExtStudentQuery = z.output<typeof ext_student_query_schema>;

/** line ต้องได้รับกลุ่มช่อง line · status ที่ส่งเองต้องได้รับกลุ่มช่อง status */
export const ext_personnel_query_schema = ext_page_schema.extend({
  school_id: z.string().trim().min(1).max(20).optional(),
  line: z.enum(EXT_PERSONNEL_LINES).optional(),
  /** ไม่ส่ง = ยังปฏิบัติงานอยู่ (active และ study_leave) · all = ทุกสถานะ */
  status: z.enum([...EXT_PERSONNEL_STATUSES, "current", "all"]).optional(),
});
export type ExtPersonnelQueryInput = z.input<typeof ext_personnel_query_schema>;
export type ExtPersonnelQuery = z.output<typeof ext_personnel_query_schema>;
