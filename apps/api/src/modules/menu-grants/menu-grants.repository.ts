import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { menu_grants, users } from "@pcshs/db";
import { MANAGER_CANDIDATE_LIMIT, type AccessAction, type MenuGrantKind, type MenuGrantTarget } from "@pcshs/shared";
import { db, type Executor } from "../../lib/db";

const listColumns = {
  id: menu_grants.id,
  resource: menu_grants.resource,
  kind: menu_grants.kind,
  target_code: menu_grants.target_code,
  user_id: menu_grants.user_id,
  user_name: users.name,
  user_email: users.email,
  user_school_name: users.school_name,
  actions: menu_grants.actions,
  updated_at: menu_grants.updated_at,
};
export type MenuGrantListRow = {
  id: string;
  resource: string;
  kind: MenuGrantKind;
  target_code: string | null;
  user_id: string | null;
  user_name: string | null;
  user_email: string | null;
  user_school_name: string | null;
  actions: AccessAction[];
  updated_at: Date;
};

function selectListRows(executor: Executor) {
  return executor.select(listColumns).from(menu_grants).leftJoin(users, eq(users.id, menu_grants.user_id));
}

/** % และ _ ที่ผู้ใช้พิมพ์ถือเป็นตัวอักษรธรรมดา */
const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;

/** เงื่อนไขหาแถวของ resource + ผู้รับนั้น */
function targetCondition(resource: string, target: MenuGrantTarget) {
  return target.kind === "user"
    ? and(eq(menu_grants.resource, resource), eq(menu_grants.kind, "user"), eq(menu_grants.user_id, target.user_id))
    : and(eq(menu_grants.resource, resource), eq(menu_grants.kind, target.kind), eq(menu_grants.target_code, target.code));
}

export const menu_grants_repository = {
  /** เรียง resource, kind (role, level, user) แล้วตามเวลาที่สร้าง */
  async list(): Promise<MenuGrantListRow[]> {
    return selectListRows(db).orderBy(
      asc(menu_grants.resource),
      sql`case ${menu_grants.kind} when 'role' then 0 when 'level' then 1 else 2 end`,
      asc(menu_grants.created_at),
    );
  },
  async findListRow(id: string, executor: Executor = db): Promise<MenuGrantListRow | undefined> {
    const [row] = await selectListRows(executor).where(eq(menu_grants.id, id));
    return row;
  },
  async userExists(user_id: string): Promise<boolean> {
    const [row] = await db.select({ id: users.id }).from(users).where(eq(users.id, user_id));
    return row !== undefined;
  },
  /**
   * สร้างหรือแทนที่ actions ในคำสั่งเดียว (on conflict) ปลอดภัยต่อการกดพร้อมกัน คืน id ของแถว
   * added_by คงเป็นคนแรกที่ให้สิทธิ์ ส่วน updated_at เปลี่ยนทุกครั้ง
   */
  async upsert(input: { resource: string; target: MenuGrantTarget; actions: AccessAction[]; added_by: string }): Promise<string> {
    const { resource, target, actions, added_by } = input;
    const set = { actions, updated_at: new Date() };
    const base = { resource, actions, added_by };
    const [row] =
      target.kind === "user"
        ? await db
            .insert(menu_grants)
            .values({ ...base, kind: "user", user_id: target.user_id })
            .onConflictDoUpdate({ target: [menu_grants.resource, menu_grants.user_id], set })
            .returning({ id: menu_grants.id })
        : await db
            .insert(menu_grants)
            .values({ ...base, kind: target.kind, target_code: target.code })
            .onConflictDoUpdate({ target: [menu_grants.resource, menu_grants.kind, menu_grants.target_code], set })
            .returning({ id: menu_grants.id });
    if (!row) throw new Error("upsert menu grant returned no row");
    return row.id;
  },
  /** ลบแถวของ resource + ผู้รับนั้น (ไม่มีแถวก็ไม่เป็นไร) */
  async deleteFor(resource: string, target: MenuGrantTarget): Promise<void> {
    await db.delete(menu_grants).where(targetCondition(resource, target));
  },
  async delete(id: string): Promise<boolean> {
    const rows = await db.delete(menu_grants).where(eq(menu_grants.id, id)).returning({ id: menu_grants.id });
    return rows.length > 0;
  },
  /** บัญชีที่เคยเข้าสู่ระบบทั้งหมด ค้นชื่อ/อีเมล (ว่าง = คนที่เข้าสู่ระบบล่าสุด) */
  async searchCandidates(q: string) {
    const pattern = likePattern(q);
    const match = q ? or(ilike(users.name, pattern), ilike(users.email, pattern)) : undefined;
    return db
      .select({ user_id: users.id, name: users.name, email: users.email, school_name: users.school_name })
      .from(users)
      .where(match)
      .orderBy(desc(users.last_login_at))
      .limit(MANAGER_CANDIDATE_LIMIT);
  },
};
