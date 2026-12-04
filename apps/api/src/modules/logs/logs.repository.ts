import { and, desc, eq, gte, ilike, isNotNull, lt, or, sql, type SQL } from "drizzle-orm";
import { request_logs, users } from "@pcshs/db";
import type { LogFilter, ThreatType } from "@pcshs/shared";
import { db } from "../../lib/db";

export type NewRequestLog = {
  method: string;
  path: string;
  status: number;
  duration_ms: number;
  user_id: string | null;
  ip: string;
  user_agent: string;
  threat: ThreatType | null;
  detail: string | null;
  created_at: Date;
};

const hoursAgo = (hours: number) => sql`now() - make_interval(hours => ${hours})`;

export const logs_repository = {
  async insertMany(rows: NewRequestLog[]): Promise<void> {
    if (rows.length > 0) await db.insert(request_logs).values(rows);
  },
  async list(query: { filter: LogFilter; q: string; before?: number; limit: number }) {
    const conditions: SQL[] = [];
    if (query.filter === "errors") conditions.push(gte(request_logs.status, 400));
    if (query.filter === "threats") conditions.push(isNotNull(request_logs.threat));
    if (query.q) {
      // % และ _ ที่ผู้ใช้พิมพ์ถือเป็นตัวอักษรธรรมดา
      const pattern = `%${query.q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
      const match = or(ilike(request_logs.path, pattern), ilike(request_logs.ip, pattern));
      if (match) conditions.push(match);
    }
    if (query.before) conditions.push(lt(request_logs.id, query.before));
    return db
      .select({
        id: request_logs.id,
        created_at: request_logs.created_at,
        method: request_logs.method,
        path: request_logs.path,
        status: request_logs.status,
        duration_ms: request_logs.duration_ms,
        user_name: users.name,
        ip: request_logs.ip,
        user_agent: request_logs.user_agent,
        threat: request_logs.threat,
        detail: request_logs.detail,
      })
      .from(request_logs)
      .leftJoin(users, eq(users.id, request_logs.user_id))
      .where(and(...conditions))
      .orderBy(desc(request_logs.id))
      .limit(query.limit + 1);
  },
  async threatsByType(hours: number) {
    return db
      .select({ type: request_logs.threat, count: sql<number>`count(*)::int` })
      .from(request_logs)
      .where(and(isNotNull(request_logs.threat), gte(request_logs.created_at, hoursAgo(hours))))
      .groupBy(request_logs.threat);
  },
  async threatTopIps(hours: number, limit: number) {
    return db
      .select({
        ip: request_logs.ip,
        count: sql<number>`count(*)::int`,
        last_at: sql<Date>`max(${request_logs.created_at})`,
        types: sql<ThreatType[]>`array_agg(distinct ${request_logs.threat})`,
      })
      .from(request_logs)
      .where(and(isNotNull(request_logs.threat), gte(request_logs.created_at, hoursAgo(hours))))
      .groupBy(request_logs.ip)
      .orderBy(sql`count(*) desc`)
      .limit(limit);
  },
  /** IP ที่ได้ 401/403 ตั้งแต่ `minimum` ครั้งขึ้นไป */
  async deniedIps(hours: number, minimum: number, limit: number) {
    return db
      .select({ ip: request_logs.ip, count: sql<number>`count(*)::int`, last_at: sql<Date>`max(${request_logs.created_at})` })
      .from(request_logs)
      .where(and(or(eq(request_logs.status, 401), eq(request_logs.status, 403)), gte(request_logs.created_at, hoursAgo(hours))))
      .groupBy(request_logs.ip)
      .having(sql`count(*) >= ${minimum}`)
      .orderBy(sql`count(*) desc`)
      .limit(limit);
  },
  /** จำนวนคำขอน่าสงสัยต่อวัน (เวลาไทย) ของ `days` วันล่าสุด */
  async threatsDaily(days: number) {
    const day = sql<string>`to_char((${request_logs.created_at} at time zone 'Asia/Bangkok')::date, 'YYYY-MM-DD')`;
    return db
      .select({ date: day, count: sql<number>`count(*)::int` })
      .from(request_logs)
      .where(and(isNotNull(request_logs.threat), gte(request_logs.created_at, sql`now() - make_interval(days => ${days})`)))
      .groupBy(day);
  },
  async purgeOlderThan(days: number): Promise<void> {
    await db.delete(request_logs).where(lt(request_logs.created_at, sql`now() - make_interval(days => ${days})`));
  },
};
