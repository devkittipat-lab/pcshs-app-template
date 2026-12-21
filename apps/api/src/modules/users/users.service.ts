import type { ManagerLevel, PermissionMap, User } from "@pcshs/shared";
import type { UserRow } from "@pcshs/db";
import { HttpError } from "../../lib/http-error";
import { ssoDeveloperSubs } from "../../lib/sso-developers";
import { users_repository as repo } from "./users.repository";

/** ข้อมูลผู้ใช้ที่ได้จากระบบกลางตอนเข้าสู่ระบบ (ประกอบจาก ID token + userinfo ใน auth/sso.client.ts) */
export type CentralProfile = {
  sub: string;
  email: string | null;
  /** claim email_verified ของระบบกลาง null = ระบบกลางไม่ส่งมา (หรือรูปไม่ถูกต้อง) */
  email_verified: boolean | null;
  name: string;
  given_name: string | null;
  family_name: string | null;
  school_id: string | null;
  school_code: string | null;
  school_name: string | null;
  roles: string[];
  permissions: PermissionMap;
};

/** ข้อมูลที่ใช้ตรวจสิทธิ์ทุกคำขอ (บทบาท/สิทธิ์ดิบจากส่วนกลาง ณ ตอนเข้าสู่ระบบ) */
/**
 * manager = สถานะผู้จัดการระบบของแอปนี้ (ตาราง auth.system_managers)
 * school_manager / group_manager = ผู้จัดการโรงเรียน/กลุ่ม (ตาราง auth.app_managers) ทั้งหมดไม่ได้มาจากส่วนกลาง
 */
export type AccessSubject = {
  id: string;
  school_id: string | null;
  roles: string[];
  permissions: PermissionMap;
  manager: ManagerLevel;
  school_manager: boolean;
  group_manager: boolean;
  /** สิทธิ์เมนูที่ Dev ให้จากหน้าเว็บ (auth.menu_grants) ที่ตรงกับผู้ใช้ รวมต่อ resource แล้ว */
  menu_grants: PermissionMap;
};

export function toUser(row: UserRow): User {
  return {
    id: row.id,
    sub: row.sub,
    email: row.email,
    name: row.name,
    given_name: row.given_name,
    family_name: row.family_name,
    school_id: row.school_id,
    school_code: row.school_code,
    school_name: row.school_name,
    roles: row.roles,
    last_login_at: row.last_login_at.toISOString(),
    created_at: row.created_at.toISOString(),
  };
}

export const users_service = {
  async getById(id: string): Promise<User> {
    const row = await repo.findById(id);
    if (!row) throw new HttpError("user_not_found");
    return toUser(row);
  },
  /** undefined = ไม่มีผู้ใช้นี้แล้ว (ผู้เรียกตัดสินใจเองว่าเป็นข้อผิดพลาดแบบไหน) */
  async findAccessSubject(id: string): Promise<AccessSubject | undefined> {
    const row = await repo.findAccessById(id);
    if (!row) return undefined;
    // ผู้ดูแล SSO ของระบบนี้ที่ Data Center เป็นเจ้าของโดยอัตโนมัติ (ไม่มีแถวในตาราง) รายการจำไว้ในหน่วยความจำ ไม่เรียกเครือข่ายทุกคำขอและไม่โยนข้อผิดพลาด
    const is_sso_developer = (await ssoDeveloperSubs()).subs.has(row.sub);
    const manager: ManagerLevel = is_sso_developer
      ? "owner"
      : row.manager_is_owner === null
        ? "none"
        : row.manager_is_owner
          ? "owner"
          : "manager";
    return {
      id: row.id,
      school_id: row.school_id,
      roles: row.roles,
      permissions: row.permissions,
      manager,
      school_manager: row.is_school_manager,
      group_manager: row.is_group_manager,
      menu_grants: row.menu_grants ?? {},
    };
  },
  /** บันทึกข้อมูลล่าสุดจากส่วนกลางทุกครั้งที่เข้าสู่ระบบ (บทบาท สิทธิ์ และโรงเรียนอาจเปลี่ยนที่ส่วนกลาง) */
  async syncFromCentral(profile: CentralProfile): Promise<User> {
    const row = await repo.upsertBySub({
      sub: profile.sub,
      email: profile.email,
      name: profile.name,
      givenName: profile.given_name,
      familyName: profile.family_name,
      schoolId: profile.school_id,
      schoolCode: profile.school_code,
      schoolName: profile.school_name,
      roles: profile.roles,
      permissions: profile.permissions,
      loginAt: new Date(),
    });
    return toUser(row);
  },
};
