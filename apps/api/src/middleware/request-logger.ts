import type { NextFunction, Request, Response } from "express";
import type { ThreatType } from "@pcshs/shared";
import { WEB_ORIGIN } from "../config/env";
import { logs_service } from "../modules/logs/logs.service";

/**
 * บันทึกทุกคำขอที่เข้า API ลงตาราง request_logs โดยอัตโนมัติ (วางเป็น middleware ตัวแรกๆ ใน index.ts)
 * โมดูลใหม่ไม่ต้องเขียนโค้ดบันทึกเอง แค่ลงทะเบียน router หลัง middleware นี้
 * เก็บเส้นทางโดยไม่มี query string และไม่เก็บเนื้อหาของคำขอหรือคำตอบ (อาจมีข้อมูลส่วนบุคคลหรือ token)
 * ไม่บันทึก: /health, OPTIONS (preflight ของเบราว์เซอร์) และการโหลดซ้ำของหน้าเฝ้าระวังเอง (/status, /logs) ที่จะท่วมบันทึก
 */
const SKIP_PREFIXES = ["/health", "/status", "/logs"];
const MAX_PATH = 300;
const MAX_DETAIL = 200;
const MAX_USER_AGENT = 200;

const PROBE = /\.(php\d?|aspx?|jsp|cgi|env|git|sql|bak|ini|yml|yaml)(\/|$)|\/wp-(admin|login|content|includes)|phpmyadmin|\/\.git\/|\/\.env|\/\.aws|\/vendor\/|\/actuator|\/cgi-bin|\/etc\/passwd|\/xmlrpc/i;
const TRAVERSAL = /\.\.[\\/]|%2e%2e|%252e/i;
const SQL_INJECTION = /\bunion\b[\s\S]{0,40}\bselect\b|\bor\b\s+\d+\s*=\s*\d+|'\s*or\s*'|;\s*(drop|delete|insert|update)\s|\bsleep\s*\(|\bbenchmark\s*\(|information_schema|pg_sleep/i;
const XSS = /<\s*script|javascript:|\bon(error|load|click|mouseover)\s*=|<\s*(img|svg|iframe)\b/i;

function decode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

/** จัดประเภทจากที่อยู่ที่เรียกมา (รวม query string) คืน null เมื่อดูปกติ */
function classifyUrl(original_url: string): ThreatType | null {
  const decoded = decode(original_url);
  if (TRAVERSAL.test(original_url) || TRAVERSAL.test(decoded)) return "path_traversal";
  if (SQL_INJECTION.test(decoded)) return "sql_injection";
  if (XSS.test(decoded)) return "xss";
  if (PROBE.test(decoded.split("?")[0] ?? "")) return "probe";
  return null;
}

export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const path = req.path;
  if (req.method === "OPTIONS" || SKIP_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) return next();
  const started = performance.now();
  const created_at = new Date();
  res.on("finish", () => {
    let threat = classifyUrl(req.originalUrl);
    const origin = req.headers.origin;
    if (!threat && res.statusCode === 429) threat = "rate_limit";
    if (!threat && res.statusCode === 403 && origin && origin !== WEB_ORIGIN) threat = "cross_origin";
    logs_service.enqueue({
      created_at,
      method: req.method,
      path: path.slice(0, MAX_PATH),
      status: res.statusCode,
      duration_ms: Math.round(performance.now() - started),
      user_id: req.user?.id ?? null,
      ip: req.ip ?? "",
      user_agent: (req.headers["user-agent"] ?? "").slice(0, MAX_USER_AGENT),
      threat,
      // เก็บส่วนของที่อยู่ที่น่าสงสัยไว้ดูย้อนหลัง (เป็นข้อความจากผู้โจมตี แสดงเป็นตัวอักษรธรรมดาเท่านั้น)
      detail: threat ? (threat === "cross_origin" ? `origin: ${String(origin)}` : decode(req.originalUrl)).slice(0, MAX_DETAIL) : null,
    });
  });
  next();
}
