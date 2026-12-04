import { SignJWT, jwtVerify } from "jose";
import { uuid_schema } from "@pcshs/shared";
import { env } from "../../config/env";
import { HttpError } from "../../lib/http-error";

const ENCODER = new TextEncoder();
const ACCESS_KEY = ENCODER.encode(env.JWT_ACCESS_SECRET);
const REFRESH_KEY = ENCODER.encode(env.JWT_REFRESH_SECRET);
// issuer ของ token ที่แอปนี้ออกเอง (คนละตัวกับ issuer ของระบบกลาง) ห้ามรับ token ของระบบกลางเป็น access token ของแอปนี้
const ISSUER = "pcshs-app-api";

/** ข้อมูลใน access token มีแค่ id ผู้ใช้กับเวลาหมดอายุ (วินาที) บทบาทและสิทธิ์อ่านจากฐานข้อมูลทุกคำขอ */
export type AccessClaims = { id: string; expires_at: number };

export function signAccessToken(user: { id: string }) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${env.ACCESS_TTL_SECONDS}s`)
    .sign(ACCESS_KEY);
}

export function signRefreshToken(user_id: string, jti: string, expires_at: Date) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user_id)
    .setIssuer(ISSUER)
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expires_at.getTime() / 1000))
    .sign(REFRESH_KEY);
}

export async function verifyAccessToken(token: string): Promise<AccessClaims> {
  try {
    const { payload } = await jwtVerify(token, ACCESS_KEY, { issuer: ISSUER, algorithms: ["HS256"] });
    if (typeof payload.exp !== "number") throw new Error("no exp");
    return { id: uuid_schema.parse(payload.sub), expires_at: payload.exp };
  } catch {
    throw new HttpError("invalid_token");
  }
}

export async function verifyRefreshToken(token: string): Promise<{ userId: string; jti: string }> {
  try {
    const { payload } = await jwtVerify(token, REFRESH_KEY, { issuer: ISSUER, algorithms: ["HS256"] });
    if (!payload.jti) throw new Error("no jti");
    return { userId: uuid_schema.parse(payload.sub), jti: payload.jti };
  } catch {
    throw new HttpError("invalid_refresh_token");
  }
}
