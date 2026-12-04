import { statfs } from "node:fs/promises";
import os from "node:os";
import { STATUS_COMPONENTS, STATUS_WINDOW_DAYS, type ServerStatusResponse, type ServerUsage, type StatusComponent, type StatusComponentHistory, type StatusDay } from "@pcshs/shared";
import { auth_service } from "../auth/auth.service";
import { server_status_repository as repo, type DailyRow } from "./server-status.repository";
import { status_repository } from "./status.repository";

/** ตรวจและบันทึกสถานะทุกเท่านี้ */
const SAMPLE_MS = 60_000;
const MINUTES_PER_DAY = 1440;
const STARTED_AT = new Date();

type CpuTimes = { idle: number; total: number };
function cpuTimes(): CpuTimes {
  let idle = 0;
  let total = 0;
  for (const cpu of os.cpus()) {
    idle += cpu.times.idle;
    total += cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.irq + cpu.times.idle;
  }
  return { idle, total };
}
let previous_cpu = cpuTimes();
/** การใช้ CPU เฉลี่ยของรอบตรวจล่าสุด (คิดจากผลต่างของเวลาทำงานกับเวลาว่างระหว่างสองรอบ) */
let cpu_usage_percent: number | null = null;
/** ผลตรวจครั้งล่าสุดของแต่ละส่วน (ก่อนรอบแรกถือว่าปกติเฉพาะ API) */
const latest: Record<StatusComponent, boolean> = { api: true, database: true, central: true };

const round1 = (value: number) => Math.round(value * 10) / 10;
const percent = (part: number, whole: number) => (whole > 0 ? round1(Math.min(100, Math.max(0, (part / whole) * 100))) : 0);

async function pingDatabase(): Promise<number | null> {
  const started = performance.now();
  try {
    await status_repository.ping();
    return Math.round(performance.now() - started);
  } catch {
    return null;
  }
}

/** ตรวจหนึ่งรอบ: ฐานข้อมูล ระบบกลาง และ CPU แล้วบันทึกลงสรุปรายวัน (ฐานข้อมูลล่มก็บันทึกไม่ได้ นาทีนั้นจะนับเป็นช่วงที่ไม่มีข้อมูล) */
async function sample(): Promise<void> {
  const now_cpu = cpuTimes();
  const total = now_cpu.total - previous_cpu.total;
  if (total > 0) cpu_usage_percent = percent(total - (now_cpu.idle - previous_cpu.idle), total);
  previous_cpu = now_cpu;

  const [database_latency, central_ok] = await Promise.all([pingDatabase(), auth_service.isCentralReachable()]);
  latest.database = database_latency !== null;
  latest.central = central_ok;
  try {
    await repo.record([
      { component: "api", ok: true },
      { component: "database", ok: latest.database },
      { component: "central", ok: latest.central },
    ]);
  } catch (error) {
    console.error("[status] บันทึกสถานะรายวันไม่ได้:", error instanceof Error ? error.message : error);
  }
}

/** เริ่มตรวจสถานะเป็นรอบ (เรียกครั้งเดียวตอน API เริ่มทำงาน) */
export function startStatusSampler(): void {
  void sample();
  setInterval(() => void sample(), SAMPLE_MS).unref();
}

/**
 * ร้อยละของเวลาที่ใช้งานได้ในหนึ่งวัน
 * API: นาทีที่มีการตรวจ เทียบกับนาทีที่ควรมี (ตั้งแต่ตรวจครั้งแรกของวันถึงสิ้นวันหรือถึงตอนนี้) นาทีที่หายไป = API ไม่ได้ทำงาน
 * ส่วนอื่น: ครั้งที่ปกติ เทียบกับครั้งที่ตรวจ
 */
function dayPercent(row: DailyRow, is_today: boolean, minutes_elapsed_today: number): number {
  if (row.component !== "api") return percent(row.ok_count, row.total_count);
  const end_minute = is_today ? minutes_elapsed_today : MINUTES_PER_DAY;
  // นาทีของวัน (เวลาไทย = UTC+7) ที่ตรวจครั้งแรก
  const first_minute = ((row.first_at.getUTCHours() + 7) % 24) * 60 + row.first_at.getUTCMinutes();
  return percent(row.total_count, Math.max(1, end_minute - first_minute));
}

function lastDays(today: string, count: number): string[] {
  const base = new Date(`${today}T00:00:00Z`);
  return Array.from({ length: count }, (_item, index) => new Date(base.getTime() - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10));
}

async function usage(): Promise<ServerUsage> {
  const total_memory = os.totalmem();
  const used_memory = total_memory - os.freemem();
  const process_memory = process.memoryUsage();
  const [load_1 = 0, load_5 = 0, load_15 = 0] = os.loadavg();
  const disk = await statfs(process.cwd())
    .then((stats) => {
      const total_bytes = stats.blocks * stats.bsize;
      const used_bytes = total_bytes - stats.bavail * stats.bsize;
      return { total_bytes, used_bytes, used_percent: percent(used_bytes, total_bytes) };
    })
    .catch(() => null);
  const latency_ms = await pingDatabase();
  const database = latency_ms === null ? null : await repo.databaseStats().then((stats) => ({ ...stats, latency_ms })).catch(() => null);
  return {
    host: { platform: os.platform(), arch: os.arch(), node_version: process.version, cpu_count: os.cpus().length, cpu_model: os.cpus()[0]?.model ?? "" },
    uptime: { system_seconds: Math.round(os.uptime()), process_seconds: Math.round(process.uptime()), started_at: STARTED_AT.toISOString() },
    cpu: { usage_percent: cpu_usage_percent, load_1: round1(load_1), load_5: round1(load_5), load_15: round1(load_15) },
    memory: {
      total_bytes: total_memory,
      used_bytes: used_memory,
      used_percent: percent(used_memory, total_memory),
      process_rss_bytes: process_memory.rss,
      process_heap_used_bytes: process_memory.heapUsed,
    },
    disk,
    database,
  };
}

export const server_status_service = {
  async get(): Promise<ServerStatusResponse> {
    const current_usage = await usage();
    let components: StatusComponentHistory[];
    try {
      const [today, rows] = await Promise.all([repo.today(), repo.history(STATUS_WINDOW_DAYS)]);
      const dates = lastDays(today.date, STATUS_WINDOW_DAYS);
      components = STATUS_COMPONENTS.map((key) => {
        const by_day = new Map(rows.filter((row) => row.component === key).map((row) => [row.day, row]));
        const days: StatusDay[] = dates.map((date) => {
          const row = by_day.get(date);
          return { date, uptime_percent: row ? dayPercent(row, date === today.date, today.minutes_elapsed) : null };
        });
        const known = days.flatMap((day) => (day.uptime_percent === null ? [] : [day.uptime_percent]));
        return {
          key,
          state: latest[key] ? "ok" : "down",
          uptime_percent: known.length > 0 ? Math.round((known.reduce((sum, value) => sum + value, 0) / known.length) * 100) / 100 : null,
          days,
        };
      });
    } catch {
      // ฐานข้อมูลล่ม: ยังตอบการใช้ทรัพยากรของเครื่องได้ ประวัติว่าง
      const dates = lastDays(new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10), STATUS_WINDOW_DAYS);
      components = STATUS_COMPONENTS.map((key) => ({
        key,
        state: key === "api" ? "ok" : latest[key] ? "ok" : "down",
        uptime_percent: null,
        days: dates.map((date) => ({ date, uptime_percent: null })),
      }));
    }
    return { checked_at: new Date().toISOString(), window_days: STATUS_WINDOW_DAYS, usage: current_usage, components };
  },
};
