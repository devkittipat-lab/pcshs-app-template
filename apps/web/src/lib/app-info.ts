/**
 * ข้อมูลของแอปที่แสดงบนหน้าเว็บ (ตั้งผ่าน .env ที่รากโปรเจกต์ ฝังตอน build)
 * แต่ละกลุ่มงานตั้ง NEXT_PUBLIC_APP_NAME เป็นชื่อระบบของตัวเอง เช่น "ระบบงานบุคคล"
 */
export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME?.trim() || "ระบบงานตัวอย่าง";

/** เลขเวอร์ชันของเว็บ (package.json) และรหัส commit แบบสั้น (null = ไม่ทราบ เช่น โฟลเดอร์ไม่ใช่ git repo) ฝังตอน build ที่ next.config.ts */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "0.0.0";
export const COMMIT_SHA = process.env.NEXT_PUBLIC_COMMIT_SHA || null;

/** ชื่อระบบกลางที่ใช้เข้าสู่ระบบและเป็นแหล่งข้อมูลคน */
export const CENTRAL_NAME = "PCSHS Data Center";

/** หน้าเว็บของระบบกลาง (NEXT_PUBLIC_CORE_PORTAL_URL ใช้เป็นลิงก์ให้ไปออกจากระบบกลาง) ว่าง = ไม่แสดงลิงก์ ไม่มีค่าเริ่มต้นในโค้ด */
export const CORE_PORTAL_URL = process.env.NEXT_PUBLIC_CORE_PORTAL_URL?.trim() || null;
