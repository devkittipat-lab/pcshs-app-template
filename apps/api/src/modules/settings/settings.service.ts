import { EXT_AUTH_FAIL_MAX, EXT_AUTH_FAIL_WINDOW_MINUTES, EXT_RATE_LIMIT_PER_MINUTE, type SsoCheckItem, type SsoCheckResult, type SsoDataApiCheck, type SsoSettings } from "@pcshs/shared";
import { env } from "../../config/env";
import { core_data } from "../../lib/core-data";
import { HttpError } from "../../lib/http-error";
import { auth_service, type CentralConnectionCheck } from "../auth/auth.service";
import { SSO_SCOPES } from "../auth/sso.client";

/** ช่วงเวลาที่นับการเข้าสู่ระบบล้มเหลวในหน้าตั้งค่า */
const LOGIN_FAILURE_WINDOW_HOURS = 24;
const MS_PER_HOUR = 3_600_000;
const PLACEHOLDER_SECRET_MARKER = "change-me";
const CENTRAL = "PCSHS Data Center";
/** เมนูของ Data Center ที่ผู้พัฒนาระบบนี้ตั้ง callback และสร้าง secret เอง */
const ACCESS_MENU = `เมนู "SSO และ API Access" ของ ${CENTRAL}`;

function usesMockIssuer(): boolean {
  const { protocol, hostname } = new URL(env.CORE_OIDC_ISSUER);
  return protocol === "http:" && (hostname === "localhost" || hostname === "127.0.0.1");
}

/** แปลงผลตรวจกับระบบกลางเป็นข้อความภาษาไทยที่ผู้จัดการระบบอ่านแล้วรู้ว่าต้องแก้ที่ไหน */
function describeCheck(check: CentralConnectionCheck): SsoCheckItem[] {
  const discovery_url = `${env.CORE_OIDC_ISSUER.replace(/\/$/, "")}/.well-known/openid-configuration`;
  const discovery: SsoCheckItem = check.discovery.ok
    ? {
        key: "discovery",
        status: "ok",
        title: "ต่อระบบกลางได้",
        detail: `อ่านค่าตั้งของ ${CENTRAL} สำเร็จ (${check.discovery.elapsedMs} ms)`,
      }
    : {
        key: "discovery",
        status: "fail",
        title: "ต่อระบบกลางไม่ได้",
        detail: `อ่าน ${discovery_url} ไม่สำเร็จ (${check.discovery.reason}) ตรวจว่าเซิร์ฟเวอร์ของ API ออกอินเทอร์เน็ตได้ และ CORE_OIDC_ISSUER ตรงกับ OIDC_ISSUER ในไฟล์คู่มือ`,
      };

  const probe = check.authorization;
  const callback = env.CORE_OIDC_REDIRECT_URI;
  let authorization: SsoCheckItem;
  if (!probe) {
    authorization = { key: "authorization", status: "skipped", title: "ยังตรวจ callback ไม่ได้", detail: "ต้องต่อระบบกลางได้ก่อน" };
  } else if (probe.kind === "accepted") {
    authorization = {
      key: "authorization",
      status: "ok",
      title: "ระบบกลางรับ callback นี้",
      detail: `client_id และ ${callback} ตรงกับที่ตั้งไว้ใน${ACCESS_MENU} (การตรวจนี้ไม่ได้ตรวจ secret ดูผลตรวจ API ข้อมูล หรือการเข้าสู่ระบบสำเร็จครั้งล่าสุด)`,
    };
  } else if (probe.kind === "rejected" && (probe.error === "invalid_redirect" || probe.error === "invalid_redirect_uri")) {
    authorization = {
      key: "authorization",
      status: "fail",
      title: "callback ไม่ตรงกับที่ตั้งไว้",
      detail: `เพิ่ม ${callback} ในรายการ Callback ของ${ACCESS_MENU} ให้ตรงทุกตัวอักษร (โปรโตคอล พอร์ต และ path) หรือแก้ CORE_OIDC_REDIRECT_URI ให้ตรงกับที่ตั้งไว้`,
    };
  } else if (probe.kind === "rejected" && probe.error === "invalid_request") {
    authorization = {
      key: "authorization",
      status: "fail",
      title: "บริการเข้าสู่ระบบไม่รับ callback นี้",
      detail: `callback ต้องเป็น https ยกเว้น http://localhost ตอนพัฒนา ตรวจ CORE_OIDC_REDIRECT_URI (${callback})`,
    };
  } else if (probe.kind === "rejected" && probe.error === "invalid_client") {
    authorization = {
      key: "authorization",
      status: "fail",
      title: "ระบบกลางไม่รู้จัก client นี้",
      detail: `CORE_OIDC_CLIENT_ID ไม่ตรงกับ Profile ของระบบนี้ใน ${CENTRAL} หรือ Profile ถูกลบไปแล้ว ดาวน์โหลดไฟล์คู่มือใหม่จาก${ACCESS_MENU} หรือติดต่อ Dev ของ ${CENTRAL}`,
    };
  } else if (probe.kind === "rejected" && probe.error === "client_disabled") {
    authorization = {
      key: "authorization",
      status: "fail",
      title: "ระบบนี้ถูกปิดที่ระบบกลาง",
      detail: `Dev ของ ${CENTRAL} ปิด Profile ของระบบนี้ไว้ ผู้ใช้จะเข้าสู่ระบบและดึงข้อมูลไม่ได้จนกว่าจะเปิด ติดต่อ Dev ของ ${CENTRAL}`,
    };
  } else if (probe.kind === "rejected") {
    authorization = { key: "authorization", status: "fail", title: "ระบบกลางปฏิเสธคำขอเข้าสู่ระบบ", detail: `รหัส ${probe.error}` };
  } else if (probe.kind === "error_redirect") {
    authorization = {
      key: "authorization",
      status: "warn",
      title: "ระบบกลางรับ callback แต่ตอบข้อผิดพลาด",
      detail: `รหัส ${probe.error} (เช่น scope ที่ขอไม่ได้รับอนุญาต) ติดต่อ Dev ของ ${CENTRAL}`,
    };
  } else if (probe.kind === "rate_limited") {
    authorization = {
      key: "authorization",
      status: "warn",
      title: "ระบบกลางจำกัดความถี่ชั่วคราว",
      detail: "รอสักครู่แล้วตรวจใหม่ ระหว่างนี้ผู้ใช้อาจเข้าสู่ระบบไม่ได้",
    };
  } else {
    authorization = { key: "authorization", status: "fail", title: "เปิดหน้าเข้าสู่ระบบของระบบกลางไม่ได้", detail: probe.reason };
  }
  return [discovery, authorization];
}

/** สาเหตุที่เรียก GET /me ของ API ข้อมูลไม่ผ่าน เป็นข้อความสำหรับผู้จัดการระบบ (ไม่มี secret) */
function describeDataApiFailure(error: HttpError): { code: string; title: string; detail: string } {
  const extra = error.detail ? `${error.detail} ` : "";
  switch (error.code) {
    case "core_api_invalid_client":
      return {
        code: error.code,
        title: "Data Center ไม่รับ client_id หรือ secret นี้",
        detail:
          `CORE_OIDC_CLIENT_ID หรือ CORE_OIDC_CLIENT_SECRET ไม่ตรงกับ Profile ของระบบนี้ ยังไม่เคยกด "สร้าง secret" มีคนกดสร้าง secret ใหม่แล้ว (ค่าเดิมใช้ไม่ได้ทันที) ` +
          `หรือ Profile ถูกปิด แก้โดยกด "สร้าง secret ใหม่" ที่${ACCESS_MENU} ดาวน์โหลดไฟล์คู่มือจากหน้าต่างนั้น แล้วรัน node tools/setup/core-env.mjs "<ไฟล์>" --force และรีสตาร์ท API (ผู้ใช้เข้าสู่ระบบไม่ได้จนกว่าจะเสร็จ)`,
      };
    case "core_api_rate_limited":
      return {
        code: error.code,
        title: "API ข้อมูลจำกัดความถี่ชั่วคราว",
        detail: `${extra}API ข้อมูลรับได้ ${EXT_RATE_LIMIT_PER_MINUTE} ครั้งต่อนาที และระงับชั่วคราวเมื่อยืนยันตัวผิดเกิน ${EXT_AUTH_FAIL_MAX} ครั้งใน ${EXT_AUTH_FAIL_WINDOW_MINUTES} นาทีจาก IP เดียว รอสักครู่แล้วตรวจใหม่`,
      };
    case "core_api_unavailable":
      return {
        code: error.code,
        title: "ต่อ API ข้อมูลไม่ได้",
        detail: `${extra}ตรวจว่า CORE_API_URL ตรงกับ DATA_API_URL ในไฟล์คู่มือ (ลงท้ายด้วย /ext/v1) และเซิร์ฟเวอร์ของ API นี้ออกอินเทอร์เน็ตได้`,
      };
    default:
      return { code: error.code, title: error.message, detail: error.detail ?? `รหัส ${error.code}` };
  }
}

/**
 * หน้าตั้งค่า Callback (SSO) (resource system_admin) ค่าทั้งหมดมาจาก .env ของเซิร์ฟเวอร์ แสดงและตรวจได้ แก้จากเว็บไม่ได้
 * ค่าการเชื่อมต่อเป็นของทั้งแอป (ไม่แยกโรงเรียน) สถิติการเข้าสู่ระบบเป็นจำนวนรวม ไม่มีข้อมูลรายบุคคล
 */
export const settings_service = {
  async getSso(): Promise<SsoSettings> {
    const since = new Date(Date.now() - LOGIN_FAILURE_WINDOW_HOURS * MS_PER_HOUR);
    const stats = await auth_service.loginStats(since);
    return {
      redirect_uri: env.CORE_OIDC_REDIRECT_URI,
      issuer: env.CORE_OIDC_ISSUER,
      client_id: env.CORE_OIDC_CLIENT_ID,
      client_secret: env.CORE_OIDC_CLIENT_SECRET.includes(PLACEHOLDER_SECRET_MARKER) ? "placeholder" : "configured",
      web_origin: env.CORS_ORIGIN,
      scopes: [...SSO_SCOPES],
      uses_mock: usesMockIssuer(),
      data_api_url: core_data.baseUrl(),
      logins: {
        last_success_at: stats.lastSuccessAt?.toISOString() ?? null,
        window_hours: LOGIN_FAILURE_WINDOW_HOURS,
        failures: stats.failures.map((row) => ({ code: row.code ?? "unknown", count: row.count })),
      },
    };
  },

  async checkSso(): Promise<SsoCheckResult> {
    const check = await auth_service.checkCentralConnection();
    return { checked_at: new Date().toISOString(), items: describeCheck(check) };
  },

  /** เรียก GET /me ของ API ข้อมูลครั้งเดียว (ไม่แคช) ล้มเหลวแบบที่รู้จักคืนเป็นผล fail ไม่โยนข้อผิดพลาด */
  async checkDataApi(): Promise<SsoDataApiCheck> {
    const checked_at = new Date().toISOString();
    if (!core_data.isConfigured()) return { status: "not_configured", checked_at };
    const started_at = Date.now();
    try {
      const client = await core_data.me();
      return { status: "ok", checked_at, elapsed_ms: Date.now() - started_at, client };
    } catch (error) {
      if (!(error instanceof HttpError)) throw error;
      return { status: "fail", checked_at, ...describeDataApiFailure(error) };
    }
  },
};
