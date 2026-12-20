import type { MenuPins } from "@pcshs/shared";

import { authedGet, authedSend, isRecord, type ApiResult } from "./api-client";

function isMenuPins(value: unknown): value is MenuPins {
  return isRecord(value) && Array.isArray(value.pinned) && value.pinned.every((item) => typeof item === "string");
}

/** GET /menu/pins — path ของเมนูที่ผู้ใช้ปักหมุดไว้ ตามลำดับที่เก็บ (ทุกคนที่เข้าสู่ระบบ ของตัวเองเท่านั้น) */
export function fetchMenuPins(): Promise<ApiResult<MenuPins>> {
  return authedGet("/menu/pins", isMenuPins);
}

/** PUT /menu/pins — แทนที่รายการปักหมุดทั้งหมด (ลำดับตามที่ส่ง ไม่เกิน MAX_MENU_PINS) คืนรายการที่เก็บจริง */
export function saveMenuPins(pinned: readonly string[]): Promise<ApiResult<MenuPins>> {
  return authedSend("PUT", "/menu/pins", { pinned }, isMenuPins);
}
