import type { SsoCheckItem, SsoCheckResult, SsoSettings } from "@pcshs/shared";
import { env } from "../../config/env";
import { auth_service, type CentralConnectionCheck } from "../auth/auth.service";
import { SSO_SCOPES } from "../auth/sso.client";

/** ช่วงเวลาที่นับการเข้าสู่ระบบล้มเหลวในหน้าตั้งค่า */
const LOGIN_FAILURE_WINDOW_HOURS = 24;
const MS_PER_HOUR = 3_600_000;
const PLACEHOLDER_SECRET_MARKER = "change-me";
const CENTRAL = "PCSHS-Core";

function usesMockIssuer(): boolean {
  const { protocol, hostname } = new URL(env.CORE_OIDC_ISSUER);
  return protocol === "http:" && (hostname === "localhost" || hostname === "127.0.0.1");
}

/** แปลงผลตรวจกับระบบกลางเป็นข้อความภาษาไทยที่ผู้ดูแลโรงเรียนอ่านแล้วรู้ว่าต้องแก้ที่ไหน */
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
        detail: `อ่าน ${discovery_url} ไม่สำเร็จ (${check.discovery.reason}) ตรวจว่าเซิร์ฟเวอร์ของ API ออกอินเทอร์เน็ตได้ และ CORE_OIDC_ISSUER ถูกต้อง`,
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
      detail: `client_id และ ${callback} ตรงกับที่ลงทะเบียนไว้ในหน้าระบบย่อย`,
    };
  } else if (probe.kind === "rejected" && probe.error === "invalid_redirect_uri") {
    authorization = {
      key: "authorization",
      status: "fail",
      title: "callback ไม่ตรงกับที่ลงทะเบียน",
      detail: `เพิ่ม ${callback} ในช่อง Callback URL ของหน้าระบบย่อยใน ${CENTRAL} ให้ตรงทุกตัวอักษร (โปรโตคอล พอร์ต และ path) หรือแก้ CORE_OIDC_REDIRECT_URI ให้ตรงกับที่ลงทะเบียน`,
    };
  } else if (probe.kind === "rejected" && probe.error === "invalid_client") {
    authorization = {
      key: "authorization",
      status: "fail",
      title: "ระบบกลางไม่รู้จัก client นี้",
      detail: `CORE_OIDC_CLIENT_ID ไม่ตรงกับระบบย่อยใน ${CENTRAL} หรือระบบย่อยถูกปิดอยู่ (ช่อง "เปิดใช้งาน" ในหน้าระบบย่อย)`,
    };
  } else if (probe.kind === "rejected") {
    authorization = { key: "authorization", status: "fail", title: "ระบบกลางปฏิเสธคำขอเข้าสู่ระบบ", detail: `รหัส ${probe.error}` };
  } else if (probe.kind === "error_redirect") {
    authorization = {
      key: "authorization",
      status: "warn",
      title: "ระบบกลางรับ callback แต่ตอบข้อผิดพลาด",
      detail: `รหัส ${probe.error} (เช่น scope ที่ขอยังไม่ได้รับอนุญาต) ติดต่อผู้ดูแล ${CENTRAL}`,
    };
  } else if (probe.kind === "rate_limited") {
    authorization = {
      key: "authorization",
      status: "warn",
      title: "ระบบกลางจำกัดความถี่ชั่วคราว",
      detail: "รอประมาณ 15 นาทีแล้วตรวจใหม่ ระหว่างนี้ผู้ใช้อาจเข้าสู่ระบบไม่ได้",
    };
  } else {
    authorization = { key: "authorization", status: "fail", title: "เปิดหน้าเข้าสู่ระบบของระบบกลางไม่ได้", detail: probe.reason };
  }
  return [discovery, authorization];
}

/**
 * หน้าตั้งค่า Callback (resource system_admin) ค่าทั้งหมดมาจาก .env ของเซิร์ฟเวอร์ แสดงและตรวจได้ แก้จากเว็บไม่ได้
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
};
