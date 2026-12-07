import { z } from "zod";

// ค่าว่างใน .env (เช่น `TRUST_PROXY=`) ถือว่าไม่ได้ตั้งค่า
function blankAsUndefined(value: unknown) {
  return value === "" ? undefined : value;
}

const PLACEHOLDER_SECRET_MARKER = "change-me";
const DEFAULT_DB_PASSWORD = "pcshs";
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
/** เส้นทาง callback ของ SSO ใน API (auth.routes.ts) */
const CALLBACK_PATH = "/auth/callback";

/** URL ที่ต้องเป็น https ยกเว้นเครื่องตัวเอง (localhost) ซึ่งใช้ตอนพัฒนา เช่น callback ของ API บนเครื่อง */
const https_or_loopback_url = z.url().refine((value) => {
  const url = new URL(value);
  return url.protocol === "https:" || (url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname));
}, "ต้องเป็น https (ยกเว้น http://localhost ตอนพัฒนา)");

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    DATABASE_URL: z.string().min(1),
    API_PORT: z.coerce.number().default(4000),
    // address ที่ API ฟัง: ค่าเริ่มต้น 127.0.0.1 = รับเฉพาะคำขอจากเครื่องเดียวกัน (เช่น จาก reverse proxy บนเครื่องนี้)
    API_HOST: z.string().min(1).default("127.0.0.1"),
    // URL สาธารณะของ API ใช้สร้าง absolute URI ใน `type` ของข้อผิดพลาด (ไม่ใส่ = http://localhost:<API_PORT>)
    API_PUBLIC_URL: z.preprocess(blankAsUndefined, z.url().optional()),
    // origin ของเว็บ (เช่น https://app.example.ac.th) ใช้ทั้ง CORS และเป็นปลายทางที่ callback ของ SSO พาเบราว์เซอร์กลับไป
    CORS_ORIGIN: z.url(),
    // จำนวน reverse proxy ที่อยู่หน้า API ให้ Express อ่าน IP ผู้ใช้จริงจาก X-Forwarded-For (ไม่มี proxy = ไม่ต้องตั้ง)
    TRUST_PROXY: z.preprocess(blankAsUndefined, z.coerce.number().int().min(0).optional()),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
    // อายุสูงสุดของ session นับจากเข้าสู่ระบบผ่าน SSO (ต่ออายุอัตโนมัติไม่เลื่อนเพดานนี้) เกินแล้วต้องเข้าสู่ระบบใหม่
    // สิทธิ์ที่ส่วนกลางเปลี่ยนมีผลกับแอปนี้เมื่อเข้าสู่ระบบใหม่ ค่านี้จึงเป็นเพดานเวลาที่สิทธิ์เก่ายังใช้ได้
    SESSION_MAX_HOURS: z.coerce.number().int().min(1).max(168).default(12),
    // ช่วงผ่อนผัน (วินาที) หลังหมุน refresh token: ใบเดิมที่ถูกใช้ซ้ำภายในช่วงนี้ (สองแท็บ refresh พร้อมกัน) ไม่ถือเป็นการขโมย
    REFRESH_GRACE_SECONDS: z.coerce.number().int().min(0).default(10),

    // ── ระบบกลาง PCSHS Data Center (บริการเข้าสู่ระบบ OpenID Connect + API ข้อมูล) ──
    // ค่าทั้งหมดมาจากไฟล์คู่มือ .md ที่ผู้พัฒนาระบบนี้ดาวน์โหลดจากเมนู "SSO และ API Access" ของ Data Center
    // (ย้ายเข้า .env ด้วย node tools/setup/core-env.mjs) ชื่อตัวแปรยังขึ้นต้นด้วย CORE_ เพื่อให้เครื่องที่ติดตั้งไว้แล้วใช้ต่อได้
    // issuer = ที่อยู่ของบริการเข้าสู่ระบบ (discovery อยู่ที่ <issuer>/.well-known/openid-configuration) ห้ามเขียนโดเมนจริงไว้ในโค้ด
    CORE_OIDC_ISSUER: https_or_loopback_url,
    // client_id / secret ชุดเดียวใช้ทั้งเข้าสู่ระบบและเรียก API ข้อมูล (secret สร้างเองที่เมนู SSO และ API Access แสดงครั้งเดียว)
    CORE_OIDC_CLIENT_ID: z.string().trim().min(1),
    CORE_OIDC_CLIENT_SECRET: z.string().trim().min(1),
    // callback ที่ตั้งไว้ในเมนู SSO และ API Access ต้องตรงทุกตัวอักษรและชี้มาที่ API นี้ เช่น https://app.example.ac.th:5200/auth/callback
    CORE_OIDC_REDIRECT_URI: https_or_loopback_url,
    // ที่อยู่ API ข้อมูล (DATA_API_URL ในไฟล์คู่มือ ลงท้ายด้วย /ext/v1) ไม่บังคับ: ไม่ตั้ง = แอปยังเริ่มและเข้าสู่ระบบได้
    // แต่ทุกการดึงข้อมูลผ่าน lib/core-data.ts ตอบ 503 core_api_not_configured
    CORE_API_URL: z.preprocess(blankAsUndefined, https_or_loopback_url.optional()),

    // อีเมลที่กด "ตั้งฉันเป็นผู้จัดการระบบ" ได้ตอนที่แอปยังไม่มีผู้จัดการระบบ (คั่นด้วยจุลภาค) ไม่ตั้ง = ไม่มีใครกดได้ทางนี้
    // ใส่อีเมลโรงเรียนของผู้ติดตั้งเอง ตั้งคนแรกได้แล้วลบออกได้ (ดู packages/shared/src/system-managers.ts)
    FIRST_MANAGER_EMAILS: z.preprocess(
      blankAsUndefined,
      z
        .string()
        .transform((value) => value.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean))
        .pipe(z.array(z.email()))
        .default([]),
    ),
  })
  .superRefine((value, context) => {
    // กุญแจเดียวกัน = token สองชนิดตรวจผ่านกันได้ (refresh token ใช้เป็น access token ได้)
    if (value.JWT_ACCESS_SECRET === value.JWT_REFRESH_SECRET) {
      context.addIssue({ code: "custom", path: ["JWT_REFRESH_SECRET"], message: "ต้องไม่ซ้ำกับ JWT_ACCESS_SECRET" });
    }
    // API รับ callback ที่ /auth/callback (มีคำนำหน้าได้เมื่อ reverse proxy ต่อ API ไว้ใต้ path เช่น /api/auth/callback)
    if (!new URL(value.CORE_OIDC_REDIRECT_URI).pathname.endsWith(CALLBACK_PATH)) {
      context.addIssue({ code: "custom", path: ["CORE_OIDC_REDIRECT_URI"], message: `path ต้องลงท้ายด้วย ${CALLBACK_PATH} (เส้นทาง callback ของ API นี้)` });
    }
    if (value.NODE_ENV !== "production") return;
    // ค่าตัวอย่างจาก .env.example เป็นที่รู้กัน ห้ามใช้ในโปรดักชัน
    for (const name of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "CORE_OIDC_CLIENT_SECRET"] as const) {
      if (value[name].includes(PLACEHOLDER_SECRET_MARKER)) {
        context.addIssue({ code: "custom", path: [name], message: "ห้ามใช้ค่าตัวอย่าง (change-me...) ในโปรดักชัน" });
      }
    }
    // โปรดักชันต้องต่อ PCSHS Data Center ผ่าน https เท่านั้น (ห้ามเป็น http บนเครื่องตัวเอง)
    for (const name of ["CORE_OIDC_ISSUER", "CORE_OIDC_REDIRECT_URI", "CORE_API_URL"] as const) {
      const url = value[name];
      if (url !== undefined && !url.startsWith("https://")) {
        context.addIssue({ code: "custom", path: [name], message: "โปรดักชันต้องเป็น https" });
      }
    }
    if (new RegExp(`^postgres(ql)?://[^:@/]+:${DEFAULT_DB_PASSWORD}@`).test(value.DATABASE_URL)) {
      context.addIssue({ code: "custom", path: ["DATABASE_URL"], message: "ห้ามใช้รหัสผ่านฐานข้อมูลเริ่มต้น (pcshs) ในโปรดักชัน" });
    }
  });

export const env = schema.parse(process.env);

/** origin ของเว็บแบบไม่มี / ท้าย ใช้ประกอบ URL ที่พาเบราว์เซอร์กลับไปหน้าเว็บ */
export const WEB_ORIGIN = new URL(env.CORS_ORIGIN).origin;

/**
 * คุกกี้ต้องมี `secure` เมื่ออยู่ในโปรดักชัน หรือเมื่อเว็บเปิดผ่าน https (ดูจาก CORS_ORIGIN)
 * ดูจาก origin ด้วยเพื่อกันกรณีลืมตั้ง NODE_ENV=production (ค่าเริ่มต้นคือ development)
 */
export const COOKIE_SECURE = env.NODE_ENV === "production" || env.CORS_ORIGIN.startsWith("https://");

/**
 * path ของคุกกี้ฝั่ง auth คิดจาก callback ที่ลงทะเบียนไว้ (เบราว์เซอร์เห็น API ที่ path นี้จริง แม้อยู่หลัง proxy ที่เติมคำนำหน้า)
 * เช่น https://x/auth/callback → AUTH_COOKIE_PATH = /auth · https://x/api/auth/callback → /api/auth
 */
export const SSO_CALLBACK_COOKIE_PATH = new URL(env.CORE_OIDC_REDIRECT_URI).pathname;
export const AUTH_COOKIE_PATH = SSO_CALLBACK_COOKIE_PATH.slice(0, -"/callback".length);

/** เตือนตอนเริ่มระบบเมื่อการตั้งค่าไม่สอดคล้องกัน (ไม่หยุดระบบ เพราะทดสอบโปรดักชันบนเครื่องผ่าน http ได้) */
export function warnAboutEnvironment() {
  const is_https_origin = env.CORS_ORIGIN.startsWith("https://");
  if (is_https_origin && env.NODE_ENV !== "production") {
    console.warn("[config] CORS_ORIGIN เป็น https แต่ NODE_ENV ไม่ใช่ production — ตรวจว่าตั้ง NODE_ENV=production ตอนขึ้นระบบจริงแล้ว");
  }
  if (env.NODE_ENV === "production" && !is_https_origin) {
    console.warn("[config] NODE_ENV=production แต่ CORS_ORIGIN ไม่ใช่ https — คุกกี้ควรส่งผ่าน https เท่านั้น");
  }
  if (env.CORE_OIDC_ISSUER.startsWith("http://")) {
    console.warn(`[config] CORE_OIDC_ISSUER เป็น http บนเครื่องนี้ (${env.CORE_OIDC_ISSUER}) ไม่ใช่ PCSHS Data Center ตัวจริง ใช้ได้เฉพาะตอนพัฒนา`);
  }
  if (!env.CORE_API_URL) {
    console.warn("[config] ยังไม่ได้ตั้ง CORE_API_URL: เข้าสู่ระบบได้ตามปกติ แต่ดึงข้อมูลจาก PCSHS Data Center ไม่ได้ (ค่า DATA_API_URL ในไฟล์คู่มือ)");
  } else if (!new URL(env.CORE_API_URL).pathname.replace(/\/+$/, "").endsWith("/ext/v1")) {
    console.warn("[config] CORE_API_URL ปกติลงท้ายด้วย /ext/v1 (ค่า DATA_API_URL ในไฟล์คู่มือ) ตรวจว่าคัดลอกมาครบ");
  }
}
