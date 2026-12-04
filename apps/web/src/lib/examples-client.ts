import type { CreateExampleInput, Example, ExampleSchoolList, ExampleScope, ExampleStatus, Page, UpdateExampleInput } from "@pcshs/shared";

import { authedGet, authedSend, isNoContent, isRecord, type ApiResult } from "./api-client";

/**
 * ตัวเรียก API ของระบบตัวอย่าง (/examples) — ระบบงานใหม่ลอกไฟล์นี้แล้วเปลี่ยนชื่อ path และชนิดข้อมูล
 * ทุกฟังก์ชันตรวจรูปคำตอบก่อนใช้ (CONVENTIONS: ไม่เชื่อข้อมูลจากเครือข่ายโดยไม่ตรวจ)
 * ข้อมูลสามระดับเลือกด้วย `scope` (mine / school / all) กติกาและรหัสสถานะดูที่ examples.ts ใน @pcshs/shared
 */

const isNullableString = (value: unknown): value is string | null => value === null || typeof value === "string";

function isExample(value: unknown): value is Example {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.school_id === "string" &&
    isNullableString(value.school_name) &&
    typeof value.title === "string" &&
    typeof value.detail === "string" &&
    typeof value.status === "string" &&
    typeof value.creator_name === "string" &&
    typeof value.updated_at === "string"
  );
}

function isExamplePage(value: unknown): value is Page<Example> {
  return (
    isRecord(value) &&
    Array.isArray(value.items) &&
    value.items.every(isExample) &&
    typeof value.total === "number" &&
    typeof value.page === "number" &&
    typeof value.total_pages === "number"
  );
}

function isExampleSchoolList(value: unknown): value is ExampleSchoolList {
  return (
    isRecord(value) &&
    Array.isArray(value.items) &&
    value.items.every((item) => isRecord(item) && typeof item.school_id === "string" && isNullableString(item.school_name) && typeof item.count === "number")
  );
}

/** GET /examples — scope: mine = ของฉัน, school = ของโรงเรียนที่สังกัด (school_manager), all = ทุกโรงเรียน (group_manager, กรอง school_id ได้เฉพาะ scope นี้) */
export function listExamples(query: { page: number; page_size: number; scope: ExampleScope; status?: ExampleStatus; school_id?: string }): Promise<ApiResult<Page<Example>>> {
  const params = new URLSearchParams({ page: String(query.page), page_size: String(query.page_size), scope: query.scope });
  if (query.status) params.set("status", query.status);
  if (query.scope === "all" && query.school_id) params.set("school_id", query.school_id);
  return authedGet(`/examples?${params.toString()}`, isExamplePage);
}

/** GET /examples/schools — โรงเรียนที่แอปรู้จัก พร้อมจำนวนรายการ (ต้องมี group_manager: read) ใช้ทำตัวกรองและตัวเลือกโรงเรียนตอนเพิ่มรายการ */
export function listExampleSchools(): Promise<ApiResult<ExampleSchoolList>> {
  return authedGet("/examples/schools", isExampleSchoolList);
}

export function createExample(input: CreateExampleInput): Promise<ApiResult<Example>> {
  return authedSend("POST", "/examples", input, isExample);
}

export function updateExample(id: string, input: UpdateExampleInput): Promise<ApiResult<Example>> {
  return authedSend("PATCH", `/examples/${id}`, input, isExample);
}

export function deleteExample(id: string): Promise<ApiResult<null>> {
  return authedSend("DELETE", `/examples/${id}`, undefined, isNoContent);
}
