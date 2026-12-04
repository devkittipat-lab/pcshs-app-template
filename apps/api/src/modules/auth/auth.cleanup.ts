import { auth_repository as repo } from "./auth.repository";

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

/**
 * ลบคำขอ SSO และ refresh token ที่หมดอายุแล้วเป็นระยะ (ตอนเริ่มระบบแล้วทุก 1 ชั่วโมง)
 * ไม่งั้นตารางโตเรื่อยๆ: กดเข้าสู่ระบบแล้วไม่กลับมา (ปิดแท็บ) แถวคำขอค้าง และ refresh token ทุกใบค้างหลังหมดอายุ
 */
export function startAuthCleanup() {
  const run = () => {
    repo.purgeExpired().catch((error: unknown) => console.error("[auth] ลบข้อมูลที่หมดอายุไม่สำเร็จ", error));
  };
  run();
  // unref: ไม่ให้ตัวจับเวลานี้ค้างโปรเซสไว้ตอนปิดระบบ
  setInterval(run, CLEANUP_INTERVAL_MS).unref();
}
