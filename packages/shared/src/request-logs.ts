import { z } from "zod";

/**
 * บันทึกการใช้งาน (request log) ของ API และการตรวจจับคำขอที่น่าสงสัย
 * ทุกคำขอที่เข้า API ถูกบันทึกอัตโนมัติด้วย middleware กลาง (apps/api/src/middleware/request-logger.ts) ลงตาราง public.request_logs
 * เก็บ: เวลา วิธี เส้นทาง (ไม่รวม query string) ผลลัพธ์ เวลาที่ใช้ ผู้ใช้ IP และโปรแกรมที่เรียก ไม่เก็บเนื้อหาของคำขอหรือคำตอบ
 * ดูได้เฉพาะผู้มีสิทธิ์ app_settings: read ลบอัตโนมัติเมื่อเก่ากว่า LOG_RETENTION_DAYS
 */
export const LOG_RETENTION_DAYS = 90;

/**
 * ประเภทของคำขอที่น่าสงสัย (ตรวจจากรูปแบบของที่อยู่และผลลัพธ์ ไม่ได้แปลว่าโจมตีสำเร็จ)
 * probe = สแกนหาไฟล์หรือหน้าที่ไม่มีในระบบนี้ · sql_injection / xss / path_traversal = ใส่รูปแบบการโจมตีมาในที่อยู่
 * cross_origin = เรียกจากเว็บอื่นและถูกปฏิเสธ · rate_limit = เรียกถี่จนถูกจำกัด
 */
export const THREAT_TYPES = ["probe", "sql_injection", "xss", "path_traversal", "cross_origin", "rate_limit"] as const;
export type ThreatType = (typeof THREAT_TYPES)[number];

export const THREAT_LABELS: Record<ThreatType, string> = {
  probe: "สแกนหาช่องโหว่",
  sql_injection: "พยายามแทรกคำสั่งฐานข้อมูล",
  xss: "พยายามแทรกสคริปต์",
  path_traversal: "พยายามอ่านไฟล์นอกระบบ",
  cross_origin: "เรียกจากเว็บอื่น",
  rate_limit: "เรียกถี่ผิดปกติ",
};

export type RequestLog = {
  id: number;
  /** ISO 8601 */
  created_at: string;
  method: string;
  path: string;
  status: number;
  duration_ms: number;
  /** ชื่อผู้ใช้ที่เข้าสู่ระบบ (null = ไม่ได้เข้าสู่ระบบ) */
  user_name: string | null;
  ip: string;
  user_agent: string;
  threat: ThreatType | null;
  /** ส่วนของที่อยู่ที่ทำให้ถูกจัดว่าน่าสงสัย (เฉพาะแถวที่ threat ไม่เป็น null) */
  detail: string | null;
};

export const LOG_FILTERS = ["all", "errors", "threats"] as const;
export type LogFilter = (typeof LOG_FILTERS)[number];

export const list_logs_query_schema = z.object({
  filter: z.enum(LOG_FILTERS).default("all"),
  /** ค้นจากเส้นทางหรือ IP */
  q: z.string().trim().max(100).default(""),
  /** ขอแถวที่เก่ากว่า id นี้ (เลื่อนดูต่อ) */
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type ListLogsQuery = z.infer<typeof list_logs_query_schema>;

export type RequestLogPage = { items: RequestLog[]; /** id สำหรับขอหน้าถัดไป null = หมดแล้ว */ next_before: number | null };

/** สรุปคำขอที่น่าสงสัยในช่วง window_hours ชั่วโมงล่าสุด */
export type ThreatSummary = {
  window_hours: number;
  total: number;
  by_type: Array<{ type: ThreatType; count: number }>;
  /** IP ที่ส่งคำขอน่าสงสัยมากที่สุด */
  top_ips: Array<{ ip: string; count: number; last_at: string; types: ThreatType[] }>;
  /** IP ที่ถูกปฏิเสธสิทธิ์ (401/403) ซ้ำหลายครั้ง: อาจเป็นการเดาหรือลองเข้าถึงโดยไม่มีสิทธิ์ */
  denied_ips: Array<{ ip: string; count: number; last_at: string }>;
  /** จำนวนต่อวันย้อนหลัง 14 วัน (เวลาไทย) เรียงจากเก่าไปใหม่ */
  daily: Array<{ date: string; count: number }>;
};
