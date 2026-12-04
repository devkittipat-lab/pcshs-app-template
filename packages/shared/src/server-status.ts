/**
 * หน้า "สถานะเซิร์ฟเวอร์" (GET /status/server เฉพาะผู้มีสิทธิ์ app_settings: read)
 * สองส่วน: การใช้ทรัพยากรของเครื่องที่รัน API ณ ตอนนี้ และประวัติสถานะรายวันย้อนหลังของแต่ละส่วน (แถบแบบหน้า status)
 * API ตรวจตัวเอง ฐานข้อมูล และระบบกลางทุก 1 นาที แล้วสรุปเป็นรายวันในตาราง public.status_daily
 */
export const STATUS_COMPONENTS = ["api", "database", "central"] as const;
export type StatusComponent = (typeof STATUS_COMPONENTS)[number];

/** จำนวนวันย้อนหลังที่แสดง (รวมวันนี้) */
export const STATUS_WINDOW_DAYS = 90;

export type StatusDay = {
  /** วันที่ตามเวลาประเทศไทย รูปแบบ YYYY-MM-DD */
  date: string;
  /** ร้อยละของเวลาที่ใช้งานได้ในวันนั้น (0-100) null = ไม่มีข้อมูล (ยังไม่เริ่มเก็บ) */
  uptime_percent: number | null;
};

export type StatusComponentHistory = {
  key: StatusComponent;
  /** สถานะจากการตรวจครั้งล่าสุด */
  state: "ok" | "down";
  /** ร้อยละเฉลี่ยของวันที่มีข้อมูลในช่วงที่แสดง null = ยังไม่มีข้อมูล */
  uptime_percent: number | null;
  /** เรียงจากเก่าไปใหม่ ครบ STATUS_WINDOW_DAYS วันเสมอ */
  days: StatusDay[];
};

export type ServerUsage = {
  host: { platform: string; arch: string; node_version: string; cpu_count: number; cpu_model: string };
  uptime: { system_seconds: number; process_seconds: number; started_at: string };
  /** usage_percent = การใช้ CPU เฉลี่ยทั้งเครื่องในช่วง 1 นาทีล่าสุด (null = ยังไม่ครบรอบแรก) load = ค่าเฉลี่ยโหลด 1/5/15 นาที */
  cpu: { usage_percent: number | null; load_1: number; load_5: number; load_15: number };
  memory: { total_bytes: number; used_bytes: number; used_percent: number; process_rss_bytes: number; process_heap_used_bytes: number };
  /** ดิสก์ที่โปรแกรม API อยู่ null = อ่านไม่ได้ */
  disk: { total_bytes: number; used_bytes: number; used_percent: number } | null;
  /** null = ต่อฐานข้อมูลไม่ได้ */
  database: { size_bytes: number; connections: number; max_connections: number; latency_ms: number } | null;
};

export type ServerStatusResponse = {
  checked_at: string;
  window_days: number;
  usage: ServerUsage;
  components: StatusComponentHistory[];
};
