"use client";

import { createContext, useContext, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useAccess } from "./access-provider";
import { SYSTEMS, type AppSystem } from "./systems";

type SystemContextValue = {
  /** ระบบงานที่ผู้ใช้มีสิทธิ์ใช้ (กรองตามสิทธิ์) แต่ละระบบเป็นหนึ่งกลุ่มเมนูใน sidebar */
  systems: ReadonlyArray<AppSystem>;
  /** ระบบที่หน้าปัจจุบันเป็นเมนูของมัน (ใช้ใน breadcrumb) null = หน้าที่ไม่อยู่ในระบบใด เช่น หน้าแรก */
  system: AppSystem | null;
};

const SystemContext = createContext<SystemContextValue | null>(null);

function systemOfPath(systems: ReadonlyArray<AppSystem>, pathname: string): AppSystem | undefined {
  return systems.find((item) => item.nav.some((nav) => nav.href === pathname || nav.items?.some((sub) => sub.href === pathname)));
}

/** ระบบงานที่ผู้ใช้เห็น (SYSTEMS ใน systems.ts กรองตามสิทธิ์อ่าน) ใช้ได้เฉพาะใต้ AccessProvider */
export function SystemProvider({ children }: { children: ReactNode }) {
  const { can } = useAccess();
  const pathname = usePathname();
  // ระบบที่ไม่ระบุ resource ทุกคนเห็น (เมนูย่อยข้างในกรองตามสิทธิ์ต่างหาก)
  const systems = SYSTEMS.filter((item) => !item.resource || can(item.resource, "read"));
  const system = systemOfPath(systems, pathname) ?? null;

  return <SystemContext value={{ systems, system }}>{children}</SystemContext>;
}

export function useSystem(): SystemContextValue {
  const value = useContext(SystemContext);
  if (!value) throw new Error("useSystem ต้องใช้ภายใต้ SystemProvider");
  return value;
}
