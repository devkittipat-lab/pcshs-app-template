import { ACCESS_ACTIONS, type AccessAction, type ManagerCandidateList, type MenuGrant, type MenuGrantList, type SetMenuGrantInput } from "@pcshs/shared";
import { HttpError } from "../../lib/http-error";
import { menu_grants_repository as repo, type MenuGrantListRow } from "./menu-grants.repository";

function toMenuGrant(row: MenuGrantListRow): MenuGrant {
  return {
    id: row.id,
    resource: row.resource as MenuGrant["resource"],
    kind: row.kind,
    code: row.target_code,
    user_id: row.user_id,
    user_name: row.user_name,
    user_email: row.user_email,
    user_school_name: row.user_school_name,
    actions: sortActions(row.actions),
    updated_at: row.updated_at.toISOString(),
  };
}

/** ไม่ซ้ำ และเรียงตาม ACCESS_ACTIONS */
function sortActions(actions: readonly AccessAction[]): AccessAction[] {
  return ACCESS_ACTIONS.filter((action) => actions.includes(action));
}

/** สิทธิ์การเข้าถึงเมนู ผู้เรียกทุกเมธอดเป็น Dev ที่ router ตรวจสิทธิ์ system_admin แล้ว */
export const menu_grants_service = {
  async list(): Promise<MenuGrantList> {
    return { items: (await repo.list()).map(toMenuGrant) };
  },

  async searchCandidates(q: string): Promise<ManagerCandidateList> {
    return { items: await repo.searchCandidates(q) };
  },

  /** สร้างหรือแทนที่ actions ของ resource + ผู้รับ คืน null เมื่อ actions ว่าง (ลบแถวแล้ว) */
  async set(input: SetMenuGrantInput, added_by: string): Promise<MenuGrant | null> {
    const { resource, target } = input;
    const actions = sortActions(input.actions);
    if (actions.length === 0) {
      await repo.deleteFor(resource, target);
      return null;
    }
    if (target.kind === "user" && !(await repo.userExists(target.user_id))) throw new HttpError("user_not_found");
    const id = await repo.upsert({ resource, target, actions, added_by });
    const row = await repo.findListRow(id);
    // ถูกลบพร้อมกันระหว่างบันทึกกับอ่านกลับ
    if (!row) throw new HttpError("menu_grant_not_found");
    return toMenuGrant(row);
  },

  async remove(id: string): Promise<void> {
    if (!(await repo.delete(id))) throw new HttpError("menu_grant_not_found");
  },
};
