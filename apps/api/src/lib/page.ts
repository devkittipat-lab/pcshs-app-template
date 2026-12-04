import type { Page } from "@pcshs/shared";

/** ประกอบผลแบ่งหน้าแบบ offset (CONVENTIONS 5.5): คำนวณ total_pages และ offset จากเลขหน้า */
export function offsetOf(page: number, page_size: number): number {
  return (page - 1) * page_size;
}

export function toPage<T>(items: T[], total: number, page: number, page_size: number): Page<T> {
  return { items, page, page_size, total, total_pages: Math.ceil(total / page_size) };
}
