import { and, count, desc, eq, isNotNull, or, sql, type SQL } from "drizzle-orm";
import { union } from "drizzle-orm/pg-core";
import { examples, users } from "@pcshs/db";
import type { ExampleStatus } from "@pcshs/shared";
import { db, type Executor } from "../../lib/db";

/**
 * ชื่อโรงเรียนของรายการ: หาจาก school_id ของรายการในตาราง users (ที่เก็บเดียวของข้อมูลโรงเรียนจากระบบกลาง ไม่มีตารางโรงเรียน)
 * ไม่ใช้โรงเรียนของผู้สร้าง เพราะผู้จัดการกลุ่มและ Dev เพิ่มรายการให้โรงเรียนอื่นได้
 */
const ITEM_SCHOOL_NAME = sql<string | null>`(select max(u.school_name) from users u where u.school_id = ${examples.school_id})`;

/** คอลัมน์ที่คืนทุก query (join ชื่อผู้สร้างจาก users ตั้ง alias ตาม CONVENTIONS 4.2) */
const EXAMPLE_COLUMNS = {
  id: examples.id,
  school_id: examples.school_id,
  item_school_name: ITEM_SCHOOL_NAME.as("item_school_name"),
  title: examples.title,
  detail: examples.detail,
  status: examples.status,
  created_by: examples.created_by,
  creator_name: users.name,
  created_at: examples.created_at,
  updated_at: examples.updated_at,
};

export type ExampleWithCreatorRow = {
  id: string;
  school_id: string;
  item_school_name: string | null;
  title: string;
  detail: string;
  status: ExampleStatus;
  created_by: string;
  creator_name: string;
  created_at: Date;
  updated_at: Date;
};

/**
 * ขอบเขตของแถวที่ผู้เรียกแตะได้ (service เป็นคนประกอบจากสิทธิ์ ไม่ใช่จาก request) รวมกันแบบ "หรือ"
 *   all        = ทุกแถว (ผู้จัดการกลุ่ม)
 *   school_id  = แถวของโรงเรียนนี้ (ผู้จัดการโรงเรียน)
 *   created_by = แถวที่ผู้ใช้นี้สร้างเอง
 * ไม่มีสักข้อ = ไม่เข้าถึงแถวใดเลย (ผู้เรียก service ต้องไม่เรียก repository ในกรณีนี้)
 */
export type Reach = { all?: boolean; school_id?: string; created_by?: string };

/** เงื่อนไขขอบเขตใน where ของคำสั่งเอง (ไม่ตรวจก่อนแล้วค่อยทำ) ว่างเปล่า = เป็นเท็จเสมอ */
function reachCondition(reach: Reach): SQL {
  if (reach.all) return sql`true`;
  const parts: SQL[] = [];
  if (reach.school_id) parts.push(eq(examples.school_id, reach.school_id));
  if (reach.created_by) parts.push(eq(examples.created_by, reach.created_by));
  return or(...parts) ?? sql`false`;
}

export const examples_repository = {
  /** `reach` ของรายการ (mine = created_by, school = school_id, all = all) กับตัวกรองเพิ่ม (สถานะ, โรงเรียนเมื่อเป็น all) */
  async list(filter: { reach: Reach; status?: ExampleStatus; school_id?: string; limit: number; offset: number }) {
    const conditions: SQL[] = [reachCondition(filter.reach)];
    if (filter.status) conditions.push(eq(examples.status, filter.status));
    if (filter.school_id) conditions.push(eq(examples.school_id, filter.school_id));
    const where = and(...conditions);
    const [rows, [total]] = await Promise.all([
      db
        .select(EXAMPLE_COLUMNS)
        .from(examples)
        .innerJoin(users, eq(users.id, examples.created_by))
        .where(where)
        .orderBy(desc(examples.created_at), desc(examples.id))
        .limit(filter.limit)
        .offset(filter.offset),
      db.select({ value: count() }).from(examples).where(where),
    ]);
    return { rows: rows satisfies ExampleWithCreatorRow[], total: total?.value ?? 0 };
  },
  /**
   * โรงเรียนที่แอปรู้จัก = โรงเรียนของบัญชีใน users รวมกับโรงเรียนที่มีรายการ พร้อมจำนวนรายการ (0 ได้) ใช้กับผู้จัดการกลุ่มและ Dev เท่านั้น
   * known = รายชื่อ school_id ที่ไม่ซ้ำ (union ตัดซ้ำให้) ชื่อเลือกด้วย max จาก users
   */
  async listSchools(): Promise<{ school_id: string; school_name: string | null; count: number }[]> {
    const from_users = db.select({ school_id: sql<string>`${users.school_id}`.as("school_id") }).from(users).where(isNotNull(users.school_id));
    const from_items = db.select({ school_id: examples.school_id }).from(examples);
    const known = union(from_users, from_items).as("known");
    return db
      .select({
        school_id: known.school_id,
        school_name: sql<string | null>`(select max(u.school_name) from users u where u.school_id = ${known.school_id})`,
        count: sql<number>`(select count(*)::int from examples e where e.school_id = ${known.school_id})`,
      })
      .from(known)
      .orderBy(sql`2 asc nulls last`, known.school_id);
  },
  /** แอปรู้จักโรงเรียนนี้ไหม (มีบัญชีของโรงเรียนนี้เคยเข้าสู่ระบบ หรือมีรายการอยู่แล้ว) */
  async schoolExists(school_id: string): Promise<boolean> {
    const [row] = await db
      .select({ found: sql<boolean>`exists (select 1 from users u where u.school_id = ${school_id}) or exists (select 1 from examples e where e.school_id = ${school_id})` })
      .from(sql`(select 1) as one`);
    return row?.found === true;
  },
  async findById(id: string, reach: Reach, executor: Executor = db): Promise<ExampleWithCreatorRow | undefined> {
    const [row] = await executor
      .select(EXAMPLE_COLUMNS)
      .from(examples)
      .innerJoin(users, eq(users.id, examples.created_by))
      .where(and(eq(examples.id, id), reachCondition(reach)));
    return row;
  },
  /** school_id ของรายการใหม่มาจากโรงเรียนของผู้สร้างตามส่วนกลาง (service ส่งมา) */
  async insert(example: { schoolId: string; title: string; detail: string; status: ExampleStatus; createdBy: string }) {
    const [row] = await db
      .insert(examples)
      .values({
        school_id: example.schoolId,
        title: example.title,
        detail: example.detail,
        status: example.status,
        created_by: example.createdBy,
      })
      .returning({ id: examples.id });
    if (!row) throw new Error("insert example returned no row");
    return row;
  },
  /** แก้เฉพาะช่องที่ส่งมา ขอบเขตอยู่ใน where ของคำสั่ง คืน undefined เมื่อไม่พบหรืออยู่นอกขอบเขต */
  async update(id: string, reach: Reach, patch: { title?: string; detail?: string; status?: ExampleStatus }) {
    const [row] = await db
      .update(examples)
      .set({ ...patch, updated_at: new Date() })
      .where(and(eq(examples.id, id), reachCondition(reach)))
      .returning({ id: examples.id });
    return row;
  },
  async delete(id: string, reach: Reach) {
    const [row] = await db
      .delete(examples)
      .where(and(eq(examples.id, id), reachCondition(reach)))
      .returning({ id: examples.id });
    return row;
  },
};
