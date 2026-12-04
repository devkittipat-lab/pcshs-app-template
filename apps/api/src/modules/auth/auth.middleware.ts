import type { NextFunction, Request, RequestHandler, Response } from "express";
import { devViewResources, effectiveAccess, hasAccess, type AccessAction, type PermissionMap, type Resource } from "@pcshs/shared";
import { WEB_ORIGIN } from "../../config/env";
import { HttpError } from "../../lib/http-error";
import { users_service } from "../users/users.service";
import { verifyAccessToken } from "./tokens";

const BEARER_PREFIX = "Bearer ";

/**
 * ผู้เรียกที่ผ่านการยืนยันตัวตน: id จาก token ส่วนโรงเรียน บทบาท และสิทธิ์อ่านจากฐานข้อมูล (ค่าจากส่วนกลาง ณ ตอนเข้าสู่ระบบล่าสุด)
 * access = สิทธิ์จากส่วนกลางรวมกับ ROLE_ACCESS และสิทธิ์ที่แอปให้เอง (system_admin, school_manager, group_manager) แล้ว
 */
export type AuthUser = { id: string; school_id: string | null; roles: string[]; access: PermissionMap; via_dev: Resource[]; expires_at: number };

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith(BEARER_PREFIX)) throw new HttpError("missing_token");
  const claims = await verifyAccessToken(header.slice(BEARER_PREFIX.length));
  const subject = await users_service.findAccessSubject(claims.id);
  if (!subject) throw new HttpError("invalid_token");
  const local = { system: subject.manager, school_manager: subject.school_manager, group_manager: subject.group_manager, grants: subject.menu_grants };
  req.user = {
    id: subject.id,
    school_id: subject.school_id,
    roles: subject.roles,
    access: effectiveAccess(subject.roles, subject.permissions, local),
    // ระดับที่เห็นเพราะเป็น Dev เว็บใช้ติดป้ายบอกผู้ใช้
    via_dev: devViewResources(local),
    expires_at: claims.expires_at,
  };
  next();
}

/**
 * กันคำขอข้ามเว็บ (CSRF) ที่ใช้คุกกี้: ถ้าเบราว์เซอร์แนบหัว Origin มาและไม่ตรงกับเว็บของเรา ปฏิเสธ
 * (SameSite=Lax กันข้ามไซต์อยู่แล้ว แต่ไม่กันเว็บอื่นใต้โดเมนเดียวกัน) ไม่มี Origin = ไม่ใช่เบราว์เซอร์ ซึ่งไม่มีคุกกี้ของผู้ใช้อยู่แล้ว
 */
export function requireTrustedOrigin(req: Request, _res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  if (origin && origin !== WEB_ORIGIN) throw new HttpError("forbidden");
  next();
}

/** ต้องมีสิทธิ์ทำการกระทำนี้กับระบบนี้ตามที่ส่วนกลางกำหนด (ต้องอยู่หลัง requireAuth) */
export function requireAccess(resource: Resource, action: AccessAction): RequestHandler {
  return (req, _res, next) => {
    if (!req.user || !hasAccess(req.user.access, resource, action)) throw new HttpError("forbidden");
    next();
  };
}

/** ผู้ใช้ที่ผ่าน requireAuth แล้ว (ไม่เชื่อ id จาก request) */
export function currentUser(req: Request): AuthUser {
  if (!req.user) throw new HttpError("missing_token");
  return req.user;
}

/** โรงเรียนของผู้ใช้ตามส่วนกลาง ใช้จำกัดข้อมูลของระบบงานที่แยกตามโรงเรียน ไม่สังกัดโรงเรียน = 403 school_required */
export function currentSchoolId(req: Request): string {
  const school_id = currentUser(req).school_id;
  if (!school_id) throw new HttpError("school_required");
  return school_id;
}
