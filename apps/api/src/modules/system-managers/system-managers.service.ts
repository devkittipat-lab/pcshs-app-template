import {
  FIRST_MANAGER_ROLE,
  type AddManagerInput,
  type ManagerCandidateList,
  type ManagerSetupStatus,
  type SystemManager,
  type SystemManagerList,
} from "@pcshs/shared";
import { env } from "../../config/env";
import { HttpError } from "../../lib/http-error";
import { ssoDeveloperSubs } from "../../lib/sso-developers";
import { system_managers_repository as repo, type ManagerListRow } from "./system-managers.repository";

/**
 * บัญชีนี้ตั้งตัวเองเป็นผู้จัดการระบบคนแรกได้ไหม: มีบทบาท FIRST_MANAGER_ROLE จากระบบกลาง
 * หรืออีเมลของบัญชี (ตามที่ระบบกลางส่งมาตอนเข้าสู่ระบบ) อยู่ใน FIRST_MANAGER_EMAILS ของ .env (ไม่ตั้ง = ไม่มีใครผ่านทางนี้)
 */
async function mayClaimFirst(user_id: string, roles: readonly string[]): Promise<boolean> {
  // ผู้ดูแล SSO เป็นเจ้าของอยู่แล้ว ไม่ต้องตั้งตัวเอง (และไม่เก็บแถวในตาราง)
  if (await isSsoDeveloper(user_id)) return false;
  if (roles.includes(FIRST_MANAGER_ROLE)) return true;
  if (env.FIRST_MANAGER_EMAILS.length === 0) return false;
  const email = (await repo.findUserEmail(user_id))?.email?.trim().toLowerCase();
  return email !== undefined && env.FIRST_MANAGER_EMAILS.includes(email);
}

/** บัญชีนี้เป็นผู้ดูแล SSO ของระบบนี้ที่ Data Center ไหน (อ่านจากแคชในหน่วยความจำ ไม่โยนข้อผิดพลาด) */
async function isSsoDeveloper(user_id: string): Promise<boolean> {
  const { subs } = await ssoDeveloperSubs();
  if (subs.size === 0) return false;
  const sub = await repo.findUserSub(user_id);
  return sub !== undefined && subs.has(sub);
}

function toManager(row: ManagerListRow): SystemManager {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.manager_name,
    email: row.manager_email,
    school_name: row.manager_school_name,
    is_owner: row.is_owner,
    pending: row.user_id === null,
    added_by_name: row.added_by_name,
    created_at: row.created_at.toISOString(),
  };
}

async function getManager(id: string): Promise<SystemManager> {
  const row = await repo.findListRow(id);
  if (!row) throw new HttpError("manager_not_found");
  return toManager(row);
}

export const system_managers_service = {
  async setupStatus(user_id: string, roles: readonly string[]): Promise<ManagerSetupStatus> {
    const has_manager = await repo.hasAny();
    return { has_manager, can_claim: !has_manager && (await mayClaimFirst(user_id, roles)) };
  },

  /** ตั้งตัวเองเป็นผู้จัดการระบบคนแรก (เจ้าของ) */
  async claim(user_id: string, roles: readonly string[]): Promise<SystemManager> {
    if (!(await mayClaimFirst(user_id, roles))) throw new HttpError("forbidden");
    const id = await repo.claimFirst(user_id);
    if (!id) throw new HttpError("manager_setup_done");
    return getManager(id);
  },

  async list(): Promise<SystemManagerList> {
    const { subs, known } = await ssoDeveloperSubs();
    const [rows, developers] = await Promise.all([repo.list(), repo.findUsersBySubs([...subs])]);
    return {
      items: rows.map(toManager),
      sso_developers: developers,
      sso_developers_pending: Math.max(0, subs.size - developers.length),
      sso_developers_known: known,
    };
  },

  async searchCandidates(q: string): Promise<ManagerCandidateList> {
    // ผู้ดูแล SSO เป็นเจ้าของอยู่แล้ว ไม่เสนอให้เพิ่มซ้ำ
    return { items: await repo.searchCandidates(q, [...(await ssoDeveloperSubs()).subs]) };
  },

  async add(input: AddManagerInput, added_by: string): Promise<SystemManager> {
    let user_id: string | null = null;
    let email: string | null = null;
    if ("user_id" in input) {
      const user = await repo.findUserEmail(input.user_id);
      if (!user) throw new HttpError("user_not_found");
      if (await isSsoDeveloper(user.id)) throw new HttpError("manager_exists");
      user_id = user.id;
      // มีคำเชิญอีเมลของบัญชีนี้ค้างอยู่แล้ว ถือว่าซ้ำ
      email = user.email?.toLowerCase() ?? null;
      if (await repo.existsFor({ user_id, email })) throw new HttpError("manager_exists");
      email = null;
    } else {
      // อีเมลตรงกับบัญชีเดียวที่มีอยู่ → ผูกทันที (ตรงหลายบัญชี = กำกวม คงเป็นคำเชิญจนกว่าจะมีคนเข้าสู่ระบบ)
      const matches = await repo.findUsersByEmail(input.email);
      user_id = matches.length === 1 ? (matches[0]?.id ?? null) : null;
      if (user_id === null) email = input.email;
      if (await repo.existsFor({ user_id, email: input.email })) throw new HttpError("manager_exists");
    }
    const id = await repo.insert({ user_id, email, added_by });
    if (!id) throw new HttpError("manager_exists");
    return getManager(id);
  },

  async remove(id: string): Promise<void> {
    const row = await repo.findById(id);
    if (!row) throw new HttpError("manager_not_found");
    if (row.is_owner) throw new HttpError("manager_owner_locked");
    // ถูกลบไปพร้อมกันระหว่างนี้ = ถือว่าไม่พบ
    if (!(await repo.deleteNonOwner(id))) throw new HttpError("manager_not_found");
  },

  /**
   * ตอนเข้าสู่ระบบ: ผูกคำเชิญอีเมลที่ตรงกับอีเมลของผู้ใช้ (ตัวพิมพ์เล็ก) เข้ากับบัญชีนี้
   * ระบบกลางส่ง email_verified = false มา = ไม่ผูก (ไม่ส่งมา = ผูกได้) ล้มเหลวแล้วไม่ทำให้เข้าสู่ระบบล้ม
   */
  async bindInviteOnLogin(user_id: string, email: string | null, email_verified: boolean | null): Promise<void> {
    if (!email || email_verified === false) return;
    try {
      await repo.bindPendingEmail(user_id, email.toLowerCase());
    } catch (error) {
      console.error("[system-managers] ผูกคำเชิญอีเมลตอนเข้าสู่ระบบไม่สำเร็จ:", error instanceof Error ? error.message : "unknown");
    }
  },
};
