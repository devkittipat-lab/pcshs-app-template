import { Router, type Request, type Response } from "express";
import { DEFAULT_RETURN_TO, sso_login_query_schema, type AccessSnapshot, type SsoErrorCode } from "@pcshs/shared";
import { WEB_ORIGIN } from "../../config/env";
import { HttpError } from "../../lib/http-error";
import { sendNoContent, sendOk } from "../../lib/respond";
import { BIND_COOKIE_NAME, BIND_COOKIE_OPTIONS, REFRESH_COOKIE_NAME, REFRESH_COOKIE_OPTIONS, SSO_REQUEST_TTL_MS } from "./auth.cookies";
import { createLimiter } from "./auth.limiter";
import { currentUser, requireAuth, requireTrustedOrigin } from "./auth.middleware";
import { auth_service, type IssuedSession, type RequestContext } from "./auth.service";

// เกณฑ์ต่อ IP ในช่วง 15 นาที: ตั้งสูงพอให้ทั้งโรงเรียนที่ออกเน็ตด้วย IP สาธารณะเดียวกันเข้าสู่ระบบพร้อมกันตอนเช้าได้
const SSO_LOGIN_LIMIT = 300;
const SSO_CALLBACK_LIMIT = 300;
const FAILED_REFRESH_LIMIT = 60;

function contextOf(req: Request): RequestContext {
  return { ip: req.ip ?? null, userAgent: req.headers["user-agent"] };
}

function setRefreshCookie(res: Response, issued: IssuedSession) {
  res.cookie(REFRESH_COOKIE_NAME, issued.refreshToken, REFRESH_COOKIE_OPTIONS);
}

function redirectToLoginPage(res: Response, code: SsoErrorCode) {
  res.redirect(302, `${WEB_ORIGIN}/login?error=${code}`);
}

// /login และ /callback เบราว์เซอร์เปิดตรงๆ เกินเกณฑ์จึงพากลับหน้า login พร้อมข้อความ แทนการแสดง JSON
const rateLimitedToLoginPage = (res: Response) => redirectToLoginPage(res, "sso_rate_limited");
const login_limiter = createLimiter(SSO_LOGIN_LIMIT, false, rateLimitedToLoginPage);
const callback_limiter = createLimiter(SSO_CALLBACK_LIMIT, false, rateLimitedToLoginPage);
const refresh_limiter = createLimiter(FAILED_REFRESH_LIMIT, true);

export const auth_router = Router();

/**
 * เริ่มเข้าสู่ระบบ (ตามไฟล์คู่มือจากเมนู SSO และ API Access ของ PCSHS Data Center): ปุ่มบนหน้าเว็บเป็นลิงก์มาที่นี่ตรงๆ
 * สร้าง state / nonce / PKCE เก็บในฐานข้อมูล ตั้งคุกกี้ผูกเบราว์เซอร์ แล้วพาไปหน้าเข้าสู่ระบบของระบบกลาง
 * เป็น GET ได้เพราะไม่มีผลกับบัญชีใด: แค่เปิดคำขอใหม่ที่ใช้ได้เฉพาะเบราว์เซอร์ที่ถือคุกกี้ผูกนี้ (คำขอค้างหมดอายุใน 10 นาที)
 */
auth_router.get("/login", login_limiter, async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const { return_to } = sso_login_query_schema.parse({ return_to: req.query.return_to });
  try {
    const started = await auth_service.startSso(return_to);
    res.cookie(BIND_COOKIE_NAME, started.bindToken, { ...BIND_COOKIE_OPTIONS, maxAge: SSO_REQUEST_TTL_MS });
    res.redirect(302, started.authorizationUrl);
  } catch (error) {
    if (!(error instanceof HttpError && error.code === "sso_unavailable")) {
      console.error("[sso] เริ่มเข้าสู่ระบบไม่สำเร็จ:", error instanceof Error ? error.message : error);
    }
    redirectToLoginPage(res, "sso_unavailable");
  }
});

/**
 * ระบบกลางเด้งเบราว์เซอร์กลับมาที่นี่ (ที่อยู่นี้ต้องตรงกับ CORE_OIDC_REDIRECT_URI ที่ลงทะเบียนไว้)
 * ตอบ 302 กลับหน้าเว็บเสมอ ไม่ตอบหน้า error ดิบ และไม่ log query (มี code)
 * เป็น GET ที่เปลี่ยนสถานะได้เพราะมาตรฐาน OAuth กำหนด ยืนยันด้วย state (ใช้ครั้งเดียว) + คุกกี้ผูกเบราว์เซอร์แทน
 */
auth_router.get("/callback", callback_limiter, async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.clearCookie(BIND_COOKIE_NAME, BIND_COOKIE_OPTIONS);
  const query_text = (value: unknown) => (typeof value === "string" && value ? value : undefined);
  try {
    const outcome = await auth_service.completeSso(
      {
        state: query_text(req.query.state),
        error: query_text(req.query.error),
        search: new URL(req.originalUrl, "http://callback.invalid").search,
        bindCookie: query_text(req.cookies?.[BIND_COOKIE_NAME]),
      },
      contextOf(req),
    );
    if (outcome.kind === "error") return redirectToLoginPage(res, outcome.code);
    setRefreshCookie(res, outcome.issued);
    res.redirect(302, `${WEB_ORIGIN}${outcome.returnTo || DEFAULT_RETURN_TO}`);
  } catch (error) {
    console.error("[sso] callback ขัดข้อง:", error instanceof Error ? error.message : error);
    redirectToLoginPage(res, "sso_failed");
  }
});

/** สิทธิ์ที่ได้จริงของผู้ใช้ (จากส่วนกลาง ณ ตอนเข้าสู่ระบบ + ROLE_ACCESS) เว็บใช้ซ่อน/แสดงเมนู การตรวจจริงอยู่ที่ API เสมอ */
auth_router.get("/me/access", requireAuth, (req, res) => {
  const user = currentUser(req);
  sendOk<AccessSnapshot>(res, { roles: user.roles, access: user.access, via_dev: user.via_dev });
});

// สองเส้นนี้ใช้คุกกี้ refresh จึงตรวจ Origin กันคำขอข้ามเว็บ
auth_router.post("/refresh", requireTrustedOrigin, refresh_limiter, async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!token) throw new HttpError("missing_refresh_token");
  const issued = await auth_service.refresh(token);
  setRefreshCookie(res, issued);
  sendOk(res, issued.session);
});

/**
 * ออกจากแอปนี้เท่านั้น: ระบบกลางยังไม่รองรับการออกจากระบบข้ามระบบ ผู้ใช้ยังค้างอยู่ในระบบกลาง
 * (กดเข้าสู่ระบบอีกครั้งจะกลับเข้ามาได้ทันที หน้าเว็บจึงเตือนให้ออกจากระบบกลางด้วยเมื่อใช้เครื่องร่วมกัน)
 */
auth_router.post("/logout", requireTrustedOrigin, async (req, res) => {
  await auth_service.logout(req.cookies?.[REFRESH_COOKIE_NAME], contextOf(req));
  res.clearCookie(REFRESH_COOKIE_NAME, REFRESH_COOKIE_OPTIONS);
  sendNoContent(res);
});
