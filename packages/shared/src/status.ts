/**
 * สถานะการเชื่อมต่อของแอป (GET /status) แสดงเป็นแถบสถานะบนหน้าเว็บหลังเข้าสู่ระบบ
 * บอกแค่ "ใช้ได้ / ขัดข้อง" ไม่ส่งรายละเอียดภายใน (ข้อความ error, ที่อยู่เซิร์ฟเวอร์)
 */
export const CONNECTION_STATES = ["ok", "down"] as const;
export type ConnectionState = (typeof CONNECTION_STATES)[number];

/** GET /status/central: สถานะระบบกลางอย่างเดียว สำหรับหน้า login (ยังไม่เข้าสู่ระบบ) */
export type CentralStatus = Pick<SystemStatus, "central" | "checked_at">;

export type SystemStatus = {
  /** บริการเข้าสู่ระบบของ PCSHS Data Center: อ่านค่าตั้ง (discovery) ได้หรือไม่ ผลแคชไว้ฝั่งเซิร์ฟเวอร์ (ใช้ได้ 10 นาที · ขัดข้อง 20 วินาที) */
  central: ConnectionState;
  /** ฐานข้อมูลของระบบงานนี้: ตอบคำสั่งทดสอบได้หรือไม่ */
  database: ConnectionState;
  /** เวลาที่ตรวจ (ISO 8601) */
  checked_at: string;
};
