"use client";

import { useMemo } from "react";
import type { AppIcon } from "@/components/ui/icons";
import { useAccess } from "./access-provider";
import { useSystem } from "./system-provider";
import { visibleNav } from "./systems";

/** เมนูที่ปักหมุดได้ (หน้าแรกและ "เกี่ยวกับ" ไม่อยู่ในรายการ เหมือนเว็บหลัก) */
export type MenuLink = { href: string; title: string; icon: AppIcon };

/** เมนูทั้งหมดที่ผู้ใช้เห็นตอนนี้ (systems.ts กรองด้วยสิทธิ์แบบเดียวกับ sidebar) key = path เมนูย่อยใช้ชื่อ "กลุ่ม › รายการ" */
export function useMenuLinks(): Map<string, MenuLink> {
  const { systems } = useSystem();
  const { can } = useAccess();
  return useMemo(() => {
    const links = new Map<string, MenuLink>();
    for (const system of systems) {
      for (const item of visibleNav(system.nav, can)) {
        if (item.items) for (const sub of item.items) links.set(sub.href, { href: sub.href, title: `${item.title} › ${sub.title}`, icon: item.icon });
        else if (item.href) links.set(item.href, { href: item.href, title: item.title, icon: item.icon });
      }
    }
    return links;
  }, [systems, can]);
}
