import { ERROR_CODES, type AuthSession, type ProblemDetails } from "@pcshs/shared";

import { getAccessToken, getSessionUser, setAccessToken, setSessionUser } from "./auth-session";

/** ที่อยู่ API (ฝังตอน build จาก NEXT_PUBLIC_API_URL) */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

export type ApiResult<T> =
  | { ok: true; data: T }
  // problem เป็น null เมื่อเชื่อมต่อเซิร์ฟเวอร์ไม่ได้ หรือ response ไม่ใช่รูปแบบที่รู้จัก
  // unauthenticated = ไม่มีเซสชันที่ใช้ได้แล้ว (ต่ออายุไม่ได้) ต้องเข้าสู่ระบบใหม่
  | { ok: false; problem: ProblemDetails | null; unauthenticated?: boolean };

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** ใช้ตรวจคำตอบ 204 (ไม่มีเนื้อหา) */
export function isNoContent(value: unknown): value is null {
  return value === null;
}

function isProblemDetails(value: unknown): value is ProblemDetails {
  return (
    isRecord(value) &&
    typeof value.title === "string" &&
    typeof value.code === "string" &&
    (ERROR_CODES as readonly string[]).includes(value.code)
  );
}

function isAuthSession(value: unknown): value is AuthSession {
  return isRecord(value) && typeof value.access_token === "string" && isRecord(value.user);
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** เรียก API (refresh token เป็น httpOnly cookie ที่เซิร์ฟเวอร์ตั้ง) และตรวจรูปแบบ response ด้วย `check` */
async function request<T>(
  path: string,
  options: { method: Method; body?: unknown; token?: string },
  check: (value: unknown) => value is T,
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method,
      headers: {
        ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      credentials: "include",
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    return { ok: false, problem: null };
  }

  const body = await readJson(response);
  if (response.ok && check(body)) return { ok: true, data: body };
  return { ok: false, problem: isProblemDetails(body) ? body : null };
}

/** POST /auth/refresh — ขอ access token ใหม่จาก refresh cookie (หมุน refresh token ทุกครั้ง ใบเก่าใช้ซ้ำไม่ได้) */
async function refreshAndStore(): Promise<ApiResult<AuthSession>> {
  const result = await request("/auth/refresh", { method: "POST" }, isAuthSession);
  if (result.ok) {
    setAccessToken(result.data.access_token);
    setSessionUser(result.data.user);
  }
  return result;
}

let pending_refresh: Promise<ApiResult<AuthSession>> | null = null;

/**
 * ขอ token ใหม่จาก refresh cookie เรียกซ้อนกันใช้ request เดียวกัน เพราะ refresh token ใช้ได้ครั้งเดียว ถ้าส่งซ้ำพร้อมกัน
 * (เช่น React Strict Mode ใน dev หรือหลายส่วนของหน้าพบว่า token หมดอายุพร้อมกัน) ใบที่สองจะถูกตรวจเป็นการใช้ซ้ำแล้วเพิกถอนทุก token ของผู้ใช้
 */
export function refreshSession(): Promise<ApiResult<AuthSession>> {
  const attempt = (pending_refresh ??= refreshAndStore());
  void attempt.finally(() => {
    if (pending_refresh === attempt) pending_refresh = null;
  });
  return attempt;
}

/** คืนเซสชันปัจจุบันของแท็บนี้ ถ้ายังอยู่ในหน่วยความจำใช้เลย ไม่งั้น (เช่น โหลดหน้าใหม่ หรือเพิ่งกลับมาจากระบบกลาง) ขอใหม่ด้วย refresh cookie */
export async function ensureSession(): Promise<ApiResult<AuthSession>> {
  const token = getAccessToken();
  const user = getSessionUser();
  if (token && user) return { ok: true, data: { access_token: token, user } };
  return refreshSession();
}

/** access token ที่ใช้ได้ตอนนี้ (ไม่มีในหน่วยความจำก็ขอใหม่) null = ไม่มีเซสชันแล้ว ต้องเข้าสู่ระบบใหม่ */
async function currentToken(): Promise<string | null> {
  const token = getAccessToken();
  if (token) return token;
  const result = await refreshSession();
  return result.ok ? result.data.access_token : null;
}

/**
 * คำขอที่ต้องเข้าสู่ระบบ: ใช้ access token ในหน่วยความจำ (ไม่มีก็ขอใหม่) ถ้าตอบ 401 ต่ออายุแล้วลองใหม่หนึ่งครั้ง
 * ต่ออายุไม่ได้ = ไม่มีเซสชันแล้ว (unauthenticated) ให้ผู้เรียกพาไปหน้า login
 */
async function authedRequest<T>(method: Method, path: string, body: unknown, check: (value: unknown) => value is T): Promise<ApiResult<T>> {
  const token = await currentToken();
  if (!token) return { ok: false, problem: null, unauthenticated: true };
  let result = await request(path, { method, body, token }, check);
  if (!result.ok && result.problem?.status === 401) {
    const refreshed = await refreshSession();
    if (!refreshed.ok) return { ok: false, problem: refreshed.problem, unauthenticated: true };
    result = await request(path, { method, body, token: refreshed.data.access_token }, check);
  }
  return result;
}

/** GET ที่ต้องเข้าสู่ระบบ */
export function authedGet<T>(path: string, check: (value: unknown) => value is T): Promise<ApiResult<T>> {
  return authedRequest("GET", path, undefined, check);
}

/** คำขอที่เปลี่ยนข้อมูลและต้องเข้าสู่ระบบ (body = undefined สำหรับคำขอที่ไม่มีเนื้อหา เช่น DELETE) */
export function authedSend<T>(
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body: unknown,
  check: (value: unknown) => value is T,
): Promise<ApiResult<T>> {
  return authedRequest(method, path, body, check);
}

/** POST /auth/logout ของแอปนี้ (ไม่ต้องใช้ access token: เพิกถอนจาก refresh cookie) */
export async function postLogout(): Promise<void> {
  await request("/auth/logout", { method: "POST" }, isNoContent);
}
