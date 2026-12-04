import { about_schema, type AboutInfo, type AboutResponse } from "@pcshs/shared";

import { authedGet, authedSend, isNoContent, isRecord, type ApiResult } from "./api-client";

/** ตรวจรูปคำตอบของ /about (เนื้อหาตรวจด้วย schema เดียวกับฝั่ง API) */
function isAboutResponse(value: unknown): value is AboutResponse {
  return (
    isRecord(value) &&
    (value.content === null || about_schema.safeParse(value.content).success) &&
    (value.updated_at === null || typeof value.updated_at === "string") &&
    (value.updated_by_name === null || typeof value.updated_by_name === "string")
  );
}

/** GET /about — รายละเอียดของระบบงาน (ทุกคนที่เข้าสู่ระบบ) content = null เมื่อยังไม่เคยบันทึก */
export function fetchAbout(): Promise<ApiResult<AboutResponse>> {
  return authedGet("/about", isAboutResponse);
}

/** PUT /about — บันทึกทับทั้งหน้า (ต้องมีสิทธิ์ app_settings: update) */
export function saveAbout(content: AboutInfo): Promise<ApiResult<AboutResponse>> {
  return authedSend("PUT", "/about", content, isAboutResponse);
}

/** DELETE /about — ลบที่บันทึกไว้ กลับไปใช้ค่าเริ่มต้น */
export function resetAbout(): Promise<ApiResult<null>> {
  return authedSend("DELETE", "/about", undefined, isNoContent);
}
