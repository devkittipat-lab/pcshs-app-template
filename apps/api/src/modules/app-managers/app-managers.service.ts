import type {
  AddAppManagerInput,
  AppManager,
  AppManagerCandidateSearchInput,
  AppManagerList,
  ManagerCandidateList,
} from "@pcshs/shared";
import { HttpError } from "../../lib/http-error";
import { app_managers_repository as repo, type AppManagerListRow } from "./app-managers.repository";

function toManager(row: AppManagerListRow): AppManager {
  return {
    id: row.id,
    level: row.level,
    user_id: row.user_id,
    name: row.manager_name,
    email: row.manager_email,
    school_name: row.manager_school_name,
    pending: row.user_id === null,
    added_by_name: row.added_by_name,
    created_at: row.created_at.toISOString(),
  };
}

async function getManager(id: string): Promise<AppManager> {
  const row = await repo.findListRow(id);
  if (!row) throw new HttpError("manager_not_found");
  return toManager(row);
}

/** ผู้จัดการโรงเรียน/กลุ่ม (auth.app_managers) ผู้เรียกทุกเมธอดเป็น Dev ที่ router ตรวจสิทธิ์ system_admin แล้ว */
export const app_managers_service = {
  async list(): Promise<AppManagerList> {
    return { items: (await repo.list()).map(toManager) };
  },

  async searchCandidates(input: AppManagerCandidateSearchInput): Promise<ManagerCandidateList> {
    return { items: await repo.searchCandidates(input.level, input.q) };
  },

  async add(input: AddAppManagerInput, added_by: string): Promise<AppManager> {
    const { level } = input;
    let user_id: string | null = null;
    let email: string | null = null;
    if ("user_id" in input) {
      const user = await repo.findUserEmail(input.user_id);
      if (!user) throw new HttpError("user_not_found");
      user_id = user.id;
      // มีคำเชิญอีเมลของบัญชีนี้ในระดับเดียวกันค้างอยู่แล้ว ถือว่าซ้ำ
      if (await repo.existsFor(level, { user_id, email: user.email?.toLowerCase() ?? null })) throw new HttpError("manager_exists");
    } else {
      // อีเมลตรงกับบัญชีเดียวที่มีอยู่ → ผูกทันที (ตรงหลายบัญชี = กำกวม คงเป็นคำเชิญจนกว่าจะมีคนเข้าสู่ระบบ)
      const matches = await repo.findUsersByEmail(input.email);
      user_id = matches.length === 1 ? (matches[0]?.id ?? null) : null;
      if (user_id === null) email = input.email;
      if (await repo.existsFor(level, { user_id, email: input.email })) throw new HttpError("manager_exists");
    }
    const id = await repo.insert({ level, user_id, email, added_by });
    if (!id) throw new HttpError("manager_exists");
    return getManager(id);
  },

  async remove(id: string): Promise<void> {
    if (!(await repo.delete(id))) throw new HttpError("manager_not_found");
  },

  /**
   * ตอนเข้าสู่ระบบ: ผูกคำเชิญอีเมลที่ตรงกับอีเมลของผู้ใช้ (ตัวพิมพ์เล็ก) เข้ากับบัญชีนี้ (ได้หลายระดับ)
   * ระบบกลางส่ง email_verified = false มา = ไม่ผูก (ไม่ส่งมา = ผูกได้) ล้มเหลวแล้วไม่ทำให้เข้าสู่ระบบล้ม
   */
  async bindInviteOnLogin(user_id: string, email: string | null, email_verified: boolean | null): Promise<void> {
    if (!email || email_verified === false) return;
    try {
      await repo.bindPendingEmail(user_id, email.toLowerCase());
    } catch (error) {
      console.error("[app-managers] ผูกคำเชิญอีเมลตอนเข้าสู่ระบบไม่สำเร็จ:", error instanceof Error ? error.message : "unknown");
    }
  },
};
