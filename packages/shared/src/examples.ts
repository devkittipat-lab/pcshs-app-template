import { z } from "zod";
import { pagination_query_schema } from "./pagination";

/**
 * ระบบตัวอย่าง (modules/examples ฝั่ง API, /dashboard/examples ฝั่งเว็บ) แสดงรูปแบบของระบบงานหนึ่งระบบครบชุด:
 * ตาราง + schema ที่ใช้ร่วมกัน + routes/service/repository + ตรวจสิทธิ์ + จำกัดข้อมูลตามระดับ + หน้าเว็บ
 *
 * ข้อมูลสามระดับ (แบบอย่างของทุกระบบงาน) เลือกด้วย query `scope` ของ GET /examples
 *   mine   = รายการที่ผู้เรียกสร้างเอง                 ต้องมี example: read (สิทธิ์จากส่วนกลาง)      หน้า /dashboard/examples
 *   school = ทุกรายการของโรงเรียนที่ผู้เรียกสังกัด       ต้องมี school_manager: read (ไม่สังกัดโรงเรียน = 403 school_required)  หน้า /dashboard/school/examples
 *   all    = ทุกรายการของทุกโรงเรียน กรองด้วย school_id ได้  ต้องมี group_manager: read                  หน้า /dashboard/group/examples
 * ไม่มีสิทธิ์ของ scope ที่ขอ = 403 forbidden · school_id ใช้ได้กับ scope all เท่านั้น (scope อื่นส่งมา = 400 validation_error)
 * GET /examples/schools (group_manager: read) → ExampleSchoolList ใช้ทำตัวกรองโรงเรียน
 *
 * รายการเดี่ยว GET/PATCH/DELETE /examples/:id ผู้เรียกเข้าถึงได้เมื่อข้อใดข้อหนึ่งจริง นอกนั้นตอบ 404 example_not_found (ไม่เปิดเผยว่ามี id นี้)
 *   - เป็นผู้สร้างรายการ และมี example: <การกระทำ> จากส่วนกลาง
 *   - มี school_manager และรายการอยู่ในโรงเรียนที่ผู้เรียกสังกัด
 *   - มี group_manager
 * POST /examples: ต้องมี create ของ example (จากส่วนกลาง) หรือของ school_manager / group_manager (ผู้จัดการและ Dev)
 *   โรงเรียนของรายการ = โรงเรียนที่ผู้เพิ่มสังกัด เว้นแต่ผู้มี group_manager: create ส่ง school_id มาเลือกโรงเรียนอื่น (ดู create_example_schema)
 *   ไม่ได้เลือกและไม่สังกัดโรงเรียน = 403 school_required รายการใหม่เป็นของโรงเรียนและผู้สร้างคนนั้น
 * เริ่มระบบงานจริงแล้วลบ/เปลี่ยนชื่อได้ทั้งชุด (ดู README หัวข้อ "เพิ่มระบบงานใหม่")
 */

export const EXAMPLE_STATUSES = ["draft", "done"] as const;
export type ExampleStatus = (typeof EXAMPLE_STATUSES)[number];
export const EXAMPLE_STATUS_LABELS: Record<ExampleStatus, string> = { draft: "กำลังทำ", done: "เสร็จแล้ว" };

export const EXAMPLE_TITLE_MAX_LENGTH = 200;
export const EXAMPLE_DETAIL_MAX_LENGTH = 2000;

export const create_example_schema = z.object({
  title: z.string().trim().min(1).max(EXAMPLE_TITLE_MAX_LENGTH),
  detail: z.string().trim().max(EXAMPLE_DETAIL_MAX_LENGTH).default(""),
  status: z.enum(EXAMPLE_STATUSES).default("draft"),
  /**
   * โรงเรียนของรายการใหม่ ไม่ส่ง = โรงเรียนที่ผู้เพิ่มสังกัด
   * ส่งโรงเรียนอื่นได้เฉพาะผู้มี group_manager: create (ผู้จัดการกลุ่มและ Dev) และต้องเป็นโรงเรียนที่อยู่ใน GET /examples/schools
   * ไม่มีสิทธิ์ = 403 forbidden · ไม่รู้จักโรงเรียนนี้ = 404 school_not_found
   */
  school_id: z.string().trim().min(1).max(100).optional(),
});
export type CreateExampleInput = z.infer<typeof create_example_schema>;

/** แก้บางช่องได้ (ต้องส่งอย่างน้อย 1 ช่อง) */
export const update_example_schema = z
  .object({
    title: z.string().trim().min(1).max(EXAMPLE_TITLE_MAX_LENGTH),
    detail: z.string().trim().max(EXAMPLE_DETAIL_MAX_LENGTH),
    status: z.enum(EXAMPLE_STATUSES),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: "ต้องส่งข้อมูลที่จะแก้อย่างน้อย 1 ช่อง" });
export type UpdateExampleInput = z.infer<typeof update_example_schema>;

export const EXAMPLE_SCOPES = ["mine", "school", "all"] as const;
export type ExampleScope = (typeof EXAMPLE_SCOPES)[number];

export const list_examples_query_schema = pagination_query_schema
  .extend({
    scope: z.enum(EXAMPLE_SCOPES).default("mine"),
    status: z.enum(EXAMPLE_STATUSES).optional(),
    /** กรองโรงเรียน ใช้ได้กับ scope all เท่านั้น (รหัสโรงเรียนไม่ใช่ข้อมูลส่วนบุคคล อยู่ใน query ได้) */
    school_id: z.string().trim().min(1).max(100).optional(),
  })
  .refine((value) => value.school_id === undefined || value.scope === "all", { message: "school_id ใช้ได้กับ scope all เท่านั้น", path: ["school_id"] });
export type ListExamplesQuery = z.infer<typeof list_examples_query_schema>;

export type Example = {
  id: string;
  school_id: string;
  /** ชื่อโรงเรียนของรายการ (หาจาก school_id ของรายการ ในบัญชีที่เคยเข้าสู่ระบบ ไม่ใช่โรงเรียนของผู้สร้าง) null = ไม่ทราบชื่อ */
  school_name: string | null;
  title: string;
  detail: string;
  status: ExampleStatus;
  created_by: string;
  /** ชื่อผู้สร้าง (join จาก users ตั้งชื่อตาม CONVENTIONS 4.2) */
  creator_name: string;
  created_at: string;
  updated_at: string;
};

/**
 * โรงเรียนที่แอปนี้รู้จัก: โรงเรียนของบัญชีที่เคยเข้าสู่ระบบ (ตาราง users ตามระบบกลาง) รวมกับโรงเรียนที่มีรายการอยู่ count = จำนวนรายการ (0 ได้)
 * ใช้เป็นตัวกรองและตัวเลือกโรงเรียนตอนเพิ่มรายการของผู้จัดการกลุ่มและ Dev แอปนี้ไม่มีตารางโรงเรียนของตัวเอง (CONVENTIONS 6.6.5)
 * โรงเรียนที่ยังไม่มีใครเข้าสู่ระบบเลยจึงยังไม่อยู่ในรายการ
 */
export type ExampleSchool = { school_id: string; school_name: string | null; count: number };
export type ExampleSchoolList = { items: ExampleSchool[] };
