import { execFileSync } from "node:child_process";
import path from "node:path";
import type { NextConfig } from "next";
import pkg from "./package.json";

// ใช้ .env ตัวเดียวที่รากโปรเจกต์ร่วมกับ API (Next.js อ่านเฉพาะ .env ในโฟลเดอร์ apps/web)
try {
  process.loadEnvFile(path.resolve(process.cwd(), "../../.env"));
} catch {
  // ไม่มีไฟล์ .env (เช่นบน CI/โปรดักชันที่ตั้งตัวแปรผ่านระบบ) ใช้ค่าจาก process.env ต่อไป
}

/**
 * รหัส commit แบบสั้นของโค้ดที่กำลัง build/รัน (แสดงใต้ปุ่มออกจากระบบ ใช้บอกว่าเซิร์ฟเวอร์รันโค้ดชุดไหน)
 * ลำดับ: NEXT_PUBLIC_COMMIT_SHA ที่ระบบ deploy ตั้งให้ → ถาม git (ถ้าเป็น git repo) → ว่าง (ไม่แสดง)
 */
function commitSha(): string {
  const from_env = process.env.NEXT_PUBLIC_COMMIT_SHA?.trim();
  if (from_env) return from_env.slice(0, 7);
  try {
    return execFileSync("git", ["rev-parse", "--short=7", "HEAD"], { stdio: ["ignore", "pipe", "ignore"], timeout: 2000 }).toString().trim();
  } catch {
    return "";
  }
}

const IS_PRODUCTION = process.env.NODE_ENV === "production";
const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

/** CDN ที่ช่องเลือกวันที่ (Flatpickr ใน components/ui/date-picker.tsx) โหลดสคริปต์และ stylesheet ทุกไฟล์ตรึงเวอร์ชันและมี integrity */
const CDN_ORIGIN = "https://cdn.jsdelivr.net";

/**
 * Content-Security-Policy ของเว็บ: เข้มตามค่าเริ่มต้น เปิดเฉพาะ API ของแอปนี้ใน connect-src
 * (ปุ่มเข้าสู่ระบบเป็นลิงก์ไปที่ API แล้ว API ส่งต่อไประบบกลาง เป็นการเปลี่ยนหน้า จึงไม่ต้องเปิดโดเมนของระบบกลางใน CSP)
 * script-src ต้องมี 'unsafe-inline' เพราะ Next.js ฝังสคริปต์เริ่มต้นและสคริปต์ตั้งธีมไว้ในหน้า (ยังไม่ได้ทำ nonce)
 * ตอน dev ใช้เป็น Report-Only (ดูการละเมิดใน console ไม่บล็อก) และเพิ่ม 'unsafe-eval' ที่ React/HMR ต้องใช้
 * เพิ่มบริการภายนอก (เช่น รูปจากโดเมนอื่น, API อื่น) ต้องเพิ่มโดเมนในบรรทัดที่เกี่ยวข้องด้านล่าง
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${CDN_ORIGIN}${IS_PRODUCTION ? "" : " 'unsafe-eval'"}`,
  `style-src 'self' 'unsafe-inline' ${CDN_ORIGIN}`,
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${API_ORIGIN}${IS_PRODUCTION ? "" : " ws://localhost:* ws://127.0.0.1:*"}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const SECURITY_HEADERS = [
  { key: IS_PRODUCTION ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only", value: CONTENT_SECURITY_POLICY },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  // HSTS มีผลเฉพาะเมื่อเปิดผ่าน https (เบราว์เซอร์ไม่สนใจบน http) ใส่เฉพาะโปรดักชัน
  ...(IS_PRODUCTION ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
];

const next_config: NextConfig = {
  // โฟลเดอร์ผลลัพธ์ของ build: ตั้ง NEXT_DIST_DIR เพื่อ build ลงที่อื่น (เช่นทดสอบ production โดยไม่ทับ .next ของเซิร์ฟเวอร์ dev ที่รันอยู่)
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // ฝังเลขเวอร์ชัน (จาก package.json ของเว็บ) และรหัส commit ลงในโค้ดฝั่งเบราว์เซอร์
  env: { NEXT_PUBLIC_APP_VERSION: pkg.version, NEXT_PUBLIC_COMMIT_SHA: commitSha() },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  transpilePackages: ["@pcshs/shared"],
  // origin อื่นที่เปิดหน้า dev ได้ (เช่นทดสอบจากมือถือในวง Wi-Fi เดียวกัน ให้เพิ่ม IP ของเครื่อง dev) ไม่งั้น Next บล็อกสคริปต์ dev
  allowedDevOrigins: ["127.0.0.1"],
  // ซ่อนไอคอนของ Next.js ที่มุมจอตอน dev (ยังแจ้ง error ตามปกติ)
  devIndicators: false,
};
export default next_config;
