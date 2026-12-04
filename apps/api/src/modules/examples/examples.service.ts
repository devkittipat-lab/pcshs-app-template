import {
  hasAccess,
  type AccessAction,
  type CreateExampleInput,
  type Example,
  type ExampleSchoolList,
  type ListExamplesQuery,
  type Page,
  type PermissionMap,
  type UpdateExampleInput,
} from "@pcshs/shared";
import { HttpError } from "../../lib/http-error";
import { offsetOf, toPage } from "../../lib/page";
import { examples_repository as repo, type ExampleWithCreatorRow, type Reach } from "./examples.repository";

/**
 * ผู้เรียก: ค่าทั้งหมดมาจาก requireAuth (ส่วนกลาง + ฐานข้อมูลของแอป) ห้ามประกอบจากข้อมูลใน request
 * school_id = โรงเรียนตามส่วนกลาง (null = ไม่สังกัดโรงเรียน) · access = สิทธิ์รวมแล้ว (รวม school_manager / group_manager)
 */
export type ExampleCaller = { id: string; school_id: string | null; access: PermissionMap };

function toExample(row: ExampleWithCreatorRow): Example {
  return {
    id: row.id,
    school_id: row.school_id,
    school_name: row.item_school_name,
    title: row.title,
    detail: row.detail,
    status: row.status,
    created_by: row.created_by,
    creator_name: row.creator_name,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

/**
 * ขอบเขตของรายการเดี่ยว (GET/PATCH/DELETE /:id) ผู้เรียกเข้าถึงได้เมื่อข้อใดข้อหนึ่งจริง (ดู packages/shared/src/examples.ts)
 *   - เป็นผู้สร้างรายการ และมี example: <action> จากส่วนกลาง
 *   - มี school_manager: <action> และรายการอยู่ในโรงเรียนที่ผู้เรียกสังกัด
 *   - มี group_manager: <action>
 * นอกนั้น reach ว่าง → ตอบ 404 example_not_found โดยไม่แตะฐานข้อมูล (ไม่เปิดเผยว่ามี id นี้)
 */
function reachFor(caller: ExampleCaller, action: AccessAction): Reach {
  const reach: Reach = {};
  if (hasAccess(caller.access, "example", action)) reach.created_by = caller.id;
  if (caller.school_id && hasAccess(caller.access, "school_manager", action)) reach.school_id = caller.school_id;
  if (hasAccess(caller.access, "group_manager", action)) reach.all = true;
  if (!reach.all && !reach.school_id && !reach.created_by) throw new HttpError("example_not_found");
  return reach;
}

/** resource ที่ให้สิทธิ์เพิ่มรายการ */
const CREATE_RESOURCES = ["example", "school_manager", "group_manager"] as const;

export const examples_service = {
  /**
   * รายการตาม scope (ตรวจสิทธิ์ของ scope ที่ขอ ไม่มี = 403 forbidden)
   *   mine   → example: read, เฉพาะที่ผู้เรียกสร้าง
   *   school → school_manager: read, เฉพาะโรงเรียนของผู้เรียก (ไม่สังกัดโรงเรียน = 403 school_required)
   *   all    → group_manager: read, ทุกโรงเรียน กรอง school_id ได้
   */
  async list(caller: ExampleCaller, query: ListExamplesQuery): Promise<Page<Example>> {
    let reach: Reach;
    let school_id: string | undefined;
    if (query.scope === "mine") {
      if (!hasAccess(caller.access, "example", "read")) throw new HttpError("forbidden");
      reach = { created_by: caller.id };
    } else if (query.scope === "school") {
      if (!hasAccess(caller.access, "school_manager", "read")) throw new HttpError("forbidden");
      if (!caller.school_id) throw new HttpError("school_required");
      reach = { school_id: caller.school_id };
    } else {
      if (!hasAccess(caller.access, "group_manager", "read")) throw new HttpError("forbidden");
      reach = { all: true };
      school_id = query.school_id;
    }
    const { rows, total } = await repo.list({
      reach,
      school_id,
      status: query.status,
      limit: query.page_size,
      offset: offsetOf(query.page, query.page_size),
    });
    return toPage(rows.map(toExample), total, query.page, query.page_size);
  },
  /** ตัวกรองโรงเรียนของผู้จัดการกลุ่ม (group_manager: read) */
  async listSchools(caller: ExampleCaller): Promise<ExampleSchoolList> {
    if (!hasAccess(caller.access, "group_manager", "read")) throw new HttpError("forbidden");
    const rows = await repo.listSchools();
    return { items: rows.map((row) => ({ school_id: row.school_id, school_name: row.school_name, count: row.count })) };
  },
  async get(id: string, caller: ExampleCaller): Promise<Example> {
    const row = await repo.findById(id, reachFor(caller, "read"));
    if (!row) throw new HttpError("example_not_found");
    return toExample(row);
  },
  /**
   * รายการใหม่เป็นของผู้สร้างคนนั้น โรงเรียนของรายการดูในตัวฟังก์ชัน
   * เพิ่มได้เมื่อมี create ของ example (จากส่วนกลาง) หรือของระดับผู้จัดการ (school_manager / group_manager รวม Dev) ไม่มี = 403 forbidden
   */
  async create(caller: ExampleCaller, input: CreateExampleInput): Promise<Example> {
    const allowed = CREATE_RESOURCES.some((resource) => hasAccess(caller.access, resource, "create"));
    if (!allowed) throw new HttpError("forbidden");
    // โรงเรียนของรายการ: ปกติคือโรงเรียนของผู้เพิ่ม ผู้มี group_manager: create (ผู้จัดการกลุ่มและ Dev) เลือกโรงเรียนอื่นที่แอปรู้จักได้
    const { school_id: chosen, ...fields } = input;
    let school_id = caller.school_id;
    if (chosen && chosen !== caller.school_id) {
      if (!hasAccess(caller.access, "group_manager", "create")) throw new HttpError("forbidden");
      if (!(await repo.schoolExists(chosen))) throw new HttpError("school_not_found");
      school_id = chosen;
    }
    if (!school_id) throw new HttpError("school_required");
    const { id } = await repo.insert({ schoolId: school_id, createdBy: caller.id, ...fields });
    // ผู้สร้างอ่านรายการของตัวเองได้เสมอ (ไม่ผ่าน reachFor เพราะสิทธิ์ read อาจไม่ตรงกับ create)
    const row = await repo.findById(id, { created_by: caller.id });
    if (!row) throw new HttpError("example_not_found");
    return toExample(row);
  },
  /** ขอบเขตอยู่ใน where ของ update เอง (ปลอดภัยต่อ race) */
  async update(id: string, caller: ExampleCaller, input: UpdateExampleInput): Promise<Example> {
    const reach = reachFor(caller, "update");
    const updated = await repo.update(id, reach, input);
    if (!updated) throw new HttpError("example_not_found");
    // อ่านกลับด้วยขอบเขตเดียวกัน (ผู้ที่แก้ได้แต่อ่านไม่ได้ ไม่มีในสิทธิ์ปัจจุบัน แต่ถ้าถูกลบพร้อมกัน = 404)
    const row = await repo.findById(id, reach);
    if (!row) throw new HttpError("example_not_found");
    return toExample(row);
  },
  async remove(id: string, caller: ExampleCaller): Promise<void> {
    const deleted = await repo.delete(id, reachFor(caller, "delete"));
    if (!deleted) throw new HttpError("example_not_found");
  },
};
