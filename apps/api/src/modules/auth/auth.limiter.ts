import type { Response } from "express";
import rateLimit from "express-rate-limit";
import { HttpError } from "../../lib/http-error";

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

/**
 * ตัวจำกัดจำนวนครั้งต่อ IP แยกอินสแตนซ์ต่อกลุ่มเส้นทาง (ไม่ใช้ตัวนับร่วมกัน)
 * count_failed_only: นับเฉพาะคำขอที่ล้มเหลว (status >= 400) คนที่เข้าสู่ระบบสำเร็จไม่กินโควต้า
 * on_limit: เส้นทางที่เบราว์เซอร์เปิดตรงๆ (ไม่ใช่ fetch) ส่งฟังก์ชันพากลับหน้าเว็บแทนการตอบ JSON
 */
export function createLimiter(limit: number, count_failed_only: boolean, on_limit?: (res: Response) => void) {
  return rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    limit,
    skipSuccessfulRequests: count_failed_only,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    // ส่งต่อให้ errorHandler เพื่อให้ได้รูปแบบ response เดียวกับข้อผิดพลาดอื่น
    handler: (_req, res, next) => (on_limit ? on_limit(res) : next(new HttpError("too_many_attempts"))),
  });
}
