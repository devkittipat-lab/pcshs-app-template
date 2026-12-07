import { z } from "zod";
import {
  DATA_LEVELS,
  EXT_DATASET_CODES,
  ext_personnel_query_schema,
  ext_student_query_schema,
  extFieldGroup,
  uuid_schema,
  type ExtClientInfo,
  type ExtFieldCode,
  type ExtPersonnel,
  type ExtPersonnelPage,
  type ExtPersonnelQueryInput,
  type ExtSchool,
  type ExtSchoolList,
  type ExtStudent,
  type ExtStudentPage,
  type ExtStudentQueryInput,
  type PersonDegree,
  type PersonFamily,
  type PersonFamilyMember,
  type SsoGrant,
} from "@pcshs/shared";
import { env } from "../config/env";
import { HttpError } from "./http-error";

/**
 * ตัวเรียก API ข้อมูลของ PCSHS Data Center (ชนิดข้อมูลและรายการ endpoint อยู่ที่ packages/shared/src/core-data.ts)
 *
 * ใช้ได้ในเซิร์ฟเวอร์ (apps/api) เท่านั้น: ยืนยันตัวด้วย client secret ของแอปนี้ ห้าม import เข้าเว็บ และห้ามส่งต่อคำขอจากเบราว์เซอร์มาที่นี่ตรงๆ
 * service ของระบบงานเรียกใช้หลังตรวจสิทธิ์ของผู้ใช้แล้ว (requireAccess / currentSchoolId) และส่งให้เว็บเฉพาะช่องที่หน้านั้นต้องใช้
 *
 *   const page = await core_data.listStudents({ school_id: currentSchoolId(req), page: 1, page_size: 100 });
 *   const student = await core_data.getStudent(row.student_id);   // null = ไม่พบแล้ว หรืออยู่นอกโรงเรียนที่ระบบนี้ได้รับ
 *   const label = student?.name ?? "ไม่ได้รับช่องชื่อ";              // ช่องอื่นนอกจาก id, sub, school_id อาจไม่มี ต้องรับมือเสมอ
 *
 * ช่องที่ได้ขึ้นกับกลุ่มช่องที่ Dev ของ Data Center ให้ระบบนี้ (ดูได้จาก core_data.me() หรือหน้าตั้งค่า Callback)
 * key ที่ไม่ได้รับไม่อยู่ในคำตอบ (ชนิดเป็น optional) key ที่ได้รับแต่ทะเบียนไม่มีข้อมูลเป็น null
 * ตัวกรอง grade / room / line / status ใช้ได้เมื่อได้รับกลุ่มช่องนั้น (EXT_FILTER_FIELDS) ไม่ส่ง status = ค่าเริ่มต้นของ Data Center
 *
 * ห้ามคัดลอกข้อมูลบุคคลที่ได้ (ชื่อ อีเมล ชั้น ห้อง) ลงตารางของแอปนี้ (CONVENTIONS 6.6.5)
 * เก็บเฉพาะ `sub` (คนที่เข้าสู่ระบบแอปนี้แล้ว = users.sub) หรือ `id` ของ Data Center แล้วเรียกดูเมื่อต้องใช้
 * ช่องระดับ sensitive (เลขบัตร วันเกิด ศาสนา สุขภาพ ครอบครัว) ห้ามเก็บลงฐานข้อมูล ห้าม log ห้ามส่งให้เว็บเกินที่หน้านั้นต้องแสดง (PDPA)
 *
 * ข้อผิดพลาดเป็น HttpError ของแอปนี้ (errorHandler แปลงเป็นคำตอบให้เอง)
 *   ไม่ได้ตั้ง CORE_API_URL           → core_api_not_configured (503)
 *   ต่อไม่ได้ หมดเวลา 5xx รูปข้อมูลผิด  → core_api_unavailable (503)
 *   401 invalid_client               → core_api_invalid_client (502 ไม่ใช่ 401 เพื่อไม่ให้เว็บเข้าใจว่าผู้ใช้หลุดจากระบบ)
 *   403 dataset_not_granted          → core_dataset_not_granted (403)
 *   403 field_not_granted            → core_field_not_granted (403) กรองด้วยกลุ่มช่องที่ไม่ได้รับ
 *   403 forbidden                    → core_api_forbidden (403) ขอโรงเรียนอื่นนอกจากที่ได้รับ
 *   429                              → core_api_rate_limited (429)
 *   404 ของรายการเดี่ยว               → คืน null (ผู้เรียกตัดสินเองว่าเป็นข้อผิดพลาดหรือไม่)
 * ตัวกรองที่ผิดรูป (เช่น grade 7) ถูกตรวจก่อนส่งด้วย zod → validation_error (400)
 *
 * ไม่มีแคชและไม่ลองซ้ำเอง Data Center รับได้ EXT_RATE_LIMIT_PER_MINUTE ครั้งต่อนาทีต่อระบบ อย่าเรียกในลูปต่อแถว ให้ดึงเป็นหน้า
 * log บอกแค่เส้นทางแบบไม่มีค่าเฉพาะ (เช่น /students/:id) และสถานะ ไม่มี query string, header หรือ secret
 */

/** รอคำตอบนานสุด (มิลลิวินาที) */
const TIMEOUT_MS = 15_000;
/** อ่านเนื้อหาของคำตอบที่ผิดพลาดแค่ส่วนต้น (ใช้หารหัสข้อผิดพลาดเท่านั้น) */
const MAX_ERROR_BODY = 16 * 1024;

const BASE_URL = env.CORE_API_URL ? env.CORE_API_URL.replace(/\/+$/, "") : null;

/** form-urlencode ตาม RFC 6749 2.3.1 (Data Center ถอดแบบนี้ ค่า client_id และ secret ที่ออกให้จริงไม่มีอักขระที่ต้องแปลง) */
function formEncode(value: string): string {
  return encodeURIComponent(value).replace(/%20/g, "+");
}

/** header ยืนยันตัวแบบ HTTP Basic ใช้ในไฟล์นี้เท่านั้น ห้าม export ห้ามใส่ใน log หรือข้อความ error */
function authorizationHeader(): string {
  const credentials = `${formEncode(env.CORE_OIDC_CLIENT_ID)}:${formEncode(env.CORE_OIDC_CLIENT_SECRET)}`;
  return `Basic ${Buffer.from(credentials, "utf8").toString("base64")}`;
}

/** ข้อความสั้นของข้อผิดพลาดเครือข่ายสำหรับ log (ชื่อชนิดและรหัส) ลบ secret ที่อาจติดมาออกเสมอ */
function describeFailure(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause = (error as Error & { cause?: { code?: unknown } }).cause;
  const parts = [error.name, typeof cause?.code === "string" ? cause.code : undefined, error.message.slice(0, 120)].filter(Boolean);
  return parts.join(" · ").split(env.CORE_OIDC_CLIENT_SECRET).join("[ลบแล้ว]");
}

/** รหัสข้อผิดพลาดในเนื้อหาของคำตอบ (Problem Details ของ Data Center มี `code`) ไม่มี = null */
async function problemCode(response: Response): Promise<string | null> {
  try {
    const raw = (await response.text()).slice(0, MAX_ERROR_BODY);
    const body: unknown = JSON.parse(raw);
    if (typeof body === "object" && body !== null) {
      const { code, error } = body as { code?: unknown; error?: unknown };
      if (typeof code === "string") return code.slice(0, 60);
      if (typeof error === "string") return error.slice(0, 60);
    }
  } catch {
    // เนื้อหาไม่ใช่ JSON: ใช้สถานะ HTTP อย่างเดียว
  }
  return null;
}

type GetOptions = {
  /** เส้นทางสำหรับ log แบบไม่มีค่าเฉพาะ เช่น /students/:id */
  label: string;
  query?: URLSearchParams;
  /** รายการเดี่ยว: 404 ของข้อมูล (ไม่ใช่ของเส้นทาง) คืน null */
  not_found_as_null?: boolean;
};

async function getJson<T>(path: string, schema: z.ZodType<T>, options: GetOptions & { not_found_as_null: true }): Promise<T | null>;
async function getJson<T>(path: string, schema: z.ZodType<T>, options: GetOptions): Promise<T>;
async function getJson<T>(path: string, schema: z.ZodType<T>, options: GetOptions): Promise<T | null> {
  if (!BASE_URL) throw new HttpError("core_api_not_configured");
  const search = options.query && options.query.size > 0 ? `?${options.query}` : "";

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}${search}`, {
      headers: { Authorization: authorizationHeader(), Accept: "application/json" },
      // API ข้อมูลไม่ redirect: ห้ามตามไปที่อื่นพร้อม header ยืนยันตัว
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    const timed_out = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    console.warn(`[core-data] GET ${options.label} ไม่สำเร็จ: ${describeFailure(error)}`);
    throw new HttpError("core_api_unavailable", timed_out ? "PCSHS Data Center ตอบช้าเกินไป" : "ต่อเซิร์ฟเวอร์ของ PCSHS Data Center ไม่ได้");
  }

  if (response.ok) {
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      console.warn(`[core-data] GET ${options.label} ได้คำตอบที่ไม่ใช่ JSON`);
      throw new HttpError("core_api_unavailable", "คำตอบจาก PCSHS Data Center ไม่ใช่รูปแบบที่รู้จัก");
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      // รูปข้อมูลเปลี่ยนที่ Data Center: แก้ packages/shared/src/core-data.ts และ schema ในไฟล์นี้ให้ตรงกัน
      console.warn(`[core-data] GET ${options.label} รูปข้อมูลไม่ตรง: ${parsed.error.issues.slice(0, 3).map((issue) => issue.path.join(".")).join(", ")}`);
      throw new HttpError("core_api_unavailable", "ข้อมูลจาก PCSHS Data Center มีรูปแบบที่ระบบนี้ยังไม่รู้จัก");
    }
    return parsed.data;
  }

  const code = await problemCode(response);
  if (response.status === 404 && options.not_found_as_null && code !== "route_not_found") return null;
  console.warn(`[core-data] GET ${options.label} ได้ HTTP ${response.status}${code ? ` ${code}` : ""}`);
  switch (response.status) {
    case 401:
      throw new HttpError("core_api_invalid_client");
    case 403:
      if (code === "dataset_not_granted") throw new HttpError("core_dataset_not_granted");
      if (code === "field_not_granted") throw new HttpError("core_field_not_granted");
      throw new HttpError("core_api_forbidden");
    case 404:
      throw new HttpError("core_api_unavailable", "ไม่พบที่อยู่นี้ที่ PCSHS Data Center (ตรวจ CORE_API_URL ว่าลงท้ายด้วย /ext/v1)");
    case 429: {
      const retry_after = Number(response.headers.get("retry-after"));
      throw new HttpError("core_api_rate_limited", Number.isFinite(retry_after) && retry_after > 0 ? `รอประมาณ ${Math.ceil(retry_after)} วินาทีแล้วลองใหม่` : undefined);
    }
    default:
      throw new HttpError("core_api_unavailable", `PCSHS Data Center ตอบข้อผิดพลาด (HTTP ${response.status})`);
  }
}

/* ---------------------------------------------------------------- ตรวจรูปคำตอบ (ไม่ไว้ใจรูปจากภายนอก CONVENTIONS 2.5) */

/**
 * ชุดข้อมูลที่ได้รับ: ชุดหรือระดับที่แอปนี้ยังไม่รู้จัก (Data Center เพิ่มภายหลัง) ข้ามทั้งรายการ
 * กลุ่มช่องที่ยังไม่รู้จักข้ามเฉพาะกลุ่มนั้น ไม่มี fields (Data Center รุ่นก่อนเลือกช่อง) = []
 */
const grant_schema = z
  .object({ dataset: z.enum(EXT_DATASET_CODES), level: z.enum(DATA_LEVELS), fields: z.array(z.unknown()).optional() })
  .transform(
    (grant): SsoGrant => ({
      dataset: grant.dataset,
      level: grant.level,
      fields: (grant.fields ?? []).filter(
        (code): code is ExtFieldCode => typeof code === "string" && extFieldGroup(grant.dataset, code) !== null,
      ),
    }),
  );

const client_info_schema: z.ZodType<ExtClientInfo> = z.object({
  client_id: z.string(),
  name: z.string(),
  school_id: z.string().nullable(),
  // ชุดข้อมูลหรือระดับที่แอปนี้ยังไม่รู้จัก (Data Center เพิ่มภายหลัง) ข้ามไป ไม่ทำให้การตรวจการเชื่อมต่อล้ม
  grants: z.array(z.unknown()).transform((items) =>
    items.flatMap((item): SsoGrant[] => {
      const parsed = grant_schema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    }),
  ),
});

const school_schema: z.ZodType<ExtSchool> = z.object({
  code: z.string(),
  name: z.string(),
  province: z.string(),
  domain: z.string(),
  website: z.string(),
});
const school_list_schema: z.ZodType<ExtSchoolList> = z.object({ items: z.array(school_schema) });

/*
 * ช่องของคน: key ที่ไม่มี (ไม่ได้รับกลุ่มช่อง) ผ่านเสมอ key ที่มีต้องตรงชนิดของ JSON (ผิดชนิด เช่น ตัวเลขแทนข้อความ = รูปข้อมูลไม่ตรง ทั้งคำตอบใช้ไม่ได้)
 * ค่าชุด (status, line, position, gender, level ของวุฒิ) และวันที่ รับข้อความใดก็ได้ เพื่อให้ค่าใหม่ของ Data Center ไม่ทำให้แอปล้ม (OpenValue)
 * key ที่แอปนี้ยังไม่รู้จัก (Data Center เพิ่มกลุ่มใหม่) ถูกตัดทิ้ง ต้องเพิ่มชนิดก่อนจึงใช้ได้
 */
const optional_text = z.string().nullable().optional();
const optional_int = z.number().int().nullable().optional();
/** วันที่ (ปกติ YYYY-MM-DD) และค่าชุด: ข้อความใดก็ได้ */
const optional_date = optional_text;
const optional_gender = optional_text;
const open_value = z.string();

const family_member_schema: z.ZodType<PersonFamilyMember> = z.object({
  prefix: z.string().nullable(),
  first_name: z.string().nullable(),
  last_name: z.string().nullable(),
  national_id: z.string().nullable(),
  birth_date: z.string().nullable(),
  occupation: z.string().nullable(),
  phone: z.string().nullable(),
  annual_income: z.number().nullable(),
  workplace: z.string().nullable(),
});
const family_schema: z.ZodType<PersonFamily> = z.object({
  father: family_member_schema.nullable(),
  mother: family_member_schema.nullable(),
  guardian: z.intersection(family_member_schema, z.object({ relationship: z.string().nullable() })).nullable(),
  sponsor: z.object({ occupation: z.string().nullable(), annual_income: z.number().nullable(), workplace: z.string().nullable() }).nullable(),
  parents_marital_status: z.string().nullable(),
});
const degree_schema: z.ZodType<PersonDegree> = z.object({
  level: open_value,
  degree_name: z.string().nullable(),
  major: z.string().nullable(),
  faculty: z.string().nullable(),
  institution: z.string().nullable(),
});

/** ช่องที่นักเรียนและบุคลากรใช้ร่วมกัน (EXT_ALWAYS_FIELDS และกลุ่ม name, name_en, nickname, gender, email, ติดต่อ, อ่อนไหวพื้นฐาน) */
const person_fields = {
  id: z.string(),
  sub: z.string().nullable(),
  school_id: z.string(),
  prefix: optional_text,
  first_name: z.string().optional(),
  last_name: optional_text,
  name: z.string().optional(),
  first_name_en: optional_text,
  last_name_en: optional_text,
  nickname: optional_text,
  gender: optional_gender,
  email: optional_text,
  phone: optional_text,
  personal_email: optional_text,
  address: optional_text,
  national_id: optional_text,
  birth_date: optional_date,
  religion: optional_text,
  blood_group: optional_text,
  allergies: optional_text,
  chronic_disease: optional_text,
};

const student_schema: z.ZodType<ExtStudent> = z.object({
  ...person_fields,
  student_code: optional_text,
  grade: optional_int,
  room: optional_text,
  class_number: optional_int,
  education_level: optional_text,
  enrollment_year: optional_int,
  status: open_value.optional(),
  dormitory: optional_text,
  previous_school: optional_text,
  previous_school_province: optional_text,
  emergency_contact_name: optional_text,
  emergency_contact_phone: optional_text,
  family: family_schema.nullable().optional(),
});

const personnel_schema: z.ZodType<ExtPersonnel> = z.object({
  ...person_fields,
  line: open_value.optional(),
  status: open_value.optional(),
  position: open_value.nullable().optional(),
  work_position: optional_text,
  position_number: optional_text,
  academic_standing: optional_text,
  subject_group: optional_text,
  civil_service_date: optional_date,
  school_start_date: optional_date,
  degrees: z.array(degree_schema).optional(),
});

function pageSchema<T>(item: z.ZodType<T>) {
  const count = z.number().int().min(0);
  return z.object({ items: z.array(item), page: count, page_size: count, total: count, total_pages: count });
}
const student_page_schema = pageSchema(student_schema);
const personnel_page_schema = pageSchema(personnel_schema);

/** ค่าที่ตรวจแล้วเป็น query string (ข้ามช่องที่ไม่ได้ส่ง) */
function toSearch(query: Record<string, string | number | undefined>): URLSearchParams {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value !== undefined) search.set(key, String(value));
  return search;
}

export const core_data = {
  /** ตั้ง CORE_API_URL แล้วหรือยัง (ยังไม่ตั้ง = ทุกฟังก์ชันด้านล่างโยน core_api_not_configured) */
  isConfigured(): boolean {
    return BASE_URL !== null;
  },

  /** ที่อยู่ API ข้อมูลที่ใช้อยู่ (ไม่ใช่ความลับ ใช้แสดงในหน้าตั้งค่า) */
  baseUrl(): string | null {
    return BASE_URL;
  },

  /** GET /me: ชื่อระบบนี้ใน Data Center โรงเรียนของข้อมูล ชุดข้อมูลและกลุ่มช่องที่ได้รับ (ใช้ตรวจการเชื่อมต่อและ secret) */
  async me(): Promise<ExtClientInfo> {
    return getJson("/me", client_info_schema, { label: "/me" });
  },

  /** GET /schools: โรงเรียนในกลุ่ม (ระบบที่ได้ข้อมูลโรงเรียนเดียวได้รายการเดียว) ต้องได้รับชุดข้อมูล schools */
  async schools(): Promise<ExtSchoolList> {
    return getJson("/schools", school_list_schema, { label: "/schools" });
  },

  /**
   * GET /students: นักเรียนทีละหน้า (ไม่ส่ง status = กำลังเรียน หน้าละ 100 สูงสุด 500) ต้องได้รับชุดข้อมูล students
   * grade / room ต้องได้รับกลุ่มช่อง class · status ต้องได้รับกลุ่มช่อง status (ไม่ได้รับ = core_field_not_granted)
   */
  async listStudents(input: ExtStudentQueryInput = {}): Promise<ExtStudentPage> {
    const query = ext_student_query_schema.parse(input);
    return getJson("/students", student_page_schema, { label: "/students", query: toSearch(query) });
  },

  /** GET /students/:id (id ของ Data Center) null = ไม่พบ หรืออยู่นอกโรงเรียนที่ระบบนี้ได้รับ */
  async getStudent(id: string): Promise<ExtStudent | null> {
    const student_id = uuid_schema.parse(id);
    return getJson(`/students/${encodeURIComponent(student_id)}`, student_schema, { label: "/students/:id", not_found_as_null: true });
  },

  /**
   * GET /personnel: ครูและเจ้าหน้าที่ทีละหน้า (ไม่ส่ง status = ยังปฏิบัติงานอยู่) ต้องได้รับชุดข้อมูล personnel
   * line ต้องได้รับกลุ่มช่อง line · status ต้องได้รับกลุ่มช่อง status
   */
  async listPersonnel(input: ExtPersonnelQueryInput = {}): Promise<ExtPersonnelPage> {
    const query = ext_personnel_query_schema.parse(input);
    return getJson("/personnel", personnel_page_schema, { label: "/personnel", query: toSearch(query) });
  },

  /** GET /personnel/:id (id ของ Data Center) null = ไม่พบ */
  async getPersonnel(id: string): Promise<ExtPersonnel | null> {
    const personnel_id = uuid_schema.parse(id);
    return getJson(`/personnel/${encodeURIComponent(personnel_id)}`, personnel_schema, { label: "/personnel/:id", not_found_as_null: true });
  },
};
