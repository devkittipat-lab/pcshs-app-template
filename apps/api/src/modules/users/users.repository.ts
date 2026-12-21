import { eq, sql } from "drizzle-orm";
import { app_managers, menu_grants, system_managers, users, type UserRow } from "@pcshs/db";
import type { PermissionMap } from "@pcshs/shared";
import { db, type Executor } from "../../lib/db";

export const users_repository = {
  async findById(id: string, executor: Executor = db): Promise<UserRow | undefined> {
    const [row] = await executor.select().from(users).where(eq(users.id, id));
    return row;
  },
  /**
   * ข้อมูลที่ใช้ตรวจสิทธิ์ทุกคำขอ รวมสถานะผู้จัดการระบบ/โรงเรียน/กลุ่มในคำสั่งเดียว
   * (manager_is_owner null = ไม่ได้เป็นผู้จัดการระบบ; school/group ใช้ exists แยกกัน ไม่ join เพื่อไม่ให้ได้หลายแถว; menu_grants = สิทธิ์เมนูที่ตรงกับผู้ใช้)
   */
  async findAccessById(id: string, executor: Executor = db) {
    const [row] = await executor
      .select({
        id: users.id,
        sub: users.sub,
        school_id: users.school_id,
        roles: users.roles,
        permissions: users.permissions,
        manager_is_owner: system_managers.is_owner,
        is_school_manager: sql<boolean>`exists (select 1 from ${app_managers} where ${app_managers.user_id} = ${users.id} and ${app_managers.level} = 'school')`,
        is_group_manager: sql<boolean>`exists (select 1 from ${app_managers} where ${app_managers.user_id} = ${users.id} and ${app_managers.level} = 'group')`,
        // สิทธิ์เมนูที่ Dev ให้ (auth.menu_grants) ที่ตรงกับผู้ใช้ รวม actions ต่อ resource เป็น jsonb ในคำสั่งเดียวกัน ไม่เพิ่มรอบเรียกฐานข้อมูล
        // ตรง = รายบุคคล · บทบาทที่ผู้ใช้มีใน users.roles · ระดับที่ผู้ใช้ถูกตั้งจริงใน app_managers (ไม่นับการเห็นเพราะเป็น Dev)
        menu_grants: sql<PermissionMap>`(
          select coalesce(jsonb_object_agg(t.resource, t.actions), '{}'::jsonb)
          from (
            select g.resource, array_agg(distinct a order by a) as actions
            from ${menu_grants} g, unnest(g.actions) as a
            where (g.kind = 'user' and g.user_id = ${users.id})
              or (g.kind = 'role' and g.target_code = any(${users.roles}))
              or (g.kind = 'level' and exists (select 1 from ${app_managers} m where m.user_id = ${users.id} and m.level = g.target_code))
            group by g.resource
          ) t
        )`,
      })
      .from(users)
      .leftJoin(system_managers, eq(system_managers.user_id, users.id))
      .where(eq(users.id, id));
    return row;
  },
  /** สร้างหรืออัปเดตผู้ใช้จากข้อมูลส่วนกลาง (จับคู่ด้วย sub) ในคำสั่งเดียว กันเข้าสู่ระบบพร้อมกันสองแท็บแล้วสร้างซ้ำ */
  async upsertBySub(
    user: {
      sub: string;
      email: string | null;
      name: string;
      givenName: string | null;
      familyName: string | null;
      schoolId: string | null;
      schoolCode: string | null;
      schoolName: string | null;
      roles: string[];
      permissions: PermissionMap;
      loginAt: Date;
    },
    executor: Executor = db,
  ): Promise<UserRow> {
    const values = {
      email: user.email,
      name: user.name,
      given_name: user.givenName,
      family_name: user.familyName,
      school_id: user.schoolId,
      school_code: user.schoolCode,
      school_name: user.schoolName,
      roles: user.roles,
      permissions: user.permissions,
      last_login_at: user.loginAt,
    };
    const [row] = await executor
      .insert(users)
      .values({ sub: user.sub, ...values })
      .onConflictDoUpdate({ target: users.sub, set: { ...values, updated_at: user.loginAt } })
      .returning();
    if (!row) throw new Error("upsert user returned no row");
    return row;
  },
};
