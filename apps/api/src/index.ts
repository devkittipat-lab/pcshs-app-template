import "./config/zod";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { env, warnAboutEnvironment } from "./config/env";
import { HttpError } from "./lib/http-error";
import { sendOk } from "./lib/respond";
import { errorHandler } from "./middleware/error";
import { startAuthCleanup } from "./modules/auth/auth.cleanup";
import { auth_router } from "./modules/auth/auth.routes";
import { registerAppRoutes } from "./app/routes";
import { settings_router } from "./modules/settings/settings.routes";
import { requestLogger } from "./middleware/request-logger";
import { menu_router } from "./modules/menu/menu.routes";
import { notifications_router } from "./modules/notifications/notifications.routes";
import { about_router } from "./modules/about/about.routes";
import { logs_router } from "./modules/logs/logs.routes";
import { logs_service } from "./modules/logs/logs.service";
import { app_managers_router } from "./modules/app-managers/app-managers.routes";
import { menu_grants_router } from "./modules/menu-grants/menu-grants.routes";
import { system_managers_router } from "./modules/system-managers/system-managers.routes";
import { startStatusSampler } from "./modules/status/server-status.service";
import { status_router } from "./modules/status/status.routes";

/** ขนาด body สูงสุดของคำขอ JSON (CONVENTIONS 6.10) ปรับเพิ่มเฉพาะเส้นทางที่จำเป็นต้องรับข้อมูลใหญ่ */
const JSON_BODY_LIMIT = "100kb";

const app = express();
// อยู่หลัง reverse proxy: เชื่อ X-Forwarded-For ตามจำนวนชั้นที่ตั้ง (ไม่ตั้ง = ไม่เชื่อ) ให้ตัวจำกัดจำนวนครั้งเห็น IP ผู้ใช้จริง
if (env.TRUST_PROXY !== undefined) app.set("trust proxy", env.TRUST_PROXY);
// ส่วนหัวความปลอดภัยมาตรฐาน (helmet) API ตอบ JSON และ redirect เท่านั้น ค่าเริ่มต้นจึงใช้ได้
// HSTS ไม่บังคับ https ทั้งโดเมนย่อย เพราะ API อาจอยู่ใต้โดเมนของโรงเรียนที่มีโดเมนย่อยอื่นใช้ http
app.use(helmet({ strictTransportSecurity: { maxAge: 31_536_000, includeSubDomains: false } }));
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: JSON_BODY_LIMIT }));
app.use(cookieParser());
// บันทึกทุกคำขอลง request_logs (ต้องอยู่ก่อน router ทั้งหมด โมดูลใหม่ไม่ต้องบันทึกเอง)
app.use(requestLogger);

app.get("/health", (_req, res) => sendOk(res, { status: "ok" }));
app.use("/auth", auth_router);
// ระบบงานของกลุ่มงาน: router ลงทะเบียนที่ app/routes.ts (จุดต่อ ไม่ต้องแก้ไฟล์นี้) ต้องอยู่หลัง requestLogger และก่อนตัวจัดการ 404
registerAppRoutes(app);
// หน้าตั้งค่าของแอป (เฉพาะผู้มีสิทธิ์ system_admin)
app.use("/settings", settings_router);
// สถานะการเชื่อมต่อระบบกลางและฐานข้อมูล (แถบสถานะบนหน้าเว็บ ต้องเข้าสู่ระบบ ยกเว้น /status/central ของหน้า login)
app.use("/status", status_router);
// หน้า "เกี่ยวกับ": รายละเอียดของระบบงานนี้ (อ่านได้ทุกคนที่เข้าสู่ระบบ แก้ได้เฉพาะผู้มีสิทธิ์ app_settings: update)
app.use("/about", about_router);
// บันทึกการใช้งานและสรุปคำขอที่น่าสงสัย (เฉพาะผู้มีสิทธิ์ system_admin)
app.use("/logs", logs_router);
// ผู้จัดการระบบ: รายชื่อคนที่ได้สิทธิ์ system_admin (ตั้งคนแรก เพิ่ม ถอน)
app.use("/system-managers", system_managers_router);
// ผู้จัดการโรงเรียน / ผู้จัดการกลุ่ม: Dev ตั้งว่าใครเห็นข้อมูลระดับโรงเรียนหรือทั้งกลุ่ม (ต้องอยู่หลัง requestLogger)
app.use("/app-managers", app_managers_router);
// สิทธิ์การเข้าถึงเมนู: Dev ให้สิทธิ์ของเมนูแก่บทบาท ระดับในแอป หรือรายบุคคล (ต้องอยู่หลัง requestLogger)
app.use("/menu-grants", menu_grants_router);
// ทางลัดของเมนู (ดาว) ต่อบัญชี: ของตัวเองเท่านั้น (ต้องอยู่หลัง requestLogger)
app.use("/menu", menu_router);
// กล่องแจ้งเตือนในกระดิ่ง: ของตัวเองเท่านั้น (ต้องอยู่หลัง requestLogger)
app.use("/notifications", notifications_router);

// เส้นทางที่ไม่มีอยู่ → ตอบ JSON รูปแบบเดียวกับข้อผิดพลาดอื่น
app.use((_req, _res, next) => next(new HttpError("route_not_found")));
app.use(errorHandler);

app.listen(env.API_PORT, env.API_HOST, () => {
  console.log(`API listening on http://${env.API_HOST}:${env.API_PORT}`);
  warnAboutEnvironment();
  startAuthCleanup();
  startStatusSampler();
  logs_service.start();
});
