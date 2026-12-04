import { sql } from "drizzle-orm";
import { status_daily } from "@pcshs/db";
import type { StatusComponent } from "@pcshs/shared";
import { db } from "../../lib/db";

/** วันนี้ตามเวลาประเทศไทย (ตารางเก็บวันเป็นเวลาไทย เพื่อให้ตรงกับที่ผู้ใช้เห็น) */
const TODAY = sql`(now() at time zone 'Asia/Bangkok')::date`;

export type DailyRow = { component: StatusComponent; day: string; ok_count: number; total_count: number; first_at: Date };
export type DatabaseStats = { size_bytes: number; connections: number; max_connections: number };

/** db.execute คืนแถวแบบไม่มีชนิด: ชนิดของแต่ละคอลัมน์กำหนดด้วย cast ในคำสั่ง SQL ของแต่ละเมธอด */
function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  const rows = (result as { rows?: unknown }).rows;
  return Array.isArray(rows) ? (rows as T[]) : [];
}

export const server_status_repository = {
  /** บันทึกผลตรวจหนึ่งครั้งของหลายส่วนลงแถวของวันนี้ (บวกเพิ่ม) */
  async record(results: ReadonlyArray<{ component: StatusComponent; ok: boolean }>): Promise<void> {
    await db
      .insert(status_daily)
      .values(results.map((result) => ({ component: result.component, day: TODAY, ok_count: result.ok ? 1 : 0, total_count: 1 })))
      .onConflictDoUpdate({
        target: [status_daily.component, status_daily.day],
        set: { ok_count: sql`${status_daily.ok_count} + excluded.ok_count`, total_count: sql`${status_daily.total_count} + 1` },
      });
  },
  /** แถวของ `days` วันล่าสุด (รวมวันนี้) */
  async history(days: number): Promise<DailyRow[]> {
    const result = await db.execute(sql`
      select component, to_char(day, 'YYYY-MM-DD') as day, ok_count, total_count, first_at
      from ${status_daily}
      where day > ${TODAY} - ${days}::int
      order by day
    `);
    return rowsOf<DailyRow>(result).map((row) => ({ ...row, first_at: new Date(row.first_at) }));
  },
  /** วันนี้ตามเวลาประเทศไทย (YYYY-MM-DD) และจำนวนนาทีที่ผ่านไปของวันนี้ */
  async today(): Promise<{ date: string; minutes_elapsed: number }> {
    const result = await db.execute(sql`
      select to_char(${TODAY}, 'YYYY-MM-DD') as date,
             (extract(epoch from (now() at time zone 'Asia/Bangkok') - date_trunc('day', now() at time zone 'Asia/Bangkok')) / 60)::int as minutes_elapsed
    `);
    const [row] = rowsOf<{ date: string; minutes_elapsed: number }>(result);
    if (!row) throw new Error("status today query returned no row");
    return { date: row.date, minutes_elapsed: Number(row.minutes_elapsed) };
  },
  async databaseStats(): Promise<DatabaseStats> {
    const result = await db.execute(sql`
      select pg_database_size(current_database())::float8 as size_bytes,
             (select count(*) from pg_stat_activity where datname = current_database())::int as connections,
             current_setting('max_connections')::int as max_connections
    `);
    const [row] = rowsOf<DatabaseStats>(result);
    if (!row) throw new Error("database stats query returned no row");
    return { size_bytes: Number(row.size_bytes), connections: Number(row.connections), max_connections: Number(row.max_connections) };
  },
};
