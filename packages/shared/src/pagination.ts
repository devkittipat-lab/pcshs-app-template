import { z } from "zod";

/** query string แบ่งหน้าแบบ offset (CONVENTIONS 5.5) ค่าเกินขอบเขตตอบ 400 ไม่ปรับให้เงียบๆ */
export const MAX_PAGE_SIZE = 100;
export const pagination_query_schema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
});
export type PaginationQuery = z.infer<typeof pagination_query_schema>;

/** ผลลัพธ์แบ่งหน้าแบบ offset: ขอหน้าที่เกินช่วงได้ items ว่าง (ไม่ใช่ 404) */
export type Page<T> = {
  items: T[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
};

/** query string แบ่งหน้าแบบ cursor (CONVENTIONS 5.5) สำหรับ log/ประวัติที่โตไม่จำกัด */
export const cursor_query_schema = z.object({
  cursor: z.string().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
});
export type CursorQuery = z.infer<typeof cursor_query_schema>;

/** ผลลัพธ์แบ่งหน้าแบบ cursor: next_cursor เป็น null เมื่อไม่มีหน้าถัดไป (cursor เป็นค่าทึบ client ห้ามแกะ) */
export type CursorPage<T> = { items: T[]; next_cursor: string | null };
