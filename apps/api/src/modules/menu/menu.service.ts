import type { MenuPins } from "@pcshs/shared";
import { menu_repository as repo } from "./menu.repository";

export const menu_service = {
  /** ทางลัดของตัวเอง (ยังไม่เคยปักหมุด = ว่าง) */
  async getPins(user_id: string): Promise<MenuPins> {
    return { pinned: (await repo.findPinned(user_id)) ?? [] };
  },
  /** แทนที่ทั้งรายการ ไม่ตรวจว่า path เป็นเมนูที่มีจริง (เว็บกรองเอง ทางลัดไม่ให้สิทธิ์) */
  async setPins(user_id: string, pinned: string[]): Promise<MenuPins> {
    return { pinned: await repo.savePinned(user_id, pinned) };
  },
};
