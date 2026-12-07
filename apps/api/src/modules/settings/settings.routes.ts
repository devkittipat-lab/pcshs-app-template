import { Router } from "express";
import { sendOk } from "../../lib/respond";
import { createLimiter } from "../auth/auth.limiter";
import { requireAccess, requireAuth } from "../auth/auth.middleware";
import { settings_service } from "./settings.service";

/** ตรวจกับระบบกลางได้ไม่เกินเท่านี้ต่อ IP ใน 15 นาที (ทุกครั้งยิงคำขอไป PCSHS Data Center จริง ซึ่งมี rate limit ของตัวเอง) */
const SSO_CHECK_LIMIT = 10;
const sso_check_limiter = createLimiter(SSO_CHECK_LIMIT, false);
/** ตัวนับแยกของการตรวจ API ข้อมูล (secret ผิดแต่ละครั้งนับเป็นการยืนยันตัวผิดที่ Data Center ด้วย) */
const data_api_check_limiter = createLimiter(SSO_CHECK_LIMIT, false);

/**
 * หน้าตั้งค่าของแอป: ต้องมีสิทธิ์ system_admin (ผู้จัดการระบบตามรายชื่อในตาราง auth.system_managers ดู modules/system-managers)
 * ไม่ตรวจชื่อบทบาทตรงๆ ในเส้นทาง (CONVENTIONS 6.6)
 */
export const settings_router = Router();
settings_router.use(requireAuth, requireAccess("system_admin", "read"));

/** ค่าการเชื่อมต่อระบบกลางที่ใช้อยู่ และสถิติการเข้าสู่ระบบ (ไม่ส่ง client secret) */
settings_router.get("/sso", async (_req, res) => {
  sendOk(res, await settings_service.getSso());
});

/** ตรวจกับระบบกลางจริง (POST เพราะทุกครั้งส่งคำขอออกไปภายนอก ไม่ให้ถูกเรียกซ้ำจากการ prefetch หรือแคช) */
settings_router.post("/sso/check", sso_check_limiter, async (_req, res) => {
  sendOk(res, await settings_service.checkSso());
});

/** ตรวจ API ข้อมูลของ PCSHS Data Center: เรียก GET /me ด้วย client_id + secret ของแอปนี้ (POST ด้วยเหตุผลเดียวกับด้านบน) */
settings_router.post("/sso/data-api/check", data_api_check_limiter, async (_req, res) => {
  sendOk(res, await settings_service.checkDataApi());
});
