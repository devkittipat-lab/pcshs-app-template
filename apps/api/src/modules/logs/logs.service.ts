import { LOG_RETENTION_DAYS, THREAT_TYPES, type ListLogsQuery, type RequestLogPage, type ThreatSummary, type ThreatType } from "@pcshs/shared";
import { logs_repository as repo, type NewRequestLog } from "./logs.repository";

/** เขียนลงฐานข้อมูลเป็นชุด ไม่เขียนทีละคำขอ (ไม่ให้การบันทึกทำให้ทุกคำขอช้าลง) */
const FLUSH_MS = 2000;
const FLUSH_SIZE = 100;
/** ฐานข้อมูลล่มนาน: เก็บในหน่วยความจำไม่เกินเท่านี้ ที่เกินทิ้ง */
const BUFFER_LIMIT = 2000;
const PURGE_INTERVAL_MS = 6 * 60 * 60 * 1000;
const THREAT_WINDOW_HOURS = 24;
const DENIED_MINIMUM = 10;
const DAILY_DAYS = 14;

let buffer: NewRequestLog[] = [];
let flushing = false;

async function flush(): Promise<void> {
  if (flushing || buffer.length === 0) return;
  flushing = true;
  const rows = buffer;
  buffer = [];
  try {
    await repo.insertMany(rows);
  } catch (error) {
    console.error("[logs] บันทึกการใช้งานไม่ได้:", error instanceof Error ? error.message : error);
    // ลองใหม่รอบหน้า (ไม่เกินขนาดที่กำหนด)
    buffer = [...rows, ...buffer].slice(-BUFFER_LIMIT);
  } finally {
    flushing = false;
  }
}

function lastDays(count: number): string[] {
  const today = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  const base = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: count }, (_item, index) => new Date(base - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10));
}

export const logs_service = {
  /** รับบันทึกจาก middleware (ไม่รอฐานข้อมูล) */
  enqueue(row: NewRequestLog): void {
    if (buffer.length >= BUFFER_LIMIT) return;
    buffer.push(row);
    if (buffer.length >= FLUSH_SIZE) void flush();
  },
  /** เริ่มเขียนเป็นรอบ และลบบันทึกที่เก่ากว่ากำหนด (เรียกครั้งเดียวตอน API เริ่มทำงาน) */
  start(): void {
    setInterval(() => void flush(), FLUSH_MS).unref();
    const purge = () => repo.purgeOlderThan(LOG_RETENTION_DAYS).catch((error: unknown) => console.error("[logs] ลบบันทึกเก่าไม่สำเร็จ", error));
    void purge();
    setInterval(() => void purge(), PURGE_INTERVAL_MS).unref();
  },
  async list(query: ListLogsQuery): Promise<RequestLogPage> {
    const rows = await repo.list(query);
    const items = rows.slice(0, query.limit);
    return {
      items: items.map((row) => ({ ...row, created_at: row.created_at.toISOString() })),
      next_before: rows.length > query.limit ? (items[items.length - 1]?.id ?? null) : null,
    };
  },
  async threatSummary(): Promise<ThreatSummary> {
    const [by_type_rows, top_ips, denied_ips, daily_rows] = await Promise.all([
      repo.threatsByType(THREAT_WINDOW_HOURS),
      repo.threatTopIps(THREAT_WINDOW_HOURS, 10),
      repo.deniedIps(THREAT_WINDOW_HOURS, DENIED_MINIMUM, 10),
      repo.threatsDaily(DAILY_DAYS),
    ]);
    const counts = new Map(by_type_rows.map((row) => [row.type, row.count]));
    const by_type = THREAT_TYPES.map((type) => ({ type, count: counts.get(type) ?? 0 }));
    const daily_counts = new Map(daily_rows.map((row) => [row.date, row.count]));
    return {
      window_hours: THREAT_WINDOW_HOURS,
      total: by_type.reduce((sum, item) => sum + item.count, 0),
      by_type,
      top_ips: top_ips.map((row) => ({
        ip: row.ip,
        count: row.count,
        last_at: new Date(row.last_at).toISOString(),
        types: row.types.filter((type): type is ThreatType => (THREAT_TYPES as readonly string[]).includes(type)),
      })),
      denied_ips: denied_ips.map((row) => ({ ip: row.ip, count: row.count, last_at: new Date(row.last_at).toISOString() })),
      daily: lastDays(DAILY_DAYS).map((date) => ({ date, count: daily_counts.get(date) ?? 0 })),
    };
  },
};
