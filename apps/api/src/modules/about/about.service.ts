import { about_schema, type AboutInfo, type AboutResponse } from "@pcshs/shared";
import { about_repository as repo } from "./about.repository";

const EMPTY: AboutResponse = { content: null, updated_at: null, updated_by_name: null };

export const about_service = {
  /** รายละเอียดของระบบงาน (ยังไม่เคยบันทึก = content null เว็บแสดงค่าเริ่มต้นเอง) */
  async get(): Promise<AboutResponse> {
    const row = await repo.find();
    if (!row) return EMPTY;
    // ข้อมูลในฐานข้อมูลที่ไม่ตรงรูปปัจจุบัน (เช่น schema เปลี่ยนหลังบันทึก) ถือว่ายังไม่เคยบันทึก ไม่ให้หน้าเว็บพัง
    const parsed = about_schema.safeParse(row.content);
    if (!parsed.success) {
      console.error("[about] เนื้อหาในฐานข้อมูลไม่ตรงรูป ใช้ค่าเริ่มต้นแทน:", parsed.error.issues.length, "จุด");
      return EMPTY;
    }
    return { content: parsed.data, updated_at: row.updated_at.toISOString(), updated_by_name: row.updated_by_name };
  },
  async save(content: AboutInfo, user_id: string): Promise<AboutResponse> {
    await repo.save(content, user_id);
    return this.get();
  },
  /** ลบที่บันทึกไว้ กลับไปใช้ค่าเริ่มต้นของเว็บ */
  async reset(): Promise<void> {
    await repo.delete();
  },
};
