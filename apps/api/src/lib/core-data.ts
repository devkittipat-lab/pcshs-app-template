import { z } from "zod";
import {
  ext_activity_query_schema,
  ext_attendance_query_schema,
  ext_calendar_event_schema,
  ext_calendar_query_schema,
  ext_course_create_schema,
  ext_course_update_schema,
  ext_courses_query_schema,
  ext_exam_item_create_schema,
  ext_exam_item_update_schema,
  ext_exam_query_schema,
  ext_leave_query_schema,
  ext_licenses_query_schema,
  ext_org_units_query_schema,
  ext_personnel_patch_schema,
  ext_personnel_query_schema,
  ext_positions_query_schema,
  ext_project_cohorts_query_schema,
  ext_projects_query_schema,
  ext_school_query_schema,
  ext_student_patch_schema,
  ext_student_query_schema,
  ext_student_term_query_schema,
  ext_term_query_schema,
  ext_terms_query_schema,
  ext_venue_create_schema,
  ext_venue_update_schema,
  ext_works_query_schema,
  uuid_schema,
  type ErrorCode,
  type ExtActivityEventList,
  type ExtActivityQueryInput,
  type ExtAttendancePage,
  type ExtAttendanceQueryInput,
  type ExtCalendarEvent,
  type ExtCalendarEventInput,
  type ExtCalendarList,
  type ExtCalendarQueryInput,
  type ExtClassroomList,
  type ExtClientInfo,
  type ExtCourseCreateInput,
  type ExtCourseDetail,
  type ExtCoursePage,
  type ExtCoursesQueryInput,
  type ExtCourseUpdateInput,
  type ExtCurriculumList,
  type ExtExamItem,
  type ExtExamItemCreateInput,
  type ExtExamItemUpdateInput,
  type ExtExamQueryInput,
  type ExtExamSchedule,
  type ExtGradePage,
  type ExtLeavePage,
  type ExtLeaveQueryInput,
  type ExtLicensePage,
  type ExtLicensesQueryInput,
  type ExtOfferingList,
  type ExtOrgUnitList,
  type ExtOrgUnitsQueryInput,
  type ExtPeriodList,
  type ExtPersonnel,
  type ExtPersonnelPage,
  type ExtPersonnelPatch,
  type ExtPersonnelQueryInput,
  type ExtPositionList,
  type ExtPositionsQueryInput,
  type ExtProjectCohortList,
  type ExtProjectCohortsQueryInput,
  type ExtProjectList,
  type ExtProjectsQueryInput,
  type ExtSchoolList,
  type ExtSchoolQueryInput,
  type ExtStructure,
  type ExtStudent,
  type ExtStudentPage,
  type ExtStudentPatch,
  type ExtStudentQueryInput,
  type ExtStudentTermQueryInput,
  type ExtTermList,
  type ExtTermQueryInput,
  type ExtTermsQueryInput,
  type ExtTimetable,
  type ExtVenue,
  type ExtVenueCreateInput,
  type ExtVenueList,
  type ExtVenueUpdateInput,
  type ExtWorkList,
  type ExtWorksQueryInput,
} from "@pcshs/shared";
import { env } from "../config/env";
import {
  activity_event_list_schema,
  attendance_page_schema,
  calendar_event_schema,
  calendar_list_schema,
  classroom_list_schema,
  client_info_schema,
  course_detail_schema,
  course_page_schema,
  curriculum_list_schema,
  exam_item_schema,
  exam_schedule_schema,
  grade_page_schema,
  leave_page_schema,
  license_page_schema,
  offering_list_schema,
  org_unit_list_schema,
  period_list_schema,
  personnel_page_schema,
  personnel_schema,
  position_list_schema,
  project_cohort_list_schema,
  project_list_schema,
  school_list_schema,
  structure_schema,
  student_page_schema,
  student_schema,
  term_list_schema,
  timetable_schema,
  venue_list_schema,
  venue_schema,
  work_list_schema,
} from "./core-data.schemas";
import { HttpError } from "./http-error";

/**
 * ตัวเรียก API ข้อมูลของ PCSHS Data Center (ชนิดข้อมูลและรายการ endpoint อยู่ที่ packages/shared/src/core-data.ts และ core-data-sets.ts)
 * schema ตรวจรูปคำตอบอยู่ที่ lib/core-data.schemas.ts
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
 * ช่องระดับ sensitive (เลขบัตร วันเกิด ศาสนา สุขภาพ ครอบครัว ประเภทและเหตุผลการลา) และชุดอ่อนไหวทั้งชุด (ผลการเรียน เวลาเรียน)
 * ห้ามเก็บลงฐานข้อมูล ห้าม log ห้ามส่งให้เว็บเกินที่หน้านั้นต้องแสดง (PDPA)
 *
 * การเขียน (POST / PUT / PATCH / DELETE)
 *   ต้องได้ระดับ write (ลบต้อง full) ของชุดนั้น: ตรวจล่วงหน้าได้ด้วย grantAllows((await core_data.me()).grants, "calendar", "create")
 *   Data Center บันทึกการเขียนในชื่อระบบนี้ (ไม่มีชื่อผู้ใช้ของแอปนี้) service ต้องตรวจสิทธิ์ผู้ใช้ด้วย requireAccess ก่อนเรียกเสมอ
 *   และเก็บว่าใครสั่งอะไรไว้ในแอปนี้เองถ้าต้องตรวจย้อนหลัง (ตารางประวัติของระบบงาน ไม่ใช่ที่ไฟล์นี้)
 *   ข้อมูลที่ส่งไปตรวจด้วย schema ของ @pcshs/shared ก่อนส่ง ผิดรูป = validation_error (400) ก่อนถึง Data Center
 *   ไฟล์นี้ไม่ log เนื้อหาที่ส่งไปและเนื้อหาของคำตอบ
 *
 * ข้อผิดพลาดเป็น CoreDataError (HttpError ของแอปนี้ errorHandler แปลงเป็นคำตอบให้เอง) มี core_code = รหัส `code` ที่ Data Center ตอบมา
 * (เช่น term_not_found, course_code_taken) ให้ service แยกกรณีได้ ต่อไม่ได้หรือหมดเวลา core_code = null
 *   ไม่ได้ตั้ง CORE_API_URL           → core_api_not_configured (503)
 *   ต่อไม่ได้ หมดเวลา 5xx รูปข้อมูลผิด  → core_api_unavailable (503)
 *   400 validation_error             → core_data_invalid (400) detail = ช่องที่ผิด (path: message ไม่เกิน 5 รายการ)
 *   401 invalid_client               → core_api_invalid_client (502 ไม่ใช่ 401 เพื่อไม่ให้เว็บเข้าใจว่าผู้ใช้หลุดจากระบบ)
 *   403 dataset_not_granted          → core_dataset_not_granted (403) ไม่ได้รับชุดนั้น หรือระดับไม่ถึง
 *   403 field_not_granted            → core_field_not_granted (403) กรองหรือแก้ช่องที่ไม่ได้รับกลุ่มช่อง
 *   403 forbidden                    → core_api_forbidden (403) ขอโรงเรียนอื่นนอกจากที่ได้รับ
 *   404 route_not_found              → core_api_unavailable (503) CORE_API_URL ผิด
 *   404 ของรายการเดี่ยว (getStudent getPersonnel getCourse) → คืน null (ผู้เรียกตัดสินเองว่าเป็นข้อผิดพลาดหรือไม่)
 *   404 อื่นๆ (รายการ ตัวกรองที่อ้าง id ที่ไม่มี และทุกการเขียน) → core_data_not_found (404)
 *   409                              → core_data_conflict (409) การเขียนขัดกับกติกาของข้อมูล (รหัสซ้ำ ยังถูกใช้อยู่)
 *   429                              → core_api_rate_limited (429)
 * ตัวกรองที่ผิดรูป (เช่น grade 7) ถูกตรวจก่อนส่งด้วย zod → validation_error (400)
 * ข้อความที่ยกมาจาก Data Center ถูกตัดความยาวและลบ secret ออกก่อนใส่ใน detail เสมอ
 *
 * ไม่มีแคชและไม่ลองซ้ำเอง Data Center รับได้ EXT_RATE_LIMIT_PER_MINUTE ครั้งต่อนาทีต่อระบบ อย่าเรียกในลูปต่อแถว ให้ดึงเป็นหน้า
 * log บอกแค่ method เส้นทางแบบไม่มีค่าเฉพาะ (เช่น /courses/:id) และสถานะ ไม่มี query string, body, header หรือ secret
 */

/** รอคำตอบนานสุด (มิลลิวินาที) */
const TIMEOUT_MS = 15_000;
/** อ่านเนื้อหาของคำตอบที่ผิดพลาดแค่ส่วนต้น (ใช้หารหัสข้อผิดพลาดเท่านั้น) */
const MAX_ERROR_BODY = 16 * 1024;
/** ข้อความจาก Data Center ที่ใส่ใน detail ยาวสุด (ตัวอักษร) */
const MAX_MESSAGE_LENGTH = 300;
/** ช่องที่ผิดที่แสดงใน detail ของ core_data_invalid */
const MAX_FIELD_ERRORS = 5;

const BASE_URL = env.CORE_API_URL ? env.CORE_API_URL.replace(/\/+$/, "") : null;

/** ข้อผิดพลาดของการเรียก API ข้อมูล core_code = รหัส `code` ที่ Data Center ตอบมา (ไม่มีหรือไม่ได้คำตอบ = null) */
export class CoreDataError extends HttpError {
  constructor(
    code: ErrorCode,
    detail?: string,
    public readonly core_code: string | null = null,
  ) {
    super(code, detail);
    this.name = "CoreDataError";
  }
}

/** form-urlencode ตาม RFC 6749 2.3.1 (Data Center ถอดแบบนี้ ค่า client_id และ secret ที่ออกให้จริงไม่มีอักขระที่ต้องแปลง) */
function formEncode(value: string): string {
  return encodeURIComponent(value).replace(/%20/g, "+");
}

/** header ยืนยันตัวแบบ HTTP Basic ใช้ในไฟล์นี้เท่านั้น ห้าม export ห้ามใส่ใน log หรือข้อความ error */
function authorizationHeader(): string {
  const credentials = `${formEncode(env.CORE_OIDC_CLIENT_ID)}:${formEncode(env.CORE_OIDC_CLIENT_SECRET)}`;
  return `Basic ${Buffer.from(credentials, "utf8").toString("base64")}`;
}

/** ลบ client secret ออกจากข้อความ (ถ้าติดมา) */
function scrubSecret(value: string): string {
  const secret = env.CORE_OIDC_CLIENT_SECRET;
  return secret ? value.split(secret).join("[ลบแล้ว]") : value;
}

/** ข้อความที่ยกมาจาก Data Center: ลบ secret ตัดช่องว่างหัวท้าย และตัดความยาว */
function clip(value: string): string {
  return scrubSecret(value).trim().slice(0, MAX_MESSAGE_LENGTH);
}

/** ข้อความสั้นของข้อผิดพลาดเครือข่ายสำหรับ log (ชื่อชนิดและรหัส) ลบ secret ที่อาจติดมาเสมอ */
function describeFailure(error: unknown): string {
  if (!(error instanceof Error)) return scrubSecret(String(error));
  const cause = (error as Error & { cause?: { code?: unknown } }).cause;
  const parts = [error.name, typeof cause?.code === "string" ? cause.code : undefined, error.message.slice(0, 120)].filter(Boolean);
  return scrubSecret(parts.join(" · "));
}

/** รหัส `code` ต้องหน้าตาเป็นรหัส (ตัวอักษร ตัวเลข _ . -) ไม่ใช่ข้อความที่อาจมีข้อมูลอื่นปน */
const PROBLEM_CODE_PATTERN = /^[A-Za-z0-9_.-]{1,60}$/;

/** Problem Details (RFC 9457) ของ Data Center ที่อ่านได้ ช่องที่ไม่มีหรือผิดชนิด = null */
type Problem = { code: string | null; title: string | null; detail: string | null; field_errors: string | null };

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

/** รายการช่องที่ผิดจาก `errors` ([{ path, message }]) ต่อเป็น "path: message · ..." ไม่เกิน MAX_FIELD_ERRORS รายการ */
function summarizeFieldErrors(errors: unknown): string | null {
  if (!Array.isArray(errors)) return null;
  const lines: string[] = [];
  for (const item of errors) {
    if (lines.length >= MAX_FIELD_ERRORS) break;
    if (typeof item !== "object" || item === null) continue;
    const { path, message } = item as { path?: unknown; message?: unknown };
    const text = asText(message);
    if (text === null) continue;
    const where = Array.isArray(path) ? path.filter((part) => typeof part === "string" || typeof part === "number").join(".") : asText(path);
    lines.push(where ? `${where}: ${text}` : text);
  }
  return lines.length > 0 ? lines.join(" · ") : null;
}

async function readProblem(response: Response): Promise<Problem> {
  const problem: Problem = { code: null, title: null, detail: null, field_errors: null };
  try {
    const raw = (await response.text()).slice(0, MAX_ERROR_BODY);
    const body: unknown = JSON.parse(raw);
    if (typeof body === "object" && body !== null) {
      const { code, error, title, detail, errors } = body as Record<string, unknown>;
      const found = asText(code) ?? asText(error);
      problem.code = found !== null && PROBLEM_CODE_PATTERN.test(found) ? found : null;
      problem.title = asText(title);
      problem.detail = asText(detail);
      problem.field_errors = summarizeFieldErrors(errors);
    }
  } catch {
    // เนื้อหาไม่ใช่ JSON: ใช้สถานะ HTTP อย่างเดียว
  }
  return problem;
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

type RequestOptions = {
  /** เส้นทางสำหรับ log แบบไม่มีค่าเฉพาะ เช่น /courses/:id (ห้ามมี id หรือ query string) */
  label: string;
  query?: URLSearchParams;
  /** ข้อมูลที่ส่งเป็น JSON (ตรวจด้วย schema ของ shared มาแล้ว) ห้าม log */
  body?: unknown;
  /** รายการเดี่ยว: 404 ของข้อมูล (ไม่ใช่ของเส้นทาง) คืน null */
  not_found_as_null?: boolean;
};

/**
 * ส่งคำขอและแปลงข้อผิดพลาดของ Data Center เป็น CoreDataError
 * คืน Response ของคำตอบสำเร็จ (2xx) หรือ null เมื่อ 404 ของรายการเดี่ยวที่ขอให้คืน null
 */
async function send(method: Method, path: string, options: RequestOptions): Promise<Response | null> {
  if (!BASE_URL) throw new CoreDataError("core_api_not_configured");
  const search = options.query && options.query.size > 0 ? `?${options.query}` : "";
  const has_body = options.body !== undefined;
  const headers: Record<string, string> = { Authorization: authorizationHeader(), Accept: "application/json" };
  if (has_body) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}${search}`, {
      method,
      headers,
      ...(has_body ? { body: JSON.stringify(options.body) } : {}),
      // API ข้อมูลไม่ redirect: ห้ามตามไปที่อื่นพร้อม header ยืนยันตัว
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    const timed_out = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    console.warn(`[core-data] ${method} ${options.label} ไม่สำเร็จ: ${describeFailure(error)}`);
    throw new CoreDataError("core_api_unavailable", timed_out ? "PCSHS Data Center ตอบช้าเกินไป" : "ต่อเซิร์ฟเวอร์ของ PCSHS Data Center ไม่ได้");
  }

  if (response.ok) return response;

  const problem = await readProblem(response);
  const { code } = problem;
  if (response.status === 404 && options.not_found_as_null && code !== "route_not_found") return null;
  console.warn(`[core-data] ${method} ${options.label} ได้ HTTP ${response.status}${code ? ` ${code}` : ""}`);
  switch (response.status) {
    case 400: {
      const detail = problem.field_errors ?? problem.detail ?? problem.title;
      throw new CoreDataError("core_data_invalid", detail ? clip(detail) : undefined, code);
    }
    case 401:
      throw new CoreDataError("core_api_invalid_client", undefined, code);
    case 403:
      if (code === "dataset_not_granted") throw new CoreDataError("core_dataset_not_granted", undefined, code);
      if (code === "field_not_granted") throw new CoreDataError("core_field_not_granted", undefined, code);
      throw new CoreDataError("core_api_forbidden", undefined, code);
    case 404:
      if (code === "route_not_found") {
        throw new CoreDataError("core_api_unavailable", "ไม่พบที่อยู่นี้ที่ PCSHS Data Center (ตรวจ CORE_API_URL ว่าลงท้ายด้วย /ext/v1)", code);
      }
      throw new CoreDataError("core_data_not_found", problem.title ? clip(problem.title) : undefined, code);
    case 409: {
      const detail = problem.detail ?? problem.title;
      throw new CoreDataError("core_data_conflict", detail ? clip(detail) : undefined, code);
    }
    case 429: {
      const retry_after = Number(response.headers.get("retry-after"));
      throw new CoreDataError(
        "core_api_rate_limited",
        Number.isFinite(retry_after) && retry_after > 0 ? `รอประมาณ ${Math.ceil(retry_after)} วินาทีแล้วลองใหม่` : undefined,
        code,
      );
    }
    default:
      throw new CoreDataError("core_api_unavailable", `PCSHS Data Center ตอบข้อผิดพลาด (HTTP ${response.status})`, code);
  }
}

/** คำขอที่คำตอบเป็น JSON (200 / 201) ตรวจรูปด้วย schema */
async function requestJson<T>(method: Method, path: string, schema: z.ZodType<T>, options: RequestOptions & { not_found_as_null: true }): Promise<T | null>;
async function requestJson<T>(method: Method, path: string, schema: z.ZodType<T>, options: RequestOptions): Promise<T>;
async function requestJson<T>(method: Method, path: string, schema: z.ZodType<T>, options: RequestOptions): Promise<T | null> {
  const response = await send(method, path, options);
  if (response === null) return null;

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    console.warn(`[core-data] ${method} ${options.label} ได้คำตอบที่ไม่ใช่ JSON`);
    throw new CoreDataError("core_api_unavailable", "คำตอบจาก PCSHS Data Center ไม่ใช่รูปแบบที่รู้จัก");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    // รูปข้อมูลเปลี่ยนที่ Data Center: แก้ packages/shared/src/core-data*.ts และ lib/core-data.schemas.ts ให้ตรงกัน
    console.warn(`[core-data] ${method} ${options.label} รูปข้อมูลไม่ตรง: ${parsed.error.issues.slice(0, 3).map((issue) => issue.path.join(".")).join(", ")}`);
    throw new CoreDataError("core_api_unavailable", "ข้อมูลจาก PCSHS Data Center มีรูปแบบที่ระบบนี้ยังไม่รู้จัก");
  }
  return parsed.data;
}

/** คำขอที่คำตอบไม่มีเนื้อหา (204 ของการลบ) ไม่อ่านเนื้อหา */
async function requestNoContent(method: Method, path: string, options: RequestOptions): Promise<void> {
  const response = await send(method, path, options);
  try {
    await response?.body?.cancel();
  } catch {
    // ปิดเนื้อหาไม่ได้: ไม่กระทบผลของคำขอ
  }
}

/** ค่าที่ตรวจแล้วเป็น query string (ข้ามช่องที่ไม่ได้ส่ง) */
function toSearch(query: Record<string, string | number | undefined>): URLSearchParams {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value !== undefined) search.set(key, String(value));
  return search;
}

/** เฉพาะ key ที่ไม่ใช่ undefined (ข้อมูลที่ส่งไปเขียน) */
function definedOnly<T extends Record<string, unknown>>(input: T): Record<string, unknown> {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
}

/** id ใน path: ตรวจเป็น uuid แล้วเข้ารหัส */
function segment(id: string): string {
  return encodeURIComponent(uuid_schema.parse(id));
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
    return requestJson("GET", "/me", client_info_schema, { label: "/me" });
  },

  /** GET /schools: โรงเรียนในกลุ่ม (ระบบที่ได้ข้อมูลโรงเรียนเดียวได้รายการเดียว) ต้องได้รับชุดข้อมูล schools */
  async schools(): Promise<ExtSchoolList> {
    return requestJson("GET", "/schools", school_list_schema, { label: "/schools" });
  },

  /* ------------------------------------------------------------ ทะเบียนนักเรียนและบุคลากร */

  /**
   * GET /students: นักเรียนทีละหน้า (ไม่ส่ง status = กำลังเรียน หน้าละ 100 สูงสุด 500) ต้องได้รับชุดข้อมูล students
   * grade / room ต้องได้รับกลุ่มช่อง class · status ต้องได้รับกลุ่มช่อง status (ไม่ได้รับ = core_field_not_granted)
   */
  async listStudents(input: ExtStudentQueryInput = {}): Promise<ExtStudentPage> {
    const query = ext_student_query_schema.parse(input);
    return requestJson("GET", "/students", student_page_schema, { label: "/students", query: toSearch(query) });
  },

  /** GET /students/:id (id ของ Data Center) null = ไม่พบ หรืออยู่นอกโรงเรียนที่ระบบนี้ได้รับ */
  async getStudent(id: string): Promise<ExtStudent | null> {
    return requestJson("GET", `/students/${segment(id)}`, student_schema, { label: "/students/:id", not_found_as_null: true });
  },

  /**
   * PATCH /students/:id: แก้ทะเบียนประวัตินักเรียนที่มีอยู่ ต้องได้ระดับ write ของ students และกลุ่มช่องที่แก้ (ส่งเฉพาะช่องที่แก้ null = ล้างค่า)
   * วันเกิด ศาสนา สุขภาพเป็นข้อมูลอ่อนไหว: ส่งต่อทันที ห้ามเก็บ ห้าม log · ไม่พบ = core_data_not_found
   */
  async updateStudent(id: string, patch: ExtStudentPatch): Promise<ExtStudent> {
    const body = ext_student_patch_schema.parse(patch);
    return requestJson("PATCH", `/students/${segment(id)}`, student_schema, { label: "/students/:id", body: definedOnly(body) });
  },

  /**
   * GET /personnel: ครูและเจ้าหน้าที่ทีละหน้า (ไม่ส่ง status = ยังปฏิบัติงานอยู่) ต้องได้รับชุดข้อมูล personnel
   * line ต้องได้รับกลุ่มช่อง line · status ต้องได้รับกลุ่มช่อง status
   */
  async listPersonnel(input: ExtPersonnelQueryInput = {}): Promise<ExtPersonnelPage> {
    const query = ext_personnel_query_schema.parse(input);
    return requestJson("GET", "/personnel", personnel_page_schema, { label: "/personnel", query: toSearch(query) });
  },

  /** GET /personnel/:id (id ของ Data Center) null = ไม่พบ */
  async getPersonnel(id: string): Promise<ExtPersonnel | null> {
    return requestJson("GET", `/personnel/${segment(id)}`, personnel_schema, { label: "/personnel/:id", not_found_as_null: true });
  },

  /**
   * PATCH /personnel/:id: แก้ทะเบียนประวัติบุคลากรที่มีอยู่ ต้องได้ระดับ write ของ personnel และกลุ่มช่องที่แก้ (ส่งเฉพาะช่องที่แก้ null = ล้างค่า)
   * วันเกิด ศาสนา สุขภาพเป็นข้อมูลอ่อนไหว: ส่งต่อทันที ห้ามเก็บ ห้าม log · ไม่พบ = core_data_not_found
   */
  async updatePersonnel(id: string, patch: ExtPersonnelPatch): Promise<ExtPersonnel> {
    const body = ext_personnel_patch_schema.parse(patch);
    return requestJson("PATCH", `/personnel/${segment(id)}`, personnel_schema, { label: "/personnel/:id", body: definedOnly(body) });
  },

  /* ------------------------------------------------------------ ปฏิทินโรงเรียน (calendar) */

  /**
   * GET /calendar/events: รายการที่ทับช่วง from-to (ไม่เกิน EXT_MAX_RANGE_DAYS วัน) ปฏิทินกลางและของโรงเรียน ต้องได้รับชุดข้อมูล calendar
   * ไม่กรองตามผู้ชม (audience, grades ให้กรองเอง) ระบบที่ได้ทุกโรงเรียนไม่ส่ง school_id = ได้เฉพาะปฏิทินกลาง
   */
  async listCalendarEvents(input: ExtCalendarQueryInput): Promise<ExtCalendarList> {
    const query = ext_calendar_query_schema.parse(input);
    return requestJson("GET", "/calendar/events", calendar_list_schema, { label: "/calendar/events", query: toSearch(query) });
  },

  /** POST /calendar/events: เพิ่มรายการในปฏิทินของโรงเรียน ต้องได้ระดับ write ของ calendar ระบบที่ได้ทุกโรงเรียนต้องส่ง school_id */
  async createCalendarEvent(input: ExtCalendarEventInput): Promise<ExtCalendarEvent> {
    const body = ext_calendar_event_schema.parse(input);
    return requestJson("POST", "/calendar/events", calendar_event_schema, { label: "/calendar/events", body: definedOnly(body) });
  },

  /** PUT /calendar/events/:id: แก้รายการทั้งรายการ (ส่งทุกช่องเหมือนตอนเพิ่ม ย้ายโรงเรียนไม่ได้) ต้องได้ระดับ write ปฏิทินกลางแก้ไม่ได้ = core_data_not_found */
  async updateCalendarEvent(id: string, input: ExtCalendarEventInput): Promise<ExtCalendarEvent> {
    const body = ext_calendar_event_schema.parse(input);
    return requestJson("PUT", `/calendar/events/${segment(id)}`, calendar_event_schema, { label: "/calendar/events/:id", body: definedOnly(body) });
  },

  /** DELETE /calendar/events/:id: ลบรายการของโรงเรียน ต้องได้ระดับ full ของ calendar (ได้แค่ write = core_dataset_not_granted) */
  async deleteCalendarEvent(id: string): Promise<void> {
    return requestNoContent("DELETE", `/calendar/events/${segment(id)}`, { label: "/calendar/events/:id" });
  },

  /* ------------------------------------------------------------ ภาคเรียนและคาบเรียน (terms) */

  /** GET /terms: ปีการศึกษาและภาคเรียน (ปีใหม่ก่อน) ต้องได้รับชุดข้อมูล terms ระบบที่ได้ทุกโรงเรียนต้องส่ง school_id */
  async listTerms(input: ExtTermsQueryInput = {}): Promise<ExtTermList> {
    const query = ext_terms_query_schema.parse(input);
    return requestJson("GET", "/terms", term_list_schema, { label: "/terms", query: toSearch(query) });
  },

  /** GET /terms/:id/periods: เวลาของแต่ละคาบในภาคเรียน ต้องได้รับชุดข้อมูล terms ไม่พบหรืออยู่นอกโรงเรียนที่ได้รับ = core_data_not_found */
  async listPeriods(term_id: string): Promise<ExtPeriodList> {
    return requestJson("GET", `/terms/${segment(term_id)}/periods`, period_list_schema, { label: "/terms/:id/periods" });
  },

  /* ------------------------------------------------------------ อาคารและสถานที่ (venues) และห้องเรียน (classrooms) */

  /** GET /venues: ห้องและสถานที่ของภาคเรียน (ไม่ส่ง term_id = ภาคปัจจุบัน) ต้องได้รับชุดข้อมูล venues */
  async listVenues(input: ExtTermQueryInput = {}): Promise<ExtVenueList> {
    const query = ext_term_query_schema.parse(input);
    return requestJson("GET", "/venues", venue_list_schema, { label: "/venues", query: toSearch(query) });
  },

  /** POST /venues: เพิ่มสถานที่ในภาคเรียน (ต้องส่ง term_id) ต้องได้ระดับ write ของ venues ระบบที่ได้ทุกโรงเรียนต้องส่ง school_id */
  async createVenue(input: ExtVenueCreateInput): Promise<ExtVenue> {
    const body = ext_venue_create_schema.parse(input);
    return requestJson("POST", "/venues", venue_schema, { label: "/venues", body: definedOnly(body) });
  },

  /** PATCH /venues/:id: แก้สถานที่ (ส่งเฉพาะช่องที่แก้) ต้องได้ระดับ write ของ venues */
  async updateVenue(id: string, input: ExtVenueUpdateInput): Promise<ExtVenue> {
    const body = ext_venue_update_schema.parse(input);
    return requestJson("PATCH", `/venues/${segment(id)}`, venue_schema, { label: "/venues/:id", body: definedOnly(body) });
  },

  /** DELETE /venues/:id: เก็บสถานที่เข้าคลัง (ไม่ลบถาวร) ต้องได้ระดับ full ของ venues */
  async archiveVenue(id: string): Promise<void> {
    return requestNoContent("DELETE", `/venues/${segment(id)}`, { label: "/venues/:id" });
  },

  /** GET /classrooms: ห้องเรียน ครูที่ปรึกษา และจำนวนนักเรียน ต้องได้รับชุดข้อมูล classrooms (มีชื่อครู ถือเป็นข้อมูลบุคคล ห้ามคัดลอกเก็บ) */
  async listClassrooms(input: ExtSchoolQueryInput = {}): Promise<ExtClassroomList> {
    const query = ext_school_query_schema.parse(input);
    return requestJson("GET", "/classrooms", classroom_list_schema, { label: "/classrooms", query: toSearch(query) });
  },

  /* ------------------------------------------------------------ คลังหลักสูตรและรายวิชา (courses) */

  /** GET /curricula: เล่มหลักสูตรที่เผยแพร่แล้ว ต้องได้รับชุดข้อมูล courses */
  async listCurricula(): Promise<ExtCurriculumList> {
    return requestJson("GET", "/curricula", curriculum_list_schema, { label: "/curricula" });
  },

  /** GET /courses: รายวิชาของเล่มหนึ่ง (ต้องส่ง curriculum_id) วิชากลางและวิชาของโรงเรียน ต้องได้รับชุดข้อมูล courses เล่มไม่พบ = core_data_not_found */
  async listCourses(input: ExtCoursesQueryInput): Promise<ExtCoursePage> {
    const query = ext_courses_query_schema.parse(input);
    return requestJson("GET", "/courses", course_page_schema, { label: "/courses", query: toSearch(query) });
  },

  /** GET /courses/:id: รายวิชาพร้อมคำอธิบายและตัวชี้วัด ต้องได้รับชุดข้อมูล courses null = ไม่พบ */
  async getCourse(id: string): Promise<ExtCourseDetail | null> {
    return requestJson("GET", `/courses/${segment(id)}`, course_detail_schema, { label: "/courses/:id", not_found_as_null: true });
  },

  /** GET /curricula/:id/structure: โครงสร้างหลักสูตรรายชั้นรายภาค ต้องได้รับชุดข้อมูล courses เล่มไม่พบ = core_data_not_found */
  async getStructure(curriculum_id: string, input: ExtSchoolQueryInput = {}): Promise<ExtStructure> {
    const query = ext_school_query_schema.parse(input);
    return requestJson("GET", `/curricula/${segment(curriculum_id)}/structure`, structure_schema, {
      label: "/curricula/:id/structure",
      query: toSearch(query),
    });
  },

  /** POST /courses: เพิ่มรายวิชาของโรงเรียน (สร้างวิชากลางไม่ได้) ต้องได้ระดับ write ของ courses รหัสซ้ำ = core_data_conflict (core_code course_code_taken) */
  async createCourse(input: ExtCourseCreateInput): Promise<ExtCourseDetail> {
    const body = ext_course_create_schema.parse(input);
    return requestJson("POST", "/courses", course_detail_schema, { label: "/courses", body: definedOnly(body) });
  },

  /** PATCH /courses/:id: แก้รายวิชาของโรงเรียน (ส่งเฉพาะช่องที่เปลี่ยน) ต้องได้ระดับ write ของ courses วิชากลางแก้ไม่ได้ = core_data_not_found */
  async updateCourse(id: string, input: ExtCourseUpdateInput): Promise<ExtCourseDetail> {
    const body = ext_course_update_schema.parse(input);
    return requestJson("PATCH", `/courses/${segment(id)}`, course_detail_schema, { label: "/courses/:id", body: definedOnly(body) });
  },

  /** DELETE /courses/:id: เก็บรายวิชา (ไม่ลบถาวร) ต้องได้ระดับ full ของ courses รายวิชาที่ยังถูกใช้อยู่ = core_data_conflict */
  async archiveCourse(id: string): Promise<void> {
    return requestNoContent("DELETE", `/courses/${segment(id)}`, { label: "/courses/:id" });
  },

  /* ------------------------------------------------------------ ตารางสอบ (exam_schedules) */

  /** GET /exam-schedules: ตารางสอบของปีการศึกษาและภาคเรียน (ตารางกลางและวิชาที่โรงเรียนเพิ่มเอง) ต้องได้รับชุดข้อมูล exam_schedules */
  async getExamSchedule(input: ExtExamQueryInput): Promise<ExtExamSchedule> {
    const query = ext_exam_query_schema.parse(input);
    return requestJson("GET", "/exam-schedules", exam_schedule_schema, { label: "/exam-schedules", query: toSearch(query) });
  },

  /** POST /exam-schedules/items: เพิ่มวิชาสอบของโรงเรียน ต้องได้ระดับ write ของ exam_schedules ระบบที่ได้ทุกโรงเรียนต้องส่ง school_id */
  async createExamItem(input: ExtExamItemCreateInput): Promise<ExtExamItem> {
    const body = ext_exam_item_create_schema.parse(input);
    return requestJson("POST", "/exam-schedules/items", exam_item_schema, { label: "/exam-schedules/items", body: definedOnly(body) });
  },

  /** PATCH /exam-schedules/items/:id: แก้วิชาสอบของโรงเรียน (ส่งครบทั้งสี่ช่อง) ต้องได้ระดับ write ตารางสอบกลางแก้ไม่ได้ = core_data_not_found */
  async updateExamItem(id: string, input: ExtExamItemUpdateInput): Promise<ExtExamItem> {
    const body = ext_exam_item_update_schema.parse(input);
    return requestJson("PATCH", `/exam-schedules/items/${segment(id)}`, exam_item_schema, { label: "/exam-schedules/items/:id", body: definedOnly(body) });
  },

  /** DELETE /exam-schedules/items/:id: ลบวิชาสอบของโรงเรียน ต้องได้ระดับ full ของ exam_schedules */
  async deleteExamItem(id: string): Promise<void> {
    return requestNoContent("DELETE", `/exam-schedules/items/${segment(id)}`, { label: "/exam-schedules/items/:id" });
  },

  /* ------------------------------------------------------------ ตารางสอน รายวิชาที่เปิดสอน กิจกรรม */

  /** GET /timetable: ตารางสอนที่ประกาศแล้วของภาคเรียน (ไม่ส่ง term_id = ภาคปัจจุบัน) ต้องได้รับชุดข้อมูล timetable มีชื่อครู ห้ามคัดลอกเก็บ */
  async getTimetable(input: ExtTermQueryInput = {}): Promise<ExtTimetable> {
    const query = ext_term_query_schema.parse(input);
    return requestJson("GET", "/timetable", timetable_schema, { label: "/timetable", query: toSearch(query) });
  },

  /** GET /offerings: รายวิชาและกิจกรรมที่เปิดสอนในภาคเรียน กลุ่มเรียน ครูผู้สอน (ไม่มีรายชื่อนักเรียน) ต้องได้รับชุดข้อมูล offerings */
  async listOfferings(input: ExtTermQueryInput = {}): Promise<ExtOfferingList> {
    const query = ext_term_query_schema.parse(input);
    return requestJson("GET", "/offerings", offering_list_schema, { label: "/offerings", query: toSearch(query) });
  },

  /** GET /activity-events: ครั้งกิจกรรมพัฒนาผู้เรียนของปีการศึกษา (ไม่มีรายชื่อนักเรียน) ต้องได้รับชุดข้อมูล activity_events */
  async listActivityEvents(input: ExtActivityQueryInput): Promise<ExtActivityEventList> {
    const query = ext_activity_query_schema.parse(input);
    return requestJson("GET", "/activity-events", activity_event_list_schema, { label: "/activity-events", query: toSearch(query) });
  },

  /* ------------------------------------------------------------ โครงสร้างโรงเรียน ตำแหน่ง งาน ใบอนุญาต */

  /** GET /org-units: กลุ่มงาน กลุ่มสาระ ระดับชั้น ห้อง หอพัก ต้องได้รับชุดข้อมูล org_units */
  async listOrgUnits(input: ExtOrgUnitsQueryInput = {}): Promise<ExtOrgUnitList> {
    const query = ext_org_units_query_schema.parse(input);
    return requestJson("GET", "/org-units", org_unit_list_schema, { label: "/org-units", query: toSearch(query) });
  },

  /** GET /positions: ตำแหน่งที่มีผลวันนี้ของบุคลากรที่มีบัญชีแล้ว ต้องได้รับชุดข้อมูล assignments มีชื่อบุคคล ห้ามคัดลอกเก็บ */
  async listPositions(input: ExtPositionsQueryInput = {}): Promise<ExtPositionList> {
    const query = ext_positions_query_schema.parse(input);
    return requestJson("GET", "/positions", position_list_schema, { label: "/positions", query: toSearch(query) });
  },

  /** GET /work-assignments: งานที่ได้รับมอบที่มีผลวันนี้ ต้องได้รับชุดข้อมูล assignments มีชื่อบุคคล ห้ามคัดลอกเก็บ */
  async listWorkAssignments(input: ExtWorksQueryInput = {}): Promise<ExtWorkList> {
    const query = ext_works_query_schema.parse(input);
    return requestJson("GET", "/work-assignments", work_list_schema, { label: "/work-assignments", query: toSearch(query) });
  },

  /** GET /teacher-licenses: ใบอนุญาตประกอบวิชาชีพของผู้บริหารและครูทีละหน้า ต้องได้รับชุดข้อมูล licenses มีเลขที่ใบอนุญาตและชื่อบุคคล ห้ามคัดลอกเก็บ */
  async listTeacherLicenses(input: ExtLicensesQueryInput = {}): Promise<ExtLicensePage> {
    const query = ext_licenses_query_schema.parse(input);
    return requestJson("GET", "/teacher-licenses", license_page_schema, { label: "/teacher-licenses", query: toSearch(query) });
  },

  /* ------------------------------------------------------------ การลา ผลการเรียน เวลาเรียน โครงงาน */

  /**
   * GET /leave-requests: ใบลาของบุคลากรที่ทับช่วง from-to ทีละหน้า ต้องได้รับชุดข้อมูล leave (ไม่ส่ง status = เฉพาะใบที่อนุญาตแล้ว)
   * status ต้องได้รับกลุ่มช่อง status · leave_type ต้องได้รับกลุ่มช่อง leave_type · ประเภทและเหตุผลการลาเป็นข้อมูลอ่อนไหว ห้ามเก็บ ห้าม log
   */
  async listLeaveRequests(input: ExtLeaveQueryInput): Promise<ExtLeavePage> {
    const query = ext_leave_query_schema.parse(input);
    return requestJson("GET", "/leave-requests", leave_page_schema, { label: "/leave-requests", query: toSearch(query) });
  },

  /**
   * GET /grades: ผลการเรียนของนักเรียนทีละหน้า เฉพาะภาคที่ประกาศผลแล้ว (ยังไม่ประกาศ = published false items ว่าง) ต้องได้รับชุดข้อมูล grades
   * ข้อมูลอ่อนไหวทั้งชุด: ห้ามเก็บลงฐานข้อมูล ห้าม log ใช้ gpa ที่ได้ ห้ามคิดเอง
   */
  async listGrades(input: ExtStudentTermQueryInput = {}): Promise<ExtGradePage> {
    const query = ext_student_term_query_schema.parse(input);
    return requestJson("GET", "/grades", grade_page_schema, { label: "/grades", query: toSearch(query) });
  },

  /**
   * GET /attendance: สรุปเวลาเรียนของนักเรียนรายภาค ทีละหน้า (page_size สูงสุด EXT_ATTENDANCE_PAGE_MAX) ต้องได้รับชุดข้อมูล attendance
   * ข้อมูลอ่อนไหวทั้งชุด: ห้ามเก็บลงฐานข้อมูล ห้าม log ใช้ percent ที่ได้ ห้ามคิดเอง
   */
  async listAttendance(input: ExtAttendanceQueryInput = {}): Promise<ExtAttendancePage> {
    const query = ext_attendance_query_schema.parse(input);
    return requestJson("GET", "/attendance", attendance_page_schema, { label: "/attendance", query: toSearch(query) });
  },

  /** GET /project-cohorts: รุ่นโครงงานของโรงเรียน ต้องได้รับชุดข้อมูล projects */
  async listProjectCohorts(input: ExtProjectCohortsQueryInput = {}): Promise<ExtProjectCohortList> {
    const query = ext_project_cohorts_query_schema.parse(input);
    return requestJson("GET", "/project-cohorts", project_cohort_list_schema, { label: "/project-cohorts", query: toSearch(query) });
  },

  /** GET /projects: โครงงานที่ขึ้นทะเบียนแล้วของรุ่นหนึ่ง (ต้องส่ง cohort_id) ต้องได้รับชุดข้อมูล projects มีชื่อสมาชิกและที่ปรึกษา ห้ามคัดลอกเก็บ */
  async listProjects(input: ExtProjectsQueryInput): Promise<ExtProjectList> {
    const query = ext_projects_query_schema.parse(input);
    return requestJson("GET", "/projects", project_list_schema, { label: "/projects", query: toSearch(query) });
  },
};
