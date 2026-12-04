import { v7 } from "uuid";

/**
 * สร้าง uuid v7 (เรียงตามเวลา) สำหรับ id ของตารางหลัก
 * สร้างในแอปเพราะ PostgreSQL 17 ยังไม่มี uuidv7() ในตัว (มีตั้งแต่ PostgreSQL 18)
 */
export function newId(): string {
  return v7();
}
