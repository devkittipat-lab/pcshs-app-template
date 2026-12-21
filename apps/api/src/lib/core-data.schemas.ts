import { z } from "zod";
import {
  DATA_LEVELS,
  EXT_DATASET_CODES,
  extFieldGroup,
  isExtDatasetCode,
  type ExtActivityEventList,
  type ExtAttendancePage,
  type ExtCalendarEvent,
  type ExtCalendarList,
  type ExtClassroomList,
  type ExtClientInfo,
  type ExtCoursePage,
  type ExtCourseDetail,
  type ExtCurriculumList,
  type ExtExamItem,
  type ExtExamSchedule,
  type ExtFieldCode,
  type ExtGradePage,
  type ExtLeavePage,
  type ExtLicensePage,
  type ExtOfferingList,
  type ExtOrgUnitList,
  type ExtPeriodList,
  type ExtPersonnel,
  type ExtPersonnelPage,
  type ExtPositionList,
  type ExtProjectCohortList,
  type ExtProjectList,
  type ExtSchool,
  type ExtSchoolList,
  type ExtStructure,
  type ExtStudent,
  type ExtStudentPage,
  type ExtTermList,
  type ExtTimetable,
  type ExtVenue,
  type ExtVenueList,
  type ExtWorkList,
  type PersonDegree,
  type PersonFamily,
  type PersonFamilyMember,
  type SsoGrant,
} from "@pcshs/shared";

/**
 * zod schema ตรวจรูปคำตอบของ API ข้อมูลของ PCSHS Data Center (ไม่ไว้ใจรูปจากภายนอก CONVENTIONS 2.5)
 * ใช้โดย lib/core-data.ts เท่านั้น ไฟล์นี้ไม่แตะ env หรือเครือข่าย
 *
 * ทุก schema ประกาศชนิดกำกับ z.ZodType<ชนิดจาก @pcshs/shared> ถ้าสัญญาเปลี่ยนแล้ว schema ไม่ตรง typecheck จะไม่ผ่าน
 * กติการ่วม
 *   - ค่าชุดที่ชนิดเป็น OpenValue<...> ใช้ z.string() (ค่าใหม่ของ Data Center ต้องไม่ทำให้คำตอบทั้งก้อนใช้ไม่ได้)
 *   - วันที่และเวลารับข้อความใดก็ได้ ไม่ตรวจรูปแบบ
 *   - z.object ธรรมดา: key ที่แอปนี้ยังไม่รู้จักถูกตัดทิ้ง (ไม่ใช้ strict) key ที่มีต้องตรงชนิดของ JSON
 *   - ช่องของคนและใบลา: key ที่ไม่ได้รับ (ไม่ได้กลุ่มช่อง) ไม่มีในคำตอบ จึงเป็น optional
 */

/* ---------------------------------------------------------------- ตัวช่วย */

const count = z.number().int().min(0);
const text = z.string();
const text_or_null = z.string().nullable();
const number_list = z.array(z.number());

/** คำตอบแบ่งหน้าของ Data Center */
function pageSchema<T>(item: z.ZodType<T>) {
  return z.object({ items: z.array(item), page: count, page_size: count, total: count, total_pages: count });
}

const person_ref_schema = z.object({ user_id: text, name: text });

/** คนที่ถือตำแหน่งหรืองาน ใบอนุญาต (ExtHolder ใน shared) */
const holder_shape = { user_id: text, sub: text_or_null, name: text, school_id: text };

/* ---------------------------------------------------------------- ระบบนี้ (GET /me) และโรงเรียน */

/**
 * ชุดข้อมูลที่ได้รับ: ระดับที่แอปนี้ยังไม่รู้จักข้ามทั้งรายการ กลุ่มช่องที่ยังไม่รู้จักข้ามเฉพาะกลุ่มนั้น ไม่มี fields = []
 * (ชุดที่ยังไม่รู้จักไม่ผ่าน schema นี้ ถูกแยกไปเก็บรหัสที่ client_info_schema)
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

/** รหัสชุดข้อมูลที่ไม่รู้จักเก็บไว้แสดง ตัดความยาวกันค่าแปลกปลอม */
const MAX_UNKNOWN_DATASET_LENGTH = 60;

const MAX_DEVELOPER_SUBS = 200;
const MAX_DEVELOPER_SUB_LENGTH = 200;

/** developer_subs จาก /me: เก็บเฉพาะข้อความไม่ว่าง ยาวไม่เกินกำหนด ไม่ซ้ำ ไม่เกินจำนวนที่กำหนด ผิดชนิด = [] */
function cleanDeveloperSubs(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const subs = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string" || item.length === 0 || item.length > MAX_DEVELOPER_SUB_LENGTH) continue;
    subs.add(item);
    if (subs.size >= MAX_DEVELOPER_SUBS) break;
  }
  return [...subs];
}

/**
 * grant ที่ dataset ไม่รู้จัก: เก็บรหัสไว้ใน unknown_datasets (ไม่ซ้ำ) ไม่ทำให้การตรวจการเชื่อมต่อล้ม
 * grant ที่ dataset รู้จักแต่ level ไม่รู้จัก: ข้ามเงียบๆ
 */
export const client_info_schema: z.ZodType<ExtClientInfo> = z
  .object({
    client_id: text,
    name: text,
    school_id: text_or_null,
    grants: z.array(z.unknown()),
    // ผู้ดูแล SSO: ไม่มี ค่า null หรือผิดชนิด = [] (Data Center รุ่นเก่าไม่ส่ง) ค่าผิดช่องนี้ต้องไม่ทำให้ /me ล้ม
    developer_subs: z.unknown().optional().catch(undefined),
  })
  .transform((info): ExtClientInfo => {
    const grants: SsoGrant[] = [];
    const unknown_datasets = new Set<string>();
    for (const item of info.grants) {
      const dataset = typeof item === "object" && item !== null ? (item as { dataset?: unknown }).dataset : undefined;
      if (typeof dataset === "string" && !isExtDatasetCode(dataset)) {
        unknown_datasets.add(dataset.slice(0, MAX_UNKNOWN_DATASET_LENGTH));
        continue;
      }
      const parsed = grant_schema.safeParse(item);
      if (parsed.success) grants.push(parsed.data);
    }
    return {
      client_id: info.client_id,
      name: info.name,
      school_id: info.school_id,
      grants,
      unknown_datasets: [...unknown_datasets],
      developer_subs: cleanDeveloperSubs(info.developer_subs),
    };
  });

const school_schema: z.ZodType<ExtSchool> = z.object({ code: text, name: text, province: text, domain: text, website: text });
export const school_list_schema: z.ZodType<ExtSchoolList> = z.object({ items: z.array(school_schema) });

/* ---------------------------------------------------------------- นักเรียนและบุคลากร */

/*
 * ช่องของคน: key ที่ไม่มี (ไม่ได้รับกลุ่มช่อง) ผ่านเสมอ key ที่มีต้องตรงชนิดของ JSON (ผิดชนิด เช่น ตัวเลขแทนข้อความ = รูปข้อมูลไม่ตรง ทั้งคำตอบใช้ไม่ได้)
 * ค่าชุด (status, line, position, gender, level ของวุฒิ) และวันที่ รับข้อความใดก็ได้ เพื่อให้ค่าใหม่ของ Data Center ไม่ทำให้แอปล้ม (OpenValue)
 */
const optional_text = z.string().nullable().optional();
const optional_int = z.number().int().nullable().optional();
/** วันที่ (ปกติ YYYY-MM-DD) และค่าชุด: ข้อความใดก็ได้ */
const optional_date = optional_text;
const optional_gender = optional_text;
const open_value = z.string();

const family_member_schema: z.ZodType<PersonFamilyMember> = z.object({
  prefix: text_or_null,
  first_name: text_or_null,
  last_name: text_or_null,
  national_id: text_or_null,
  birth_date: text_or_null,
  occupation: text_or_null,
  phone: text_or_null,
  annual_income: z.number().nullable(),
  workplace: text_or_null,
});
const family_schema: z.ZodType<PersonFamily> = z.object({
  father: family_member_schema.nullable(),
  mother: family_member_schema.nullable(),
  guardian: z.intersection(family_member_schema, z.object({ relationship: text_or_null })).nullable(),
  sponsor: z.object({ occupation: text_or_null, annual_income: z.number().nullable(), workplace: text_or_null }).nullable(),
  parents_marital_status: text_or_null,
});
const degree_schema: z.ZodType<PersonDegree> = z.object({
  level: open_value,
  degree_name: text_or_null,
  major: text_or_null,
  faculty: text_or_null,
  institution: text_or_null,
});

/** ช่องที่นักเรียนและบุคลากรใช้ร่วมกัน (EXT_ALWAYS_FIELDS และกลุ่ม name, name_en, nickname, gender, email, ติดต่อ, อ่อนไหวพื้นฐาน) */
const person_fields = {
  id: text,
  sub: text_or_null,
  school_id: text,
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

export const student_schema: z.ZodType<ExtStudent> = z.object({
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

export const personnel_schema: z.ZodType<ExtPersonnel> = z.object({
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

export const student_page_schema: z.ZodType<ExtStudentPage> = pageSchema(student_schema);
export const personnel_page_schema: z.ZodType<ExtPersonnelPage> = pageSchema(personnel_schema);

/* ---------------------------------------------------------------- ปฏิทินโรงเรียน */

export const calendar_event_schema: z.ZodType<ExtCalendarEvent> = z.object({
  id: text,
  source: open_value,
  school_id: text_or_null,
  category: open_value,
  title: text,
  description: text_or_null,
  location: text_or_null,
  starts_on: text,
  ends_on: text,
  starts_at: text_or_null,
  ends_at: text_or_null,
  audience: open_value,
  grades: number_list,
  no_class: z.boolean(),
  excluded: z.boolean(),
  updated_at: text,
});
export const calendar_list_schema: z.ZodType<ExtCalendarList> = z.object({
  school_id: text_or_null,
  from: text,
  to: text,
  items: z.array(calendar_event_schema),
});

/* ---------------------------------------------------------------- ภาคเรียนและคาบเรียน */

export const term_list_schema: z.ZodType<ExtTermList> = z.object({
  items: z.array(
    z.object({
      id: text,
      school_id: text,
      academic_year: z.number(),
      term: z.number(),
      starts_on: text,
      ends_on: text,
      is_current: z.boolean(),
    }),
  ),
});

export const period_list_schema: z.ZodType<ExtPeriodList> = z.object({
  term_id: text,
  school_id: text,
  items: z.array(
    z.object({
      id: text,
      term_id: text,
      kind: open_value,
      number: z.number().nullable(),
      label: text_or_null,
      starts_at: text,
      ends_at: text,
      part: text_or_null,
    }),
  ),
});

/* ---------------------------------------------------------------- อาคารและสถานที่ และห้องเรียน */

export const venue_schema: z.ZodType<ExtVenue> = z.object({
  id: text,
  school_id: text,
  term_id: text_or_null,
  name: text,
  kind: open_value,
  building: text_or_null,
  floor: z.number().nullable(),
  capacity: z.number().nullable(),
  exam_room: z.boolean(),
  home_room_unit_id: text_or_null,
  home_room_name: text_or_null,
});
export const venue_list_schema: z.ZodType<ExtVenueList> = z.object({
  school_id: text,
  term_id: text_or_null,
  items: z.array(venue_schema),
});

export const classroom_list_schema: z.ZodType<ExtClassroomList> = z.object({
  school_id: text,
  items: z.array(
    z.object({
      unit_id: text,
      school_id: text,
      name: text,
      grade_name: text_or_null,
      advisors: z.array(person_ref_schema),
      student_count: z.number(),
    }),
  ),
});

/* ---------------------------------------------------------------- คลังหลักสูตรและรายวิชา */

export const curriculum_list_schema: z.ZodType<ExtCurriculumList> = z.object({
  items: z.array(
    z.object({
      id: text,
      code: text,
      name: text,
      level: open_value,
      start_year: z.number(),
      grades: number_list,
      published_at: text_or_null,
    }),
  ),
});

const course_shape = {
  id: text,
  curriculum_id: text,
  owner: open_value,
  school_id: text_or_null,
  code: text,
  name_th: text,
  name_en: text_or_null,
  code_en: text_or_null,
  credits: z.number(),
  periods_per_week: z.number().nullable(),
  category: open_value,
  elective_group: text_or_null,
  learning_area: open_value,
  science_branch: text_or_null,
  updated_at: text,
};

export const course_page_schema: z.ZodType<ExtCoursePage> = pageSchema(z.object(course_shape));

export const course_detail_schema: z.ZodType<ExtCourseDetail> = z.object({
  ...course_shape,
  description: text_or_null,
  outcomes: z.array(z.object({ id: text, kind: open_value, text, number: z.number().nullable() })),
});

const structure_course_schema = z.object({
  id: text,
  code: text,
  code_en: text_or_null,
  name_th: text,
  name_en: text_or_null,
  owner: open_value,
  archived: z.boolean(),
});

export const structure_schema: z.ZodType<ExtStructure> = z.object({
  curriculum_id: text,
  school_id: text_or_null,
  items: z.array(
    z.object({
      id: text,
      curriculum_id: text,
      owner: open_value,
      school_id: text_or_null,
      grade: z.number(),
      term: z.number(),
      kind: open_value,
      category: text_or_null,
      course: structure_course_schema.nullable(),
      label: text_or_null,
      activity_group: text_or_null,
      choices: z.array(structure_course_schema),
      credits: z.number().nullable(),
      hours: z.number().nullable(),
      outside_timetable: z.boolean(),
      sort_order: z.number(),
    }),
  ),
});

/* ---------------------------------------------------------------- ตารางสอบ */

export const exam_item_schema: z.ZodType<ExtExamItem> = z.object({
  id: text_or_null,
  scope: open_value,
  school_id: text_or_null,
  exam_type: open_value,
  course: z.object({ id: text, code: text, name_th: text, level: open_value }),
  grades: number_list,
  exam_date: text_or_null,
  start_time: text_or_null,
  duration_minutes: z.number().nullable(),
  updated_at: text_or_null,
});
export const exam_schedule_schema: z.ZodType<ExtExamSchedule> = z.object({
  academic_year: z.number(),
  term: z.number(),
  items: z.array(exam_item_schema),
});

/* ---------------------------------------------------------------- ตารางสอนและรายวิชาที่เปิดสอน */

export const timetable_schema: z.ZodType<ExtTimetable> = z.object({
  term_id: text,
  school_id: text,
  published_at: text_or_null,
  periods: z.array(
    z.object({ id: text, number: z.number(), label: text_or_null, starts_at: text, ends_at: text, part: open_value }),
  ),
  entries: z.array(
    z.object({
      section_id: text,
      day_of_week: z.number(),
      period_id: text,
      course_code: text_or_null,
      title: text,
      section_name: text,
      room_unit_id: text_or_null,
      room_name: text_or_null,
      teacher_ids: z.array(text),
      teachers: z.array(text),
      venue_id: text_or_null,
      venue_name: text_or_null,
    }),
  ),
});

export const offering_list_schema: z.ZodType<ExtOfferingList> = z.object({
  term_id: text,
  school_id: text,
  items: z.array(
    z.object({
      id: text,
      course: z
        .object({
          id: text,
          code: text,
          name_th: text,
          name_en: text_or_null,
          credits: z.number(),
          category: open_value,
          learning_area: open_value,
          owner: open_value,
        })
        .nullable(),
      activity_kind: text_or_null,
      title: text,
      department_unit_id: text_or_null,
      department_name: text_or_null,
      sections: z.array(
        z.object({
          id: text,
          name: text,
          kind: open_value,
          room_unit_id: text_or_null,
          target_grades: number_list,
          venue_id: text_or_null,
          teachers: z.array(z.object({ user_id: text, name: text, role: open_value })),
          student_count: z.number(),
        }),
      ),
    }),
  ),
});

/* ---------------------------------------------------------------- กิจกรรม โครงสร้างโรงเรียน ตำแหน่งและงาน ใบอนุญาต */

export const activity_event_list_schema: z.ZodType<ExtActivityEventList> = z.object({
  school_id: text,
  academic_year: z.number(),
  items: z.array(
    z.object({
      id: text,
      school_id: text,
      term_id: text,
      academic_year: z.number(),
      title: text,
      status: open_value,
      starts_on: text,
      ends_on: text,
      place: text_or_null,
      speaker: text_or_null,
      organizer: text_or_null,
      target_grades: number_list,
      criteria: z.array(z.object({ code: text, hours: z.number() })),
      participant_count: z.number(),
      attended_count: z.number(),
    }),
  ),
});

export const org_unit_list_schema: z.ZodType<ExtOrgUnitList> = z.object({
  school_id: text,
  items: z.array(
    z.object({ id: text, school_id: text, kind: open_value, name: text, parent_id: text_or_null, sort_order: z.number() }),
  ),
});

export const position_list_schema: z.ZodType<ExtPositionList> = z.object({
  school_id: text,
  items: z.array(
    z.object({
      ...holder_shape,
      position: open_value,
      unit_id: text_or_null,
      acting: z.boolean(),
      starts_on: text,
      ends_on: text_or_null,
    }),
  ),
});

export const work_list_schema: z.ZodType<ExtWorkList> = z.object({
  school_id: text,
  items: z.array(
    z.object({
      ...holder_shape,
      work: open_value,
      level: open_value,
      is_head: z.boolean(),
      starts_on: text,
      ends_on: text_or_null,
    }),
  ),
});

export const license_page_schema: z.ZodType<ExtLicensePage> = pageSchema(
  z.object({
    ...holder_shape,
    licenses: z.array(
      z.object({
        source: open_value,
        name: text,
        subject: text,
        number: text,
        issued_on: text_or_null,
        expires_on: text_or_null,
        status: text,
        status_text: text,
      }),
    ),
  }),
);

/* ---------------------------------------------------------------- การลาของบุคลากร */

/** ใบลา: id, school_id, user_id, sub มีเสมอ ช่องอื่นมีเฉพาะกลุ่มช่องที่ได้รับ (ไม่ได้รับ = ไม่มี key) */
export const leave_page_schema: z.ZodType<ExtLeavePage> = pageSchema(
  z.object({
    id: text,
    school_id: text,
    user_id: text,
    sub: text_or_null,
    // period
    start_date: z.string().optional(),
    end_date: z.string().optional(),
    day_period: open_value.optional(),
    total_days: z.number().optional(),
    // requester
    name: z.string().optional(),
    position: optional_text,
    // status
    status: open_value.optional(),
    source: open_value.optional(),
    submitted_at: z.string().optional(),
    decided_at: optional_text,
    // contact
    contact_address: optional_text,
    contact_phone: optional_text,
    // leave_type, reason (อ่อนไหว)
    leave_type: open_value.optional(),
    reason: z.string().optional(),
  }),
);

/* ---------------------------------------------------------------- ผลการเรียนและเวลาเรียน (อ่อนไหว) */

const student_key_shape = {
  user_id: text,
  sub: text_or_null,
  student_code: text_or_null,
  grade: z.number().nullable(),
  room: text_or_null,
  class_number: z.number().nullable(),
};

const term_page_extras = { term_id: text, school_id: text, academic_year: z.number(), term: z.number() };

export const grade_page_schema: z.ZodType<ExtGradePage> = pageSchema(
  z.object({
    ...student_key_shape,
    gpa: z.number().nullable(),
    credits_registered: z.number(),
    credits_earned: z.number(),
    courses: z.array(
      z.object({ course_code: text, course_name: text, credits: z.number(), category: text_or_null, result: text_or_null }),
    ),
    activities: z.array(z.object({ activity_kind: open_value, result: text_or_null })),
  }),
).extend({ ...term_page_extras, published: z.boolean() });

const presence_shape = {
  held: z.number(),
  attended: z.number(),
  counts: z.object({ late: z.number(), leave: z.number(), absent: z.number(), activity: z.number() }),
  percent: z.number().nullable(),
};

export const attendance_page_schema: z.ZodType<ExtAttendancePage> = pageSchema(
  z.object({
    ...student_key_shape,
    homeroom: z.object(presence_shape),
    subjects: z.array(z.object({ ...presence_shape, section_id: text, course_code: text_or_null, title: text })),
  }),
).extend(term_page_extras);

/* ---------------------------------------------------------------- โครงงานนักเรียน */

export const project_cohort_list_schema: z.ZodType<ExtProjectCohortList> = z.object({
  school_id: text,
  items: z.array(z.object({ id: text, school_id: text, level: open_value, name: text, project_count: z.number() })),
});

export const project_list_schema: z.ZodType<ExtProjectList> = z.object({
  school_id: text,
  cohort_id: text,
  items: z.array(
    z.object({
      id: text,
      school_id: text,
      cohort_id: text,
      cohort_name: text,
      level: open_value,
      code: text,
      branch: open_value,
      title_th: text,
      title_en: text_or_null,
      status: open_value,
      members: z.array(person_ref_schema),
      advisors: z.array(person_ref_schema),
      special_advisors: z.array(z.object({ name: text, affiliation: text_or_null })),
      registered_at: text,
    }),
  ),
});
