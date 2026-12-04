import type { Response } from "express";
import type { ErrorCode, ProblemDetails, ValidationDetail } from "@pcshs/shared";
import { ERROR_DEFINITIONS, errorTypeUri } from "./http-error";

/** ตอบสำเร็จ: ส่งข้อมูลตรงๆ ไม่ห่อ (ผลลัพธ์ดูจาก HTTP status) */
export function sendOk<T>(res: Response, data: T, status = 200) {
  res.status(status).json(data);
}

/** ตอบสำเร็จแบบไม่มีเนื้อหา (204) เช่น logout */
export function sendNoContent(res: Response) {
  res.status(204).end();
}

/** ตอบข้อผิดพลาดตาม RFC 9457: status และชื่อปัญหาไทยมาจาก ERROR_DEFINITIONS */
export function sendError(
  res: Response,
  code: ErrorCode,
  options: { detail?: string; errors?: ValidationDetail[] } = {},
) {
  const { status, title } = ERROR_DEFINITIONS[code];
  const body: ProblemDetails = {
    type: errorTypeUri(code),
    title,
    status,
    ...(options.detail ? { detail: options.detail } : {}),
    code,
    ...(options.errors ? { errors: options.errors } : {}),
  };

  if (status === 401) {
    // RFC 9110/6750: 401 ต้องมี challenge ว่ารับการยืนยันตัวตนแบบใด
    res.setHeader(
      "WWW-Authenticate",
      code === "invalid_token" ? 'Bearer error="invalid_token"' : "Bearer",
    );
  }
  res.setHeader("Content-Language", "th");
  res.status(status).type("application/problem+json").send(JSON.stringify(body));
}
