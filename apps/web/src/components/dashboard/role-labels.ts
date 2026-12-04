import type { KnownRole } from "@pcshs/shared";

/** ชื่อบทบาทภาษาไทยของบทบาทที่รู้จัก (KNOWN_ROLES ใน @pcshs/shared) */
export const ROLE_LABELS: Record<KnownRole, string> = {
  personnel: "บุคลากร",
  student: "นักเรียน",
  parent: "ผู้ปกครอง",
  alumni: "ศิษย์เก่า",
  school_admin: "ผู้ดูแลโรงเรียน",
  super_admin: "ผู้ดูแลระบบสูงสุด",
};

/** คำอธิบายสั้นของแต่ละบทบาท (หน้าบัญชีและสิทธิ์ของฉัน) บทบาทกำหนดที่ระบบกลาง */
export const ROLE_DESCRIPTIONS: Record<KnownRole, string> = {
  personnel: "ครูและบุคลากรของโรงเรียน",
  student: "นักเรียนของโรงเรียน",
  parent: "ผู้ปกครองของนักเรียน",
  alumni: "ศิษย์เก่าของโรงเรียน",
  school_admin: "ดูแลระบบของโรงเรียน แก้หน้าเกี่ยวกับได้ และตั้งตัวเองเป็นผู้จัดการระบบคนแรกได้",
  super_admin: "ดูแลระบบกลางของทั้งเครือ ไม่สังกัดโรงเรียน",
};

export function roleDescription(role: string): string {
  return Object.hasOwn(ROLE_DESCRIPTIONS, role) ? ROLE_DESCRIPTIONS[role as KnownRole] : "บทบาทจากระบบกลางที่แอปนี้ยังไม่มีคำอธิบาย";
}

/** ชื่อบทบาทสำหรับแสดงผล บทบาทใหม่ที่ส่วนกลางเพิ่มแต่แอปยังไม่รู้จักแสดงเป็นชื่อดิบ */
export function roleLabel(role: string): string {
  return Object.hasOwn(ROLE_LABELS, role) ? ROLE_LABELS[role as KnownRole] : role;
}

/** ชื่อบทบาททั้งหมดรวมเป็นข้อความเดียว เช่น "ผู้ดูแลโรงเรียน, บุคลากร" (ไม่มีบทบาท = "-") */
export function formatRoles(roles: readonly string[]): string {
  return roles.length > 0 ? roles.map(roleLabel).join(", ") : "-";
}
