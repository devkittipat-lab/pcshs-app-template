import { DEFAULT_RETURN_TO } from "@pcshs/shared";
import { API_URL } from "./api-client";

/**
 * ลิงก์เข้าสู่ระบบผ่านระบบกลาง: API สร้างคำขอ SSO แล้วส่งต่อไปหน้าเข้าสู่ระบบของ PCSHS Data Center
 * เข้าสำเร็จ API พากลับมาที่ return_to (path ในเว็บนี้) ไม่สำเร็จพากลับมาที่ /login?error=<รหัส>
 */
export function ssoLoginUrl(return_to: string = DEFAULT_RETURN_TO): string {
  return `${API_URL}/auth/login?${new URLSearchParams({ return_to }).toString()}`;
}

/** หน้า login ของเว็บนี้ พร้อมจำหน้าที่จะกลับไปหลังเข้าสู่ระบบ (ใช้ตอนเซสชันหมดกลางทาง) */
export function loginPagePath(return_to?: string): string {
  return return_to ? `/login?${new URLSearchParams({ return_to }).toString()}` : "/login";
}

/** path ปัจจุบันของหน้า (รวม query) ใช้เป็น return_to */
export function currentPath(): string {
  return `${window.location.pathname}${window.location.search}`;
}
