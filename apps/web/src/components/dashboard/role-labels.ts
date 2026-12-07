import type { KnownRole } from "@pcshs/shared";

/** ชื่อบทบาทภาษาไทยของบทบาทที่รู้จัก (KNOWN_ROLES ใน @pcshs/shared) */
export const ROLE_LABELS: Record<KnownRole, string> = {
  personnel: "บุคลากรโรงเรียน",
  teacher: "ครู",
  staff: "เจ้าหน้าที่",
  student: "นักเรียน",
  super_admin: "ผู้พัฒนาระบบกลาง",
};

/** คำอธิบายสั้นของแต่ละบทบาท (หน้าบัญชีและสิทธิ์ของฉัน) บทบาทมาจากทะเบียนของระบบกลาง */
export const ROLE_DESCRIPTIONS: Record<KnownRole, string> = {
  personnel: "ครูและเจ้าหน้าที่ที่อยู่ในทะเบียนบุคลากรของระบบกลาง",
  teacher: "บุคลากรสายการสอน (รวมผู้บริหาร) มาคู่กับบุคลากรโรงเรียนเสมอ",
  staff: "บุคลากรสายสนับสนุน มาคู่กับบุคลากรโรงเรียนเสมอ",
  student: "นักเรียนที่อยู่ในทะเบียนนักเรียนของระบบกลาง",
  super_admin: "ผู้พัฒนาระบบกลางไม่กี่คน บทบาทนี้ไม่ได้ให้สิทธิ์ใดในระบบนี้เอง",
};

export function roleDescription(role: string): string {
  return Object.hasOwn(ROLE_DESCRIPTIONS, role) ? ROLE_DESCRIPTIONS[role as KnownRole] : "บทบาทจากระบบกลางที่แอปนี้ยังไม่มีคำอธิบาย";
}

/** ชื่อบทบาทสำหรับแสดงผล บทบาทใหม่ที่ส่วนกลางเพิ่มแต่แอปยังไม่รู้จักแสดงเป็นชื่อดิบ */
export function roleLabel(role: string): string {
  return Object.hasOwn(ROLE_LABELS, role) ? ROLE_LABELS[role as KnownRole] : role;
}

/** ชื่อบทบาททั้งหมดรวมเป็นข้อความเดียว เช่น "บุคลากรโรงเรียน, ครู" (ไม่มีบทบาท = "-") */
export function formatRoles(roles: readonly string[]): string {
  return roles.length > 0 ? roles.map(roleLabel).join(", ") : "-";
}
