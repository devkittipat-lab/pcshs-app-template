import { uuid_schema } from "@pcshs/shared";
import { HttpError } from "./http-error";

/** ตรวจ id (uuid) จาก URL ถ้ารูปแบบไม่ถูกต้องให้ตอบ 400 (invalid_id) */
export function parseId(value: string | string[] | undefined): string {
  const result = uuid_schema.safeParse(value);
  if (!result.success) throw new HttpError("invalid_id");
  return result.data;
}
