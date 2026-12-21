import { and, desc, eq, ilike, inArray, isNull, notInArray, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { system_managers, users } from "@pcshs/db";
import { MANAGER_CANDIDATE_LIMIT } from "@pcshs/shared";
import { db, type Executor } from "../../lib/db";

/** ใช้ล็อกการตั้งผู้จัดการระบบคนแรก (advisory lock ระดับ transaction) กันกดพร้อมกัน */
const CLAIM_LOCK_KEY = 74_201_001;

const adder = alias(users, "adder");

/** แถวรายชื่อที่ join แล้ว (alias ตามบทบาท: manager_* = บัญชีของผู้จัดการ, added_by_name = คนที่เพิ่ม) */
const listColumns = {
  id: system_managers.id,
  user_id: system_managers.user_id,
  manager_name: users.name,
  manager_email: sql<string | null>`coalesce(${users.email}, ${system_managers.email})`.as("manager_email"),
  manager_school_name: users.school_name,
  is_owner: system_managers.is_owner,
  added_by_name: adder.name,
  created_at: system_managers.created_at,
};
export type ManagerListRow = {
  id: string;
  user_id: string | null;
  manager_name: string | null;
  manager_email: string | null;
  manager_school_name: string | null;
  is_owner: boolean;
  added_by_name: string | null;
  created_at: Date;
};

function selectListRows(executor: Executor) {
  return executor
    .select(listColumns)
    .from(system_managers)
    .leftJoin(users, eq(users.id, system_managers.user_id))
    .leftJoin(adder, eq(adder.id, system_managers.added_by));
}

/** % และ _ ที่ผู้ใช้พิมพ์ถือเป็นตัวอักษรธรรมดา */
const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;

export const system_managers_repository = {
  async hasAny(executor: Executor = db): Promise<boolean> {
    const [row] = await executor.select({ id: system_managers.id }).from(system_managers).limit(1);
    return row !== undefined;
  },
  /** เรียงเจ้าของก่อน แล้วตามเวลาที่เพิ่ม */
  async list(): Promise<ManagerListRow[]> {
    return selectListRows(db).orderBy(desc(system_managers.is_owner), system_managers.created_at);
  },
  async findListRow(id: string, executor: Executor = db): Promise<ManagerListRow | undefined> {
    const [row] = await selectListRows(executor).where(eq(system_managers.id, id));
    return row;
  },
  async findById(id: string): Promise<{ id: string; is_owner: boolean } | undefined> {
    const [row] = await db.select({ id: system_managers.id, is_owner: system_managers.is_owner }).from(system_managers).where(eq(system_managers.id, id));
    return row;
  },
  /**
   * ตั้งเจ้าของคนแรก: ล็อกแล้วตรวจว่าตารางยังว่างและเพิ่มในธุรกรรมเดียว (partial unique index ของเจ้าของเป็นด่านสุดท้าย)
   * คืน id ของแถวที่สร้าง หรือ null ถ้ามีผู้จัดการอยู่แล้ว
   */
  async claimFirst(user_id: string): Promise<string | null> {
    return db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(${CLAIM_LOCK_KEY})`);
      if (await this.hasAny(tx)) return null;
      const [row] = await tx.insert(system_managers).values({ user_id, is_owner: true }).onConflictDoNothing().returning({ id: system_managers.id });
      return row?.id ?? null;
    });
  },
  /** แถวที่มี user_id นี้ หรืออีเมลนี้ (ตัวพิมพ์เล็ก) อยู่แล้วไหม */
  async existsFor(match: { user_id?: string | null; email?: string | null }): Promise<boolean> {
    const conditions: SQL[] = [];
    if (match.user_id) conditions.push(eq(system_managers.user_id, match.user_id));
    if (match.email) conditions.push(eq(system_managers.email, match.email));
    const condition = or(...conditions);
    if (!condition) return false;
    const [row] = await db.select({ id: system_managers.id }).from(system_managers).where(condition).limit(1);
    return row !== undefined;
  },
  /** เพิ่มผู้จัดการ (ไม่ใช่เจ้าของ) คืน id หรือ null ถ้าซ้ำ (ชน unique ของ user_id / email) */
  async insert(values: { user_id: string | null; email: string | null; added_by: string }): Promise<string | null> {
    const [row] = await db.insert(system_managers).values({ ...values, is_owner: false }).onConflictDoNothing().returning({ id: system_managers.id });
    return row?.id ?? null;
  },
  /** ลบเฉพาะผู้จัดการที่ไม่ใช่เจ้าของ คืน true ถ้าลบได้ */
  async deleteNonOwner(id: string): Promise<boolean> {
    const rows = await db
      .delete(system_managers)
      .where(and(eq(system_managers.id, id), eq(system_managers.is_owner, false)))
      .returning({ id: system_managers.id });
    return rows.length > 0;
  },
  async findUserEmail(user_id: string): Promise<{ id: string; email: string | null } | undefined> {
    const [row] = await db.select({ id: users.id, email: users.email }).from(users).where(eq(users.id, user_id));
    return row;
  },
  async findUserSub(user_id: string): Promise<string | undefined> {
    const [row] = await db.select({ sub: users.sub }).from(users).where(eq(users.id, user_id));
    return row?.sub;
  },
  /** บัญชีในแอปนี้ที่ sub ตรง (ใช้แสดงผู้ดูแล SSO ชื่อ/อีเมลอ่านจากตาราง users ไม่เก็บเพิ่ม) */
  async findUsersBySubs(subs: readonly string[]): Promise<{ user_id: string; name: string; email: string | null; school_name: string | null }[]> {
    if (subs.length === 0) return [];
    return db
      .select({ user_id: users.id, name: users.name, email: users.email, school_name: users.school_name })
      .from(users)
      .where(inArray(users.sub, [...subs]))
      .orderBy(users.name);
  },
  /** บัญชีที่อีเมลตรง (เทียบตัวพิมพ์เล็ก) เอาไม่เกิน 2 รายการ พอรู้ว่าตรงหนึ่งหรือกำกวม */
  async findUsersByEmail(email: string): Promise<{ id: string }[]> {
    return db.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${email}`).limit(2);
  },
  /** ผู้ที่เลือกเป็นผู้จัดการได้: ค้นชื่อ/อีเมล ตัดคนที่เป็นผู้จัดการหรือมีคำเชิญอีเมลค้างอยู่แล้ว */
  async searchCandidates(q: string, exclude_subs: readonly string[] = []) {
    const pattern = likePattern(q);
    const match = q ? or(ilike(users.name, pattern), ilike(users.email, pattern)) : undefined;
    const taken = sql`exists (select 1 from ${system_managers} where ${system_managers.user_id} = ${users.id} or ${system_managers.email} = lower(${users.email}))`;
    return db
      .select({ user_id: users.id, name: users.name, email: users.email, school_name: users.school_name })
      .from(users)
      .where(and(match, sql`not ${taken}`, exclude_subs.length > 0 ? notInArray(users.sub, [...exclude_subs]) : undefined))
      .orderBy(desc(users.last_login_at))
      .limit(MANAGER_CANDIDATE_LIMIT);
  },
  /** ผูกคำเชิญอีเมลที่ยังไม่มี user_id เข้ากับบัญชีนี้ (ข้ามถ้าบัญชีนี้เป็นผู้จัดการอยู่แล้ว) คืนจำนวนแถวที่ผูก */
  async bindPendingEmail(user_id: string, email: string): Promise<number> {
    const rows = await db
      .update(system_managers)
      .set({ user_id, email: null })
      .where(
        and(
          isNull(system_managers.user_id),
          eq(system_managers.email, email),
          sql`not exists (select 1 from ${system_managers} m where m.user_id = ${user_id})`,
        ),
      )
      .returning({ id: system_managers.id });
    return rows.length;
  },
};
