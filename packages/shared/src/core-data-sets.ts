import { z } from "zod";
import { EXT_PAGE_SIZE_DEFAULT, EXT_POSITION_LABELS, ext_page_schema, type ExtPositionCode, type OpenValue } from "./core-data";
import type { Page } from "./pagination";

/**
 * ชุดข้อมูลของ API ข้อมูลของ PCSHS Data Center นอกจากทะเบียนบุคคล (ทะเบียนชุดข้อมูลและกติการ่วมอยู่ที่ core-data.ts)
 * ชนิดคัดลอกมาจาก packages/shared/src/ext-data.ts ของ PCSHS Data Center รุ่น 2026-12-20 เรียกผ่าน core_data (apps/api/src/lib/core-data.ts) เท่านั้น
 *
 * ค่าชุด (หมวด ชนิด สถานะ ฯลฯ) ในคำตอบเป็น OpenValue: Data Center เพิ่มค่าใหม่ได้ภายหลัง แสดงด้วย extValueLabel(<ป้ายของชุด>, ค่า)
 * ตัวกรองและข้อมูลที่ส่งไปใช้ค่าที่รู้จักเท่านั้น (z.enum) วันที่ = YYYY-MM-DD (ค.ศ.) เวลา = HH:MM เวลาไทย ปีการศึกษา = พ.ศ.
 * id ของคน (user_id) = users.id ของ Data Center · sub = รหัสเดียวกับ users.sub ของแอปนี้ (null = คนนั้นยังไม่เคยเข้าสู่ระบบระบบใดผ่าน Data Center)
 *
 * ---------------------------------------------------------------- อ่าน
 *   GET /calendar/events            calendar        ext_calendar_query_schema → ExtCalendarList
 *        รายการที่ทับช่วง from-to (ไม่เกิน EXT_MAX_RANGE_DAYS วัน): ปฏิทินกลาง + ของโรงเรียนในขอบเขต ไม่รวมรายการที่ระบบงานสร้างเอง
 *        ไม่กรองตามผู้ชม: ได้ทุกรายการพร้อมช่อง audience และ grades ให้กรองเอง
 *   GET /terms                      terms           ext_terms_query_schema → ExtTermList (ปีการศึกษาใหม่ก่อน)
 *   GET /terms/:id/periods          terms           → ExtPeriodList · ไม่พบหรือนอกโรงเรียน = term_not_found
 *   GET /venues                     venues          ext_term_query_schema → ExtVenueList (ไม่ส่ง term_id = ภาคปัจจุบัน ไม่มีภาคปัจจุบัน = items ว่าง term_id null)
 *   GET /classrooms                 classrooms      ext_school_query_schema → ExtClassroomList
 *   GET /curricula                  courses         → ExtCurriculumList (เฉพาะเล่มที่เผยแพร่แล้ว)
 *   GET /courses                    courses         ext_courses_query_schema → Page<ExtCourse> (วิชากลาง + วิชาของโรงเรียนในขอบเขต เรียง code)
 *   GET /courses/:id                courses         → ExtCourseDetail · ไม่พบ = course_not_found
 *   GET /curricula/:id/structure    courses         ext_school_query_schema → ExtStructure
 *   GET /exam-schedules             exam_schedules  ext_exam_query_schema → ExtExamSchedule (ตารางกลาง + วิชาที่โรงเรียนเพิ่มเอง)
 *   GET /timetable                  timetable       ext_term_query_schema → ExtTimetable (เฉพาะฉบับที่ประกาศแล้ว · ไม่มีภาคปัจจุบัน = term_not_found)
 *   GET /offerings                  offerings       ext_term_query_schema → ExtOfferingList (ไม่มีภาคปัจจุบัน = term_not_found)
 *   GET /activity-events            activity_events ext_activity_query_schema → ExtActivityEventList
 *   GET /org-units                  org_units       ext_org_units_query_schema → ExtOrgUnitList
 *   GET /positions                  assignments     ext_positions_query_schema → ExtPositionList (เฉพาะที่มีผลวันนี้และผูกบัญชีแล้ว)
 *   GET /work-assignments           assignments     ext_works_query_schema → ExtWorkList
 *   GET /teacher-licenses           licenses        ext_licenses_query_schema → Page<ExtLicensePerson>
 *   GET /leave-requests             leave           ext_leave_query_schema → Page<ExtLeaveRequest> (ช่องตามกลุ่มที่ได้รับ · ไม่ส่ง status = เฉพาะที่อนุญาตแล้ว)
 *   GET /grades                     grades          ext_student_term_query_schema → ExtGradePage (เฉพาะภาคที่ประกาศผลแล้ว ยังไม่ประกาศ = published false, items ว่าง)
 *   GET /attendance                 attendance      ext_attendance_query_schema → ExtAttendancePage (หน้าละไม่เกิน EXT_ATTENDANCE_PAGE_MAX คน)
 *   GET /project-cohorts            projects        ext_project_cohorts_query_schema → ExtProjectCohortList
 *   GET /projects                   projects        ext_projects_query_schema → ExtProjectList (เฉพาะโครงงานที่ขึ้นทะเบียนแล้ว)
 *
 * ---------------------------------------------------------------- เขียน (ต้องได้ระดับ write · ลบต้องได้ระดับ full)
 *   เฉพาะแถวของโรงเรียนในขอบเขตของระบบนี้ ของกลางหรือของโรงเรียนอื่น = 404 ของชนิดนั้น
 *   ระบบที่ได้ข้อมูลทุกโรงเรียน ตอนสร้างต้องส่ง school_id ใน body (ไม่ส่ง = 400) ระบบที่ได้โรงเรียนเดียวไม่ต้องส่ง
 *   Data Center บันทึกการเขียนในชื่อระบบนี้ ไม่มีชื่อผู้ใช้ของแอปนี้: ตรวจสิทธิ์ของผู้ใช้เองก่อนเรียก และเก็บว่าใครสั่งไว้ในแอปนี้ถ้าต้องตรวจย้อนหลัง
 *   POST   /calendar/events            ext_calendar_event_schema → 201 ExtCalendarEvent
 *   PUT    /calendar/events/:id        ext_calendar_event_schema → ExtCalendarEvent (แก้ทั้งรายการ ส่งทุกช่อง ย้ายโรงเรียนไม่ได้)
 *   DELETE /calendar/events/:id        → 204
 *   POST   /courses                    ext_course_create_schema → 201 ExtCourseDetail (เป็นวิชาของโรงเรียนเสมอ)
 *   PATCH  /courses/:id                ext_course_update_schema → ExtCourseDetail (เฉพาะช่องที่ส่ง)
 *   DELETE /courses/:id                → 204 เก็บรายวิชา (ไม่ลบถาวร รายวิชาที่ยังถูกใช้อยู่เก็บไม่ได้ = 409)
 *   POST   /venues                     ext_venue_create_schema → 201 ExtVenue
 *   PATCH  /venues/:id                 ext_venue_update_schema → ExtVenue
 *   DELETE /venues/:id                 → 204 เก็บสถานที่ (ไม่ลบถาวร)
 *   POST   /exam-schedules/items       ext_exam_item_create_schema → 201 ExtExamItem (scope school)
 *   PATCH  /exam-schedules/items/:id   ext_exam_item_update_schema → ExtExamItem (ส่งทั้งสี่ช่อง)
 *   DELETE /exam-schedules/items/:id   → 204
 *   schema ที่นี่ตรวจรูปเบื้องต้น Data Center ตรวจละเอียดและกติกาของข้อมูลอีกชั้น (ผิด = core_data_invalid / core_data_conflict)
 */

/* ---------------------------------------------------------------- ตัวช่วย */

/** ช่วงวันที่ขอได้ต่อครั้ง (ปฏิทินและใบลา) */
export const EXT_MAX_RANGE_DAYS = 400;

const MS_PER_DAY = 86_400_000;
const date_schema = z.iso.date({ error: "วันที่ไม่ถูกต้อง (YYYY-MM-DD)" });
const time_schema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "เวลาไม่ถูกต้อง (ชั่วโมง:นาที)");
/** รหัสโรงเรียนของ Data Center (ค่าเดียวกับ school_id ที่ได้ตอนเข้าสู่ระบบ) */
const school_id_schema = z.string().trim().min(1).max(50);
/** ปีการศึกษา พ.ศ. */
const academic_year_schema = z.coerce.number().int().min(2500).max(2700);
const optional_text = (max: number) => z.string().trim().max(max).nullable().optional();

const rangeRules = <T extends z.ZodType<{ from: string; to: string }>>(schema: T) =>
  schema
    .refine((input) => input.to >= input.from, { message: "วันสิ้นสุดต้องไม่อยู่ก่อนวันเริ่ม", path: ["to"] })
    .refine((input) => (Date.parse(input.to) - Date.parse(input.from)) / MS_PER_DAY <= EXT_MAX_RANGE_DAYS, {
      message: `ดูได้ครั้งละไม่เกิน ${EXT_MAX_RANGE_DAYS} วัน`,
      path: ["to"],
    });

const notEmpty = (input: Record<string, unknown>) => Object.values(input).some((value) => value !== undefined);
const NOTHING_TO_UPDATE = { message: "ไม่มีอะไรให้แก้" };

/** ตัวกรองที่มีแค่โรงเรียน (ห้องเรียน และโครงสร้างหลักสูตร) */
export const ext_school_query_schema = z.strictObject({ school_id: school_id_schema.optional() });
export type ExtSchoolQueryInput = z.input<typeof ext_school_query_schema>;

/** ชุดรายภาค: ไม่ส่ง term_id = ภาคปัจจุบันของโรงเรียน · term_id ของโรงเรียนอื่น = term_not_found */
export const ext_term_query_schema = z.strictObject({ school_id: school_id_schema.optional(), term_id: z.uuid().optional() });
export type ExtTermQueryInput = z.input<typeof ext_term_query_schema>;

/** คนในคำตอบที่มีแค่รหัสกับชื่อ */
export type ExtPersonRef = { user_id: string; name: string };

/* ---------------------------------------------------------------- ปฏิทินโรงเรียน (calendar) */

export const EXT_CALENDAR_CATEGORIES = ["academic", "holiday", "activity", "student_affairs", "meeting", "general"] as const;
export type ExtCalendarCategory = (typeof EXT_CALENDAR_CATEGORIES)[number];
export const EXT_CALENDAR_CATEGORY_LABELS: Record<ExtCalendarCategory, string> = {
  academic: "วิชาการ",
  holiday: "วันหยุด",
  activity: "กิจกรรม",
  student_affairs: "กิจการนักเรียนและหอพัก",
  meeting: "ประชุมและบุคลากร",
  general: "ทั่วไป",
};

export const EXT_CALENDAR_AUDIENCES = ["all", "personnel", "students"] as const;
export type ExtCalendarAudience = (typeof EXT_CALENDAR_AUDIENCES)[number];
export const EXT_CALENDAR_AUDIENCE_LABELS: Record<ExtCalendarAudience, string> = { all: "ทุกคน", personnel: "เฉพาะบุคลากร", students: "เฉพาะนักเรียน" };

export const EXT_CALENDAR_SOURCE_LABELS = { central: "ปฏิทินกลาง", school: "ปฏิทินโรงเรียน" } as const;
export type ExtCalendarSource = keyof typeof EXT_CALENDAR_SOURCE_LABELS;

export const EXT_EVENT_TITLE_MAX = 200;
export const EXT_EVENT_DESCRIPTION_MAX = 2000;
export const EXT_EVENT_LOCATION_MAX = 200;

export type ExtCalendarEvent = {
  id: string;
  /** central = ปฏิทินกลางของกลุ่ม (อ่านอย่างเดียว) · school = ปฏิทินของโรงเรียน */
  source: OpenValue<ExtCalendarSource>;
  /** null = ปฏิทินกลาง */
  school_id: string | null;
  category: OpenValue<ExtCalendarCategory>;
  title: string;
  description: string | null;
  location: string | null;
  /** YYYY-MM-DD */
  starts_on: string;
  ends_on: string;
  /** HH:MM (ทั้งวัน = null) */
  starts_at: string | null;
  ends_at: string | null;
  audience: OpenValue<ExtCalendarAudience>;
  /** ชั้น 1-6 ว่าง = ทุกชั้น */
  grades: number[];
  /** งดการเรียนการสอน */
  no_class: boolean;
  /** รายการกลางที่โรงเรียนในคำขอนี้ยกเว้นไว้ (มีเรียนตามปกติ) ไม่รู้โรงเรียนเดียว = false */
  excluded: boolean;
  updated_at: string;
};

export type ExtCalendarList = {
  /** โรงเรียนของคำขอ null = ระบบที่ได้ทุกโรงเรียนและไม่ส่ง school_id (ได้เฉพาะปฏิทินกลาง) */
  school_id: string | null;
  from: string;
  to: string;
  items: ExtCalendarEvent[];
};

export const ext_calendar_query_schema = rangeRules(
  z.strictObject({
    from: date_schema,
    to: date_schema,
    school_id: school_id_schema.optional(),
    category: z.enum(EXT_CALENDAR_CATEGORIES).optional(),
  }),
);
export type ExtCalendarQueryInput = z.input<typeof ext_calendar_query_schema>;

type EventShape = { starts_on: string; ends_on: string; starts_at?: string | null; ends_at?: string | null };
const eventRules = <T extends z.ZodType<EventShape>>(schema: T) =>
  schema
    .refine((input) => input.ends_on >= input.starts_on, { message: "วันสุดท้ายต้องไม่อยู่ก่อนวันแรก", path: ["ends_on"] })
    .refine((input) => (input.starts_at ?? null) === null === ((input.ends_at ?? null) === null), {
      message: "ใส่เวลาเริ่มและเวลาสิ้นสุดให้ครบ หรือไม่ใส่ทั้งคู่ (ทั้งวัน)",
      path: ["ends_at"],
    })
    .refine((input) => !input.starts_at || !input.ends_at || input.ends_on > input.starts_on || input.ends_at > input.starts_at, {
      message: "เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม",
      path: ["ends_at"],
    });

/**
 * รายการในปฏิทินของโรงเรียนที่ส่งไปเพิ่ม (POST) หรือแก้ทั้งรายการ (PUT ต้องส่งทุกช่องเหมือนตอนเพิ่ม) สร้างรายการในปฏิทินกลางไม่ได้
 * ไม่ส่ง starts_at / ends_at = ทั้งวัน · ไม่ส่ง audience = ทุกคน · ไม่ส่ง grades = ทุกชั้น · ไม่ส่ง no_class = false
 * school_id: ระบบที่ได้โรงเรียนเดียวไม่ต้องส่ง · ระบบที่ได้ทุกโรงเรียนต้องส่ง
 */
export const ext_calendar_event_schema = eventRules(
  z.strictObject({
    category: z.enum(EXT_CALENDAR_CATEGORIES),
    title: z.string().trim().min(1, "ต้องใส่ชื่อ").max(EXT_EVENT_TITLE_MAX),
    description: optional_text(EXT_EVENT_DESCRIPTION_MAX),
    location: optional_text(EXT_EVENT_LOCATION_MAX),
    starts_on: date_schema,
    ends_on: date_schema,
    starts_at: time_schema.nullable().optional(),
    ends_at: time_schema.nullable().optional(),
    audience: z.enum(EXT_CALENDAR_AUDIENCES).optional(),
    grades: z.array(z.number().int().min(1).max(6)).max(6).optional(),
    no_class: z.boolean().optional(),
    school_id: school_id_schema.optional(),
  }),
);
export type ExtCalendarEventInput = z.input<typeof ext_calendar_event_schema>;

/* ---------------------------------------------------------------- ภาคเรียนและคาบเรียน (terms) */

export type ExtTerm = {
  id: string;
  school_id: string;
  /** ปีการศึกษา พ.ศ. */
  academic_year: number;
  /** ภาคเรียนที่ 1 หรือ 2 */
  term: number;
  /** YYYY-MM-DD */
  starts_on: string;
  ends_on: string;
  is_current: boolean;
};
export type ExtTermList = { items: ExtTerm[] };

export const EXT_PERIOD_KIND_LABELS = { class: "คาบเรียน", break: "พัก", homeroom: "โฮมรูม" } as const;
export type ExtPeriodKind = keyof typeof EXT_PERIOD_KIND_LABELS;
export const EXT_DAY_PART_LABELS = { morning: "เช้า", afternoon: "บ่าย" } as const;
export type ExtDayPart = keyof typeof EXT_DAY_PART_LABELS;

export type ExtPeriod = {
  id: string;
  term_id: string;
  kind: OpenValue<ExtPeriodKind>;
  /** เลขคาบเรียน 1, 2, ... ตามลำดับเวลา (คาบพัก = null) */
  number: number | null;
  /** ชื่อที่ตั้งเอง (คาบเรียนไม่มีชื่อ = แสดงเป็น "คาบ N") */
  label: string | null;
  /** HH:MM */
  starts_at: string;
  ends_at: string;
  /** คาบเรียนเท่านั้น คาบพัก = null */
  part: OpenValue<ExtDayPart> | null;
};
export type ExtPeriodList = { term_id: string; school_id: string; items: ExtPeriod[] };

export const ext_terms_query_schema = z.strictObject({ school_id: school_id_schema.optional(), academic_year: academic_year_schema.optional() });
export type ExtTermsQueryInput = z.input<typeof ext_terms_query_schema>;

/* ---------------------------------------------------------------- อาคารและสถานที่ (venues) */

export const EXT_VENUE_KINDS = ["classroom", "lab", "hall", "field", "other"] as const;
export type ExtVenueKind = (typeof EXT_VENUE_KINDS)[number];
export const EXT_VENUE_KIND_LABELS: Record<ExtVenueKind, string> = {
  classroom: "ห้องเรียน",
  lab: "ห้องปฏิบัติการ",
  hall: "ห้องเรียนรวม / หอประชุม",
  field: "สนาม / ลานกีฬา",
  other: "อื่น ๆ",
};

export type ExtVenue = {
  id: string;
  school_id: string;
  /** ภาคเรียนของห้อง (null = แถวเดิมที่โรงเรียนไม่มีภาค) */
  term_id: string | null;
  name: string;
  kind: OpenValue<ExtVenueKind>;
  /** ชื่ออาคาร */
  building: string | null;
  /** ชั้นในอาคาร (1 ขึ้นไป) */
  floor: number | null;
  capacity: number | null;
  /** ใช้เป็นห้องสอบด้วย */
  exam_room: boolean;
  /** เป็นห้องประจำของห้องเรียนนี้ (ExtOrgUnit ชนิด room) null = ไม่ใช่ห้องประจำของห้องใด */
  home_room_unit_id: string | null;
  home_room_name: string | null;
};
export type ExtVenueList = { school_id: string; /** null = โรงเรียนยังไม่มีภาคปัจจุบัน */ term_id: string | null; items: ExtVenue[] };

const venue_fields = {
  name: z.string().trim().min(1, "ต้องใส่ชื่อ").max(120),
  kind: z.enum(EXT_VENUE_KINDS),
  /** ชื่ออาคารเป็นข้อความ (อาคารบนแผนผังของ Data Center แก้จากระบบนี้ไม่ได้) */
  building: optional_text(120),
  capacity: z.number().int().min(1).max(2000).nullable().optional(),
  exam_room: z.boolean().optional(),
  /** ห้องประจำของห้องเรียน (ExtOrgUnit ชนิด room) null = ไม่ใช่ */
  home_room_unit_id: z.uuid().nullable().optional(),
};

/** เพิ่มสถานที่: ต้องส่ง term_id (ภาคของสถานที่ ย้ายภาคภายหลังไม่ได้) */
export const ext_venue_create_schema = z.strictObject({ school_id: school_id_schema.optional(), term_id: z.uuid(), ...venue_fields });
export type ExtVenueCreateInput = z.input<typeof ext_venue_create_schema>;

/** แก้สถานที่: ส่งเฉพาะช่องที่จะแก้ */
export const ext_venue_update_schema = z
  .strictObject({ ...venue_fields, name: venue_fields.name.optional(), kind: venue_fields.kind.optional() })
  .refine(notEmpty, NOTHING_TO_UPDATE);
export type ExtVenueUpdateInput = z.input<typeof ext_venue_update_schema>;

/* ---------------------------------------------------------------- ห้องเรียนและครูที่ปรึกษา (classrooms) */

export type ExtClassroom = {
  /** หน่วยงานชนิด room (ตรงกับ room_unit_id ของตารางสอน และ home_room_unit_id ของสถานที่) */
  unit_id: string;
  school_id: string;
  /** เช่น ม.4/1 */
  name: string;
  grade_name: string | null;
  /** ครูที่ปรึกษาที่ยังมีผล (ครูที่ยังไม่มีบัญชี = ไม่อยู่ในรายการ) */
  advisors: ExtPersonRef[];
  student_count: number;
};
export type ExtClassroomList = { school_id: string; items: ExtClassroom[] };

/* ---------------------------------------------------------------- คลังหลักสูตรและรายวิชา (courses) */

export const EXT_CURRICULUM_LEVELS = ["lower", "upper"] as const;
export type ExtCurriculumLevel = (typeof EXT_CURRICULUM_LEVELS)[number];
export const EXT_CURRICULUM_LEVEL_LABELS: Record<ExtCurriculumLevel, string> = { lower: "มัธยมศึกษาตอนต้น", upper: "มัธยมศึกษาตอนปลาย" };

export const EXT_COURSE_OWNERS = ["central", "school"] as const;
export type ExtCourseOwner = (typeof EXT_COURSE_OWNERS)[number];
export const EXT_COURSE_OWNER_LABELS: Record<ExtCourseOwner, string> = { central: "คลังกลาง", school: "หลักสูตรสถานศึกษา" };

export const EXT_COURSE_CATEGORIES = ["basic", "additional_1", "additional_2"] as const;
export type ExtCourseCategory = (typeof EXT_COURSE_CATEGORIES)[number];
export const EXT_COURSE_CATEGORY_LABELS: Record<ExtCourseCategory, string> = {
  basic: "รายวิชาพื้นฐาน",
  additional_1: "รายวิชาเพิ่มเติมกลุ่ม 1",
  additional_2: "รายวิชาเพิ่มเติมกลุ่ม 2",
};

/** หมวดของรายวิชาเพิ่มเติมกลุ่ม 2 */
export const EXT_ELECTIVE_GROUPS = ["ก", "ข", "ค"] as const;
export type ExtElectiveGroup = (typeof EXT_ELECTIVE_GROUPS)[number];
export const EXT_ELECTIVE_GROUP_LABELS: Record<ExtElectiveGroup, string> = {
  ก: "หมวด ก คณิตศาสตร์ วิทยาศาสตร์และเทคโนโลยี",
  ข: "หมวด ข ภาษาศาสตร์",
  ค: "หมวด ค สังคมศึกษาฯ สุขศึกษาฯ ศิลปะ การงานอาชีพ",
};

export const EXT_LEARNING_AREAS = ["thai", "math", "science", "social", "health_pe", "arts", "career", "foreign"] as const;
export type ExtLearningArea = (typeof EXT_LEARNING_AREAS)[number];
export const EXT_LEARNING_AREA_LABELS: Record<ExtLearningArea, string> = {
  thai: "ภาษาไทย",
  math: "คณิตศาสตร์",
  science: "วิทยาศาสตร์และเทคโนโลยี",
  social: "สังคมศึกษา ศาสนา และวัฒนธรรม",
  health_pe: "สุขศึกษาและพลศึกษา",
  arts: "ศิลปะ",
  career: "การงานอาชีพ",
  foreign: "ภาษาต่างประเทศ",
};

/** สาขาของวิชาวิทยาศาสตร์ ม.ปลาย */
export const EXT_SCIENCE_BRANCHES = ["physics", "chemistry", "biology", "technology"] as const;
export type ExtScienceBranch = (typeof EXT_SCIENCE_BRANCHES)[number];
export const EXT_SCIENCE_BRANCH_LABELS: Record<ExtScienceBranch, string> = { physics: "ฟิสิกส์", chemistry: "เคมี", biology: "ชีววิทยา", technology: "เทคโนโลยี" };

export const EXT_OUTCOME_KIND_LABELS = { heading: "หัวข้อ", subheading: "หัวข้อย่อย", item: "ข้อ", sub: "ข้อย่อย", note: "หมายเหตุ" } as const;
export type ExtOutcomeKind = keyof typeof EXT_OUTCOME_KIND_LABELS;
export const EXT_OUTCOME_KINDS = Object.keys(EXT_OUTCOME_KIND_LABELS) as [ExtOutcomeKind, ...ExtOutcomeKind[]];

export const EXT_STRUCTURE_ITEM_KIND_LABELS = { course: "รายวิชา", elective_slot: "ช่องวิชาเลือก", choice: "ช่องเลือกหนึ่งวิชา", activity: "กิจกรรมพัฒนาผู้เรียน" } as const;
export type ExtStructureItemKind = keyof typeof EXT_STRUCTURE_ITEM_KIND_LABELS;

export type ExtCurriculum = {
  id: string;
  code: string;
  name: string;
  level: OpenValue<ExtCurriculumLevel>;
  /** ปีที่เริ่มใช้ (พ.ศ.) */
  start_year: number;
  /** ชั้นที่เล่มนี้ครอบคลุม */
  grades: number[];
  published_at: string | null;
};
export type ExtCurriculumList = { items: ExtCurriculum[] };

export type ExtCourse = {
  id: string;
  curriculum_id: string;
  owner: OpenValue<ExtCourseOwner>;
  /** วิชาของโรงเรียน = รหัสโรงเรียน · วิชากลาง = null */
  school_id: string | null;
  code: string;
  name_th: string;
  name_en: string | null;
  code_en: string | null;
  /** ทศนิยมหนึ่งตำแหน่ง เช่น 1.5 */
  credits: number;
  periods_per_week: number | null;
  category: OpenValue<ExtCourseCategory>;
  elective_group: OpenValue<ExtElectiveGroup> | null;
  learning_area: OpenValue<ExtLearningArea>;
  /** สาขาของวิชาวิทย์ ม.ปลาย วิชาอื่น = null */
  science_branch: OpenValue<ExtScienceBranch> | null;
  updated_at: string;
};
/** ตัวชี้วัดหรือผลการเรียนรู้หนึ่งแถว id ถาวร (ไม่เปลี่ยนเมื่อแก้ข้อความหรือสลับลำดับ) */
export type ExtCourseOutcome = {
  id: string;
  kind: OpenValue<ExtOutcomeKind>;
  text: string;
  /** เลขข้อของ kind item นับใหม่ทุกหัวข้อ · kind อื่น = null */
  number: number | null;
};
export type ExtCourseDetail = ExtCourse & {
  /** คำอธิบายรายวิชา null = ยังไม่มี */
  description: string | null;
  /** ตัวชี้วัด / ผลการเรียนรู้รายข้อ ตามลำดับ */
  outcomes: ExtCourseOutcome[];
};
export type ExtCoursePage = Page<ExtCourse>;

export type ExtStructureCourse = { id: string; code: string; code_en: string | null; name_th: string; name_en: string | null; owner: OpenValue<ExtCourseOwner>; archived: boolean };
/** หนึ่งแถวของโครงสร้างหลักสูตร (รายชั้นรายภาค) */
export type ExtStructureItem = {
  id: string;
  curriculum_id: string;
  owner: OpenValue<ExtCourseOwner>;
  school_id: string | null;
  grade: number;
  term: number;
  kind: OpenValue<ExtStructureItemKind>;
  category: OpenValue<ExtCourseCategory> | null;
  /** ชนิด course เท่านั้น */
  course: ExtStructureCourse | null;
  label: string | null;
  activity_group: string | null;
  /** ชนิด choice เท่านั้น */
  choices: ExtStructureCourse[];
  credits: number | null;
  hours: number | null;
  outside_timetable: boolean;
  sort_order: number;
};
export type ExtStructure = { curriculum_id: string; school_id: string | null; items: ExtStructureItem[] };

/** รายวิชาของเล่มหนึ่ง (ต้องส่ง curriculum_id) เล่มไม่พบหรือยังไม่เผยแพร่ = curriculum_not_found */
export const ext_courses_query_schema = z.strictObject({
  ...ext_page_schema.shape,
  curriculum_id: z.uuid(),
  school_id: school_id_schema.optional(),
  owner: z.enum(EXT_COURSE_OWNERS).optional(),
});
export type ExtCoursesQueryInput = z.input<typeof ext_courses_query_schema>;

const course_fields = {
  /** รหัสวิชาแบบไทย: พยัญชนะ 1-2 ตัวตามด้วยเลข 5 หลัก เช่น ว20201 */
  code: z.string().trim().regex(/^[ก-ฮ]{1,2}\d{5}$/, "รหัสวิชาเป็นพยัญชนะไทยตามด้วยเลข 5 หลัก เช่น ว20201"),
  name_th: z.string().trim().min(1, "ต้องใส่ชื่อวิชา").max(200),
  name_en: optional_text(200),
  /** ตัวพิมพ์ใหญ่ 2-4 ตัวตามด้วยเลข 5 หลัก เช่น ST20201 */
  code_en: z.string().trim().regex(/^[A-Z]{2,4}\d{5}$/, "รหัสภาษาอังกฤษเป็นตัวพิมพ์ใหญ่ตามด้วยเลข 5 หลัก เช่น ST20201").nullable().optional(),
  credits: z.number().min(0).max(20).multipleOf(0.5, "หน่วยกิตเป็นทวีคูณของ 0.5"),
  periods_per_week: z.number().int().min(0).max(40).nullable().optional(),
  category: z.enum(EXT_COURSE_CATEGORIES),
  /** รายวิชาเพิ่มเติมกลุ่ม 2 ต้องระบุหมวด ประเภทอื่นต้องไม่มี */
  elective_group: z.enum(EXT_ELECTIVE_GROUPS).nullable().optional(),
  learning_area: z.enum(EXT_LEARNING_AREAS),
  /** เฉพาะวิชาวิทย์ ม.ปลาย ไม่ส่งตอนเพิ่ม = Data Center เดาจากรหัสวิชา */
  science_branch: z.enum(EXT_SCIENCE_BRANCHES).nullable().optional(),
  description: optional_text(5000),
  /** ตัวชี้วัด / ผลการเรียนรู้รายข้อตามลำดับ แทนทั้งชุด · id ที่ส่งต้องเป็นของวิชานี้ (ไม่ส่ง id = ข้อใหม่) */
  outcome_items: z
    .array(z.strictObject({ id: z.uuid().optional(), kind: z.enum(EXT_OUTCOME_KINDS), text: z.string().trim().min(1).max(600) }))
    .max(100)
    .optional(),
};

/** เพิ่มรายวิชาของโรงเรียน (เป็นวิชาของโรงเรียนเสมอ สร้างวิชากลางไม่ได้) */
export const ext_course_create_schema = z.strictObject({ curriculum_id: z.uuid(), school_id: school_id_schema.optional(), ...course_fields });
export type ExtCourseCreateInput = z.input<typeof ext_course_create_schema>;

/** แก้รายวิชาของโรงเรียน: ส่งเฉพาะช่องที่เปลี่ยน ถ้าส่ง category ต้องส่ง elective_group ให้เข้ากัน */
export const ext_course_update_schema = z
  .strictObject({
    ...course_fields,
    code: course_fields.code.optional(),
    name_th: course_fields.name_th.optional(),
    credits: course_fields.credits.optional(),
    category: course_fields.category.optional(),
    learning_area: course_fields.learning_area.optional(),
  })
  .refine(notEmpty, NOTHING_TO_UPDATE);
export type ExtCourseUpdateInput = z.input<typeof ext_course_update_schema>;

/* ---------------------------------------------------------------- ตารางสอบ (exam_schedules) */

export const EXT_EXAM_TYPES = ["midterm", "final"] as const;
export type ExtExamType = (typeof EXT_EXAM_TYPES)[number];
export const EXT_EXAM_TYPE_LABELS: Record<ExtExamType, string> = { midterm: "กลางภาค", final: "ปลายภาค" };
/** เวลาที่ใช้สอบที่เลือกได้ (นาที) */
export const EXT_EXAM_DURATIONS = [60, 80, 90, 100, 120] as const;

export type ExtExamItem = {
  /** id ของแถวที่โรงเรียนเพิ่มเอง (ใช้กับการแก้และลบ) ตารางกลาง = null */
  id: string | null;
  /** central = ตารางกลางของกลุ่ม · school = วิชาที่โรงเรียนเพิ่มเอง */
  scope: OpenValue<"central" | "school">;
  /** scope school เท่านั้น */
  school_id: string | null;
  exam_type: OpenValue<ExtExamType>;
  course: { id: string; code: string; name_th: string; level: OpenValue<ExtCurriculumLevel> };
  /** ชั้นที่สอบ ม.1-6 */
  grades: number[];
  /** YYYY-MM-DD null = ยังไม่ตั้ง */
  exam_date: string | null;
  /** HH:MM เวลาไทย */
  start_time: string | null;
  duration_minutes: number | null;
  updated_at: string | null;
};
export type ExtExamSchedule = { academic_year: number; term: number; items: ExtExamItem[] };

const exam_term_schema = z.coerce.number().int().min(1).max(2);
export const ext_exam_query_schema = z.strictObject({ academic_year: academic_year_schema, term: exam_term_schema, school_id: school_id_schema.optional() });
export type ExtExamQueryInput = z.input<typeof ext_exam_query_schema>;

const exam_item_fields = {
  grades: z
    .array(z.number().int().min(1).max(6))
    .min(1, "เลือกชั้นที่สอบอย่างน้อย 1 ชั้น")
    .max(6)
    .refine((grades) => new Set(grades).size === grades.length, "มีชั้นซ้ำ"),
  duration_minutes: z
    .number()
    .int()
    .refine((value) => (EXT_EXAM_DURATIONS as readonly number[]).includes(value), `เวลาที่ใช้สอบเลือกได้ ${EXT_EXAM_DURATIONS.join(", ")} นาที`),
  exam_date: date_schema.nullable(),
  start_time: time_schema.nullable(),
};
const examDateWithTime = (item: { exam_date: string | null; start_time: string | null }) => (item.exam_date === null) === (item.start_time === null);
const EXAM_DATE_WITH_TIME = { message: "ต้องใส่วันสอบและเวลาเริ่มให้ครบ หรือเว้นทั้งคู่", path: ["exam_date"] };

/** เพิ่มวิชาสอบของโรงเรียน (course_id = id ของ ExtCourse) ปีและภาคอยู่ใน body */
export const ext_exam_item_create_schema = z
  .strictObject({
    academic_year: z.number().int().min(2500).max(2700),
    term: z.union([z.literal(1), z.literal(2)]),
    school_id: school_id_schema.optional(),
    exam_type: z.enum(EXT_EXAM_TYPES),
    course_id: z.uuid(),
    ...exam_item_fields,
  })
  .refine(examDateWithTime, EXAM_DATE_WITH_TIME);
export type ExtExamItemCreateInput = z.input<typeof ext_exam_item_create_schema>;

/** แก้วิชาสอบของโรงเรียน: ส่งครบทั้งสี่ช่อง (ชั้น เวลาที่ใช้สอบ วัน เวลาเริ่ม) */
export const ext_exam_item_update_schema = z.strictObject(exam_item_fields).refine(examDateWithTime, EXAM_DATE_WITH_TIME);
export type ExtExamItemUpdateInput = z.input<typeof ext_exam_item_update_schema>;

/* ---------------------------------------------------------------- ตารางสอน (timetable) */

export type ExtTimetablePeriod = { id: string; number: number; label: string | null; starts_at: string; ends_at: string; part: OpenValue<ExtDayPart> };

/** หนึ่งคาบของหนึ่งกลุ่มเรียน กรองตารางของครูด้วย teacher_ids และของห้องด้วย room_unit_id เอง */
export type ExtTimetableEntry = {
  /** ตรงกับ id ของกลุ่มเรียนใน ExtOffering.sections */
  section_id: string;
  /** 1 = จันทร์ ... 7 = อาทิตย์ */
  day_of_week: number;
  period_id: string;
  /** รหัสวิชา (กิจกรรม = null) */
  course_code: string | null;
  /** ชื่อวิชาหรือชื่อกิจกรรม */
  title: string;
  section_name: string;
  /** ห้องเรียนของกลุ่ม (กลุ่มที่ไม่ผูกห้อง เช่น วิชาเลือก = null) */
  room_unit_id: string | null;
  room_name: string | null;
  /** ครูของคาบนี้ (แบ่งสอน = ครูของคาบ ไม่ใช่ครูทุกคนของกลุ่ม) รหัสและชื่อ ลำดับตรงกัน */
  teacher_ids: string[];
  teachers: string[];
  venue_id: string | null;
  venue_name: string | null;
};
export type ExtTimetable = {
  term_id: string;
  school_id: string;
  /** null = ยังไม่ประกาศ (entries ว่าง) */
  published_at: string | null;
  /** คาบเรียนของภาค (ไม่รวมช่วงพัก) */
  periods: ExtTimetablePeriod[];
  entries: ExtTimetableEntry[];
};

/* ---------------------------------------------------------------- รายวิชาที่เปิดสอน (offerings) */

export const EXT_SECTION_KIND_LABELS = { room: "ทั้งห้อง", group: "กลุ่มเลือก" } as const;
export type ExtSectionKind = keyof typeof EXT_SECTION_KIND_LABELS;
export const EXT_TEACHER_ROLE_LABELS = { main: "ผู้สอนหลัก", co: "ผู้สอนร่วม" } as const;
export type ExtTeacherRole = keyof typeof EXT_TEACHER_ROLE_LABELS;

/** ชนิดกิจกรรมพัฒนาผู้เรียนที่เปิดสอน */
export const EXT_ACTIVITY_KIND_LABELS = {
  guidance: "แนะแนว",
  learning_dev: "พัฒนาการเรียนรู้",
  club: "ชุมนุม",
  scout: "ลูกเสือ เนตรนารี ยุวกาชาด",
  rotc: "นักศึกษาวิชาทหาร",
  citizenship: "กิจกรรมพัฒนาจิตสำนึกความเป็นไทยและประชาธิปไตย",
} as const;
export type ExtActivityKind = keyof typeof EXT_ACTIVITY_KIND_LABELS;

export type ExtOfferingSection = {
  /** ตรงกับ section_id ของตารางสอน */
  id: string;
  name: string;
  kind: OpenValue<ExtSectionKind>;
  room_unit_id: string | null;
  target_grades: number[];
  venue_id: string | null;
  teachers: (ExtPersonRef & { role: OpenValue<ExtTeacherRole> })[];
  /** นักเรียนที่ยังเรียนอยู่ในกลุ่ม (ไม่มีรายชื่อ) */
  student_count: number;
};
export type ExtOffering = {
  id: string;
  /** รายวิชาในคลัง (กิจกรรม = null) */
  course: {
    id: string;
    code: string;
    name_th: string;
    name_en: string | null;
    credits: number;
    category: OpenValue<ExtCourseCategory>;
    learning_area: OpenValue<ExtLearningArea>;
    owner: OpenValue<ExtCourseOwner>;
  } | null;
  /** ชนิดกิจกรรม (รายวิชา = null) */
  activity_kind: OpenValue<ExtActivityKind> | null;
  /** ชื่อวิชาหรือชื่อกิจกรรม */
  title: string;
  department_unit_id: string | null;
  department_name: string | null;
  sections: ExtOfferingSection[];
};
export type ExtOfferingList = { term_id: string; school_id: string; items: ExtOffering[] };

/* ---------------------------------------------------------------- กิจกรรมของโรงเรียน (activity_events) */

export const EXT_ACTIVITY_EVENT_STATUSES = ["planned", "held", "cancelled"] as const;
export type ExtActivityEventStatus = (typeof EXT_ACTIVITY_EVENT_STATUSES)[number];
export const EXT_ACTIVITY_EVENT_STATUS_LABELS: Record<ExtActivityEventStatus, string> = { planned: "วางแผนไว้", held: "จัดแล้ว", cancelled: "ยกเลิก" };

export type ExtActivityEvent = {
  id: string;
  school_id: string;
  term_id: string;
  academic_year: number;
  title: string;
  status: OpenValue<ExtActivityEventStatus>;
  starts_on: string;
  ends_on: string;
  place: string | null;
  speaker: string | null;
  organizer: string | null;
  target_grades: number[];
  /** เกณฑ์ที่ครั้งนี้นับให้ และจำนวนชั่วโมง */
  criteria: { code: string; hours: number }[];
  /** จำนวนคนที่มีชื่อ และที่เข้าร่วม (ไม่มีรายชื่อ) */
  participant_count: number;
  attended_count: number;
};
export type ExtActivityEventList = { school_id: string; academic_year: number; items: ExtActivityEvent[] };

/** ครั้งกิจกรรมของปีการศึกษา (ต้องส่ง academic_year) */
export const ext_activity_query_schema = z.strictObject({
  school_id: school_id_schema.optional(),
  academic_year: academic_year_schema,
  term_id: z.uuid().optional(),
  status: z.enum(EXT_ACTIVITY_EVENT_STATUSES).optional(),
});
export type ExtActivityQueryInput = z.input<typeof ext_activity_query_schema>;

/* ---------------------------------------------------------------- โครงสร้างโรงเรียน (org_units) */

export const EXT_ORG_UNIT_KINDS = ["work_group", "department", "grade", "room", "dormitory"] as const;
export type ExtOrgUnitKind = (typeof EXT_ORG_UNIT_KINDS)[number];
export const EXT_ORG_UNIT_KIND_LABELS: Record<ExtOrgUnitKind, string> = {
  work_group: "กลุ่มงาน",
  department: "กลุ่มสาระการเรียนรู้",
  grade: "ระดับชั้น",
  room: "ห้อง",
  dormitory: "หอพัก",
};

/** หน่วยงานของโรงเรียนที่ยังใช้อยู่ id ตรงกับ unit_id / room_unit_id / department_unit_id ของชุดอื่น */
export type ExtOrgUnit = { id: string; school_id: string; kind: OpenValue<ExtOrgUnitKind>; name: string; parent_id: string | null; sort_order: number };
export type ExtOrgUnitList = { school_id: string; items: ExtOrgUnit[] };

export const ext_org_units_query_schema = z.strictObject({ school_id: school_id_schema.optional(), kind: z.enum(EXT_ORG_UNIT_KINDS).optional() });
export type ExtOrgUnitsQueryInput = z.input<typeof ext_org_units_query_schema>;

/* ---------------------------------------------------------------- ตำแหน่งและงานที่รับผิดชอบ (assignments) */

/** งานของโรงเรียนที่มอบให้บุคลากรได้ */
export const EXT_WORK_LABELS = {
  registry: "งานทะเบียน",
  personnel: "งานบุคคล",
  curriculum: "งานหลักสูตร",
  assessment: "งานวัดผล",
  activities: "งานกิจกรรมพัฒนาผู้เรียน",
  timetable: "งานตารางสอน",
  calendar: "งานปฏิทินโรงเรียน",
  student_project: "งานโครงงานนักเรียน",
  student_care: "งานระบบดูแลช่วยเหลือนักเรียน",
} as const;
export type ExtWorkCode = keyof typeof EXT_WORK_LABELS;

/** ระดับในงาน เรียงจากมากไปน้อย */
export const EXT_WORK_LEVEL_LABELS = { admin: "ผู้ดูแลงาน", operator: "ผู้ปฏิบัติงาน", viewer: "ผู้ดูข้อมูล" } as const;
export type ExtWorkLevel = keyof typeof EXT_WORK_LEVEL_LABELS;

type ExtHolder = { user_id: string; sub: string | null; name: string; school_id: string };

/** ตำแหน่งที่มีผลวันนี้ของบุคลากรที่มีบัญชีแล้ว ชื่อตำแหน่ง: extValueLabel(EXT_POSITION_LABELS, position) */
export type ExtPosition = ExtHolder & {
  position: OpenValue<ExtPositionCode>;
  /** หน่วยงานของตำแหน่ง (เช่น ห้องของครูที่ปรึกษา กลุ่มสาระของหัวหน้ากลุ่มสาระ) */
  unit_id: string | null;
  /** รักษาการ */
  acting: boolean;
  starts_on: string;
  ends_on: string | null;
};
export type ExtPositionList = { school_id: string; items: ExtPosition[] };

/** งานที่ได้รับมอบที่มีผลวันนี้ ชื่องาน: extValueLabel(EXT_WORK_LABELS, work) */
export type ExtWork = ExtHolder & { work: OpenValue<ExtWorkCode>; level: OpenValue<ExtWorkLevel>; is_head: boolean; starts_on: string; ends_on: string | null };
export type ExtWorkList = { school_id: string; items: ExtWork[] };

const code_filter = z.string().trim().min(1).max(60);
/** position = รหัสตำแหน่ง (EXT_POSITION_CODES) */
export const ext_positions_query_schema = z.strictObject({ school_id: school_id_schema.optional(), position: code_filter.optional(), user_id: z.uuid().optional() });
export type ExtPositionsQueryInput = z.input<typeof ext_positions_query_schema>;
/** work = รหัสงาน (key ของ EXT_WORK_LABELS) */
export const ext_works_query_schema = z.strictObject({ school_id: school_id_schema.optional(), work: code_filter.optional(), user_id: z.uuid().optional() });
export type ExtWorksQueryInput = z.input<typeof ext_works_query_schema>;

/** ชื่อไทยของตำแหน่ง (ค่าที่ยังไม่รู้จักคืนค่าดิบ) */
export function extPositionLabel(position: string): string {
  return Object.hasOwn(EXT_POSITION_LABELS, position) ? EXT_POSITION_LABELS[position as ExtPositionCode] : position;
}

/* ---------------------------------------------------------------- ใบอนุญาตประกอบวิชาชีพ (licenses) */

export const EXT_LICENSE_SOURCE_LABELS = { ksp: "คุรุสภา", manual: "กรอกเอง" } as const;
export type ExtLicenseSource = keyof typeof EXT_LICENSE_SOURCE_LABELS;

export type ExtLicense = {
  source: OpenValue<ExtLicenseSource>;
  name: string;
  subject: string;
  number: string;
  issued_on: string | null;
  expires_on: string | null;
  /** รหัสสถานะ และข้อความสถานะที่แสดงได้ทันที */
  status: string;
  status_text: string;
};
/** หนึ่งคนพร้อมใบอนุญาตทั้งหมด (คนที่ยังไม่มีใบ = licenses ว่าง) */
export type ExtLicensePerson = ExtHolder & { licenses: ExtLicense[] };
export type ExtLicensePage = Page<ExtLicensePerson>;

export const ext_licenses_query_schema = z.strictObject({ ...ext_page_schema.shape, school_id: school_id_schema.optional(), user_id: z.uuid().optional() });
export type ExtLicensesQueryInput = z.input<typeof ext_licenses_query_schema>;

/* ---------------------------------------------------------------- การลาของบุคลากร (leave) */

export const EXT_LEAVE_TYPE_LABELS = {
  sick: "ลาป่วย",
  maternity: "ลาคลอดบุตร",
  spouse_delivery: "ลาไปช่วยเหลือภริยาที่คลอดบุตร",
  personal: "ลากิจส่วนตัว",
  vacation: "ลาพักผ่อน",
  ordination: "ลาอุปสมบท หรือลาไปประกอบพิธีฮัจย์",
  military: "ลาเข้ารับการตรวจเลือก หรือเข้ารับการเตรียมพล",
  study: "ลาไปศึกษา ฝึกอบรม ปฏิบัติการวิจัย หรือดูงาน",
  international_org: "ลาไปปฏิบัติงานในองค์การระหว่างประเทศ",
  spouse_follow: "ลาติดตามคู่สมรส",
  rehabilitation: "ลาไปฟื้นฟูสมรรถภาพด้านอาชีพ",
  other: "ลาอื่น ๆ",
} as const;
export type ExtLeaveType = keyof typeof EXT_LEAVE_TYPE_LABELS;
export const EXT_LEAVE_TYPES = Object.keys(EXT_LEAVE_TYPE_LABELS) as [ExtLeaveType, ...ExtLeaveType[]];

export const EXT_LEAVE_STATUSES = ["pending_verifier", "pending_deputy", "pending_director", "approved", "rejected", "other", "returned", "cancelled"] as const;
export type ExtLeaveStatus = (typeof EXT_LEAVE_STATUSES)[number];
export const EXT_LEAVE_STATUS_LABELS: Record<ExtLeaveStatus, string> = {
  pending_verifier: "รอผู้ตรวจสอบ",
  pending_deputy: "รอรองผู้อำนวยการ",
  pending_director: "รอผู้อำนวยการ",
  approved: "อนุญาต",
  rejected: "ไม่อนุญาต",
  other: "ผู้อำนวยการมีความเห็นอื่น",
  returned: "ส่งกลับให้แก้",
  cancelled: "ยกเลิกแล้ว",
};

export const EXT_LEAVE_DAY_PERIOD_LABELS = { full: "เต็มวัน", morning: "ครึ่งเช้า", afternoon: "ครึ่งบ่าย" } as const;
export type ExtLeaveDayPeriod = keyof typeof EXT_LEAVE_DAY_PERIOD_LABELS;
export const EXT_LEAVE_SOURCE_LABELS = { system: "ยื่นในระบบ", paper: "ใบลากระดาษ" } as const;
export type ExtLeaveSource = keyof typeof EXT_LEAVE_SOURCE_LABELS;

/**
 * ใบลาหนึ่งใบ: id, school_id, user_id, sub มีเสมอ ช่องอื่นมีเฉพาะกลุ่มช่องที่ระบบนี้ได้รับ (EXT_FIELDS.leave ไม่ได้รับ = ไม่มี key)
 * leave_type และ reason เป็นข้อมูลอ่อนไหว (บอกเรื่องสุขภาพและครอบครัวได้) ห้ามเก็บ ห้าม log
 */
export type ExtLeaveRequest = {
  id: string;
  school_id: string;
  /** ผู้ลา (users.id ของ Data Center) */
  user_id: string;
  sub: string | null;
  // period
  start_date?: string;
  end_date?: string;
  day_period?: OpenValue<ExtLeaveDayPeriod>;
  total_days?: number;
  // requester
  name?: string;
  /** ตำแหน่งหลักที่มีผลของผู้ลา (ข้อความ) */
  position?: string | null;
  // status
  status?: OpenValue<ExtLeaveStatus>;
  source?: OpenValue<ExtLeaveSource>;
  submitted_at?: string;
  decided_at?: string | null;
  // contact
  contact_address?: string | null;
  contact_phone?: string | null;
  leave_type?: OpenValue<ExtLeaveType>;
  reason?: string;
};
export type ExtLeavePage = Page<ExtLeaveRequest>;

/**
 * ใบลาที่ทับช่วง from-to (ไม่เกิน EXT_MAX_RANGE_DAYS วัน) เรียงวันเริ่มลาใหม่ก่อน
 * ไม่ส่ง status = เฉพาะใบที่อนุญาตแล้ว (ใช้ได้เสมอ) · ส่ง status (รวม all = ทุกสถานะ) ต้องได้รับกลุ่มช่อง status
 * กรอง leave_type ต้องได้รับกลุ่มช่อง leave_type (ไม่ได้รับ = core_field_not_granted)
 */
export const ext_leave_query_schema = rangeRules(
  z.strictObject({
    ...ext_page_schema.shape,
    from: date_schema,
    to: date_schema,
    school_id: school_id_schema.optional(),
    user_id: z.uuid().optional(),
    status: z.enum([...EXT_LEAVE_STATUSES, "all"]).optional(),
    leave_type: z.enum(EXT_LEAVE_TYPES).optional(),
  }),
);
export type ExtLeaveQueryInput = z.input<typeof ext_leave_query_schema>;

/* ---------------------------------------------------------------- ผลการเรียน และเวลาเรียน (ชุดอ่อนไหว ห้ามเก็บ ห้าม log) */

/** จำนวนนักเรียนต่อหน้าสูงสุดของ /attendance (Data Center คิดสรุปรายคน หนักกว่าชุดอื่น) */
export const EXT_ATTENDANCE_PAGE_MAX = 100;

/** ชุดรายภาคที่หนึ่งรายการ = นักเรียนหนึ่งคน: ไม่ส่ง term_id = ภาคปัจจุบัน · กรองรายคนด้วย user_id */
export const ext_student_term_query_schema = z.strictObject({
  ...ext_page_schema.shape,
  school_id: school_id_schema.optional(),
  term_id: z.uuid().optional(),
  user_id: z.uuid().optional(),
});
export type ExtStudentTermQueryInput = z.input<typeof ext_student_term_query_schema>;

export const ext_attendance_query_schema = z.strictObject({
  ...ext_student_term_query_schema.shape,
  page_size: z.coerce.number().int().min(1).max(EXT_ATTENDANCE_PAGE_MAX).default(EXT_PAGE_SIZE_DEFAULT),
});
export type ExtAttendanceQueryInput = z.input<typeof ext_attendance_query_schema>;

/** ช่องระบุตัวนักเรียน (ไม่มีชื่อ: จับคู่กับทะเบียนนักเรียนด้วย user_id หรือ sub) */
type ExtStudentKey = { user_id: string; sub: string | null; student_code: string | null; grade: number | null; room: string | null; class_number: number | null };

/** ผลรายวิชา: เกรด 4 ถึง 0 · ร มส · ผลกิจกรรม ผ มผ */
export const EXT_RESULT_VALUES = ["4", "3.5", "3", "2.5", "2", "1.5", "1", "0", "ร", "มส", "ผ", "มผ"] as const;
export type ExtResultValue = (typeof EXT_RESULT_VALUES)[number];

export type ExtGradeCourse = {
  course_code: string;
  course_name: string;
  credits: number;
  category: OpenValue<ExtCourseCategory> | null;
  /** ผลที่ใช้จริง (หลังแก้ตัว) null = ยังไม่มีผล */
  result: OpenValue<ExtResultValue> | null;
};
export type ExtStudentGrades = ExtStudentKey & {
  /** เกรดเฉลี่ยของภาค null = คิดไม่ได้ (ใช้ค่านี้ ห้ามคิดเกรดเฉลี่ยเอง) */
  gpa: number | null;
  credits_registered: number;
  credits_earned: number;
  courses: ExtGradeCourse[];
  activities: { activity_kind: OpenValue<ExtActivityKind>; result: OpenValue<ExtResultValue> | null }[];
};
export type ExtGradePage = Page<ExtStudentGrades> & {
  term_id: string;
  school_id: string;
  academic_year: number;
  term: number;
  /** ประกาศผลแล้วหรือยัง false = items ว่าง (Data Center ไม่ส่งผลของภาคที่ยังไม่ประกาศ) */
  published: boolean;
};

export type ExtPresence = {
  /** คาบหรือรอบที่บันทึกแล้วขณะนักเรียนอยู่ในกลุ่ม */
  held: number;
  /** held - ลา - ขาด */
  attended: number;
  counts: { late: number; leave: number; absent: number; activity: number };
  /** ร้อยละ attended / held ทศนิยมหนึ่งตำแหน่ง (held 0 = null) ใช้ค่านี้ ห้ามคิดร้อยละเอง */
  percent: number | null;
};
export type ExtStudentAttendance = ExtStudentKey & {
  homeroom: ExtPresence;
  subjects: (ExtPresence & { section_id: string; course_code: string | null; title: string })[];
};
export type ExtAttendancePage = Page<ExtStudentAttendance> & { term_id: string; school_id: string; academic_year: number; term: number };

/* ---------------------------------------------------------------- โครงงานนักเรียน (projects) */

export const EXT_PROJECT_LEVELS = EXT_CURRICULUM_LEVELS;
export type ExtProjectLevel = ExtCurriculumLevel;
export const EXT_PROJECT_LEVEL_LABELS: Record<ExtProjectLevel, string> = { lower: "ม.ต้น", upper: "ม.ปลาย" };

export const EXT_PROJECT_BRANCH_LABELS = {
  math: "คณิตศาสตร์",
  physics: "ฟิสิกส์",
  chemistry: "เคมี",
  biology: "ชีววิทยา",
  astronomy: "ดาราศาสตร์",
  innovation: "นวัตกรรม",
  computer: "คอมพิวเตอร์",
} as const;
export type ExtProjectBranch = keyof typeof EXT_PROJECT_BRANCH_LABELS;

export const EXT_PROJECT_STATUSES = ["active", "cancelled"] as const;
export type ExtProjectStatus = (typeof EXT_PROJECT_STATUSES)[number];
export const EXT_PROJECT_STATUS_LABELS: Record<ExtProjectStatus, string> = { active: "ดำเนินการอยู่", cancelled: "ยกเลิกแล้ว" };

/** รุ่นโครงงานของโรงเรียน */
export type ExtProjectCohort = { id: string; school_id: string; level: OpenValue<ExtProjectLevel>; name: string; project_count: number };
export type ExtProjectCohortList = { school_id: string; items: ExtProjectCohort[] };

/** โครงงานที่ขึ้นทะเบียนแล้ว (ไม่มีคำขอ คะแนน เกณฑ์ หรือกรรมการ) */
export type ExtProject = {
  id: string;
  school_id: string;
  cohort_id: string;
  cohort_name: string;
  level: OpenValue<ExtProjectLevel>;
  code: string;
  branch: OpenValue<ExtProjectBranch>;
  title_th: string;
  title_en: string | null;
  status: OpenValue<ExtProjectStatus>;
  members: ExtPersonRef[];
  advisors: ExtPersonRef[];
  /** ที่ปรึกษาพิเศษจากภายนอก (ไม่มีบัญชี) */
  special_advisors: { name: string; affiliation: string | null }[];
  registered_at: string;
};
export type ExtProjectList = { school_id: string; cohort_id: string; items: ExtProject[] };

export const ext_project_cohorts_query_schema = z.strictObject({ school_id: school_id_schema.optional(), level: z.enum(EXT_PROJECT_LEVELS).optional() });
export type ExtProjectCohortsQueryInput = z.input<typeof ext_project_cohorts_query_schema>;

/** โครงงานของรุ่นหนึ่ง (ต้องส่ง cohort_id จาก ExtProjectCohort) */
export const ext_projects_query_schema = z.strictObject({ school_id: school_id_schema.optional(), cohort_id: z.uuid(), status: z.enum(EXT_PROJECT_STATUSES).optional() });
export type ExtProjectsQueryInput = z.input<typeof ext_projects_query_schema>;
