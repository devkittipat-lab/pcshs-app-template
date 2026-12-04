import { and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { app_managers, users } from "@pcshs/db";
import { MANAGER_CANDIDATE_LIMIT, type AppManagerLevel } from "@pcshs/shared";
import { db, type Executor } from "../../lib/db";

const adder = alias(users, "adder");

/** แถวรายชื่อที่ join แล้ว (alias ตามบทบาท: manager_* = บัญชีของผู้จัดการ, added_by_name = คนที่เพิ่ม) */
const listColumns = {
  id: app_managers.id,
  level: app_managers.level,
  user_id: app_managers.user_id,
  manager_name: users.name,
  manager_email: sql<string | null>`coalesce(${users.email}, ${app_managers.email})`.as("manager_email"),
  manager_school_name: users.school_name,
  added_by_name: adder.name,
  created_at: app_managers.created_at,
};
export type AppManagerListRow = {
  id: string;
  level: AppManagerLevel;
  user_id: string | null;
  manager_name: string | null;
  manager_email: string | null;
  manager_school_name: string | null;
  added_by_name: string | null;
  created_at: Date;
};

function selectListRows(executor: Executor) {
  return executor
    .select(listColumns)
    .from(app_managers)
    .leftJoin(users, eq(users.id, app_managers.user_id))
    .leftJoin(adder, eq(adder.id, app_managers.added_by));
}

/** % และ _ ที่ผู้ใช้พิมพ์ถือเป็นตัวอักษรธรรมดา */
const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;

export const app_managers_repository = {
  /** เรียง level แล้วตามเวลาที่เพิ่ม */
  async list(): Promise<AppManagerListRow[]> {
    return selectListRows(db).orderBy(asc(app_managers.level), asc(app_managers.created_at));
  },
  async findListRow(id: string, executor: Executor = db): Promise<AppManagerListRow | undefined> {
    const [row] = await selectListRows(executor).where(eq(app_managers.id, id));
    return row;
  },
  /** ระดับนี้มีแถวที่ user_id นี้ หรืออีเมลนี้ (ตัวพิมพ์เล็ก) อยู่แล้วไหม */
  async existsFor(level: AppManagerLevel, match: { user_id?: string | null; email?: string | null }): Promise<boolean> {
    const conditions: SQL[] = [];
    if (match.user_id) conditions.push(eq(app_managers.user_id, match.user_id));
    if (match.email) conditions.push(eq(app_managers.email, match.email));
    const condition = or(...conditions);
    if (!condition) return false;
    const [row] = await db
      .select({ id: app_managers.id })
      .from(app_managers)
      .where(and(eq(app_managers.level, level), condition))
      .limit(1);
    return row !== undefined;
  },
  /** เพิ่มผู้จัดการ คืน id หรือ null ถ้าซ้ำ (ชน unique ของ level + user_id / email) */
  async insert(values: { level: AppManagerLevel; user_id: string | null; email: string | null; added_by: string }): Promise<string | null> {
    const [row] = await db.insert(app_managers).values(values).onConflictDoNothing().returning({ id: app_managers.id });
    return row?.id ?? null;
  },
  async delete(id: string): Promise<boolean> {
    const rows = await db.delete(app_managers).where(eq(app_managers.id, id)).returning({ id: app_managers.id });
    return rows.length > 0;
  },
  async findUserEmail(user_id: string): Promise<{ id: string; email: string | null } | undefined> {
    const [row] = await db.select({ id: users.id, email: users.email }).from(users).where(eq(users.id, user_id));
    return row;
  },
  /** บัญชีที่อีเมลตรง (เทียบตัวพิมพ์เล็ก) เอาไม่เกิน 2 รายการ พอรู้ว่าตรงหนึ่งหรือกำกวม */
  async findUsersByEmail(email: string): Promise<{ id: string }[]> {
    return db.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${email}`).limit(2);
  },
  /** ผู้ที่เลือกเป็นผู้จัดการระดับนี้ได้: ค้นชื่อ/อีเมล ตัดคนที่เป็นระดับนี้หรือมีคำเชิญอีเมลระดับนี้ค้างอยู่แล้ว */
  async searchCandidates(level: AppManagerLevel, q: string) {
    const pattern = likePattern(q);
    const match = q ? or(ilike(users.name, pattern), ilike(users.email, pattern)) : undefined;
    const taken = sql`exists (
      select 1 from ${app_managers}
      where ${app_managers.level} = ${level}
        and (${app_managers.user_id} = ${users.id} or ${app_managers.email} = lower(${users.email}))
    )`;
    return db
      .select({ user_id: users.id, name: users.name, email: users.email, school_name: users.school_name })
      .from(users)
      .where(and(match, sql`not ${taken}`))
      .orderBy(desc(users.last_login_at))
      .limit(MANAGER_CANDIDATE_LIMIT);
  },
  /**
   * ผูกคำเชิญอีเมลที่ยังไม่มี user_id เข้ากับบัญชีนี้ ผูกได้หลายแถว (คนละระดับ)
   * ข้ามแถวของระดับที่บัญชีนี้เป็นผู้จัดการอยู่แล้ว คืนจำนวนแถวที่ผูก
   */
  async bindPendingEmail(user_id: string, email: string): Promise<number> {
    const rows = await db
      .update(app_managers)
      // ผูกแล้วล้างอีเมลของคำเชิญ: อีเมลของคนที่มีบัญชีอยู่ที่ users.email ที่เดียว (CONVENTIONS 6.6.5)
      .set({ user_id, email: null })
      .where(
        and(
          isNull(app_managers.user_id),
          eq(app_managers.email, email),
          sql`not exists (select 1 from ${app_managers} m where m.user_id = ${user_id} and m.level = ${app_managers.level})`,
        ),
      )
      .returning({ id: app_managers.id });
    return rows.length;
  },
};
