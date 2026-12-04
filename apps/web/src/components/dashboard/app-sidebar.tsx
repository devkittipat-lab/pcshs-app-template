"use client";

import { Sparkle } from "@/components/dashboard/sparkle";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarRail, useSidebar } from "@/components/ui/sidebar";
import { useAccess } from "./access-provider";
import { NavMain, NavSection } from "./nav-main";
import { SidebarVersion } from "./nav-user";
import { SidebarBrand } from "./sidebar-brand";
import { useSystem } from "./system-provider";
import { ABOUT_ITEM, HOME_ITEM, SECTIONS, visibleNav, type AppSection } from "./systems";

/**
 * แถบเมนูด้านข้างของหน้าหลังเข้าสู่ระบบ (โครงแบบ A: sidebar สีน้ำเงินลอยข้างแผ่นเนื้อหา ใช้ Sidebar variant inset ของ shadcn)
 * เมนูเดียวรวมทุกระบบงานที่ผู้ใช้มีสิทธิ์ จัดเป็นส่วนตามระดับของผู้ใช้ (SECTIONS ใน systems.ts):
 * หน้าแรก > ผู้ใช้งานทั่วไป > ผู้จัดการโรงเรียน > ผู้จัดการกลุ่ม > (ชิดขอบล่าง) "เกี่ยวกับ" แล้วเส้นกั้นและส่วน DEV
 * "เกี่ยวกับ" อยู่ชิดล่างเหนือเส้นกั้นของส่วน DEV (เจ้าของโปรเจกต์กำหนด 2026-12-04) ผู้ที่ไม่เห็นส่วน DEV จะเห็นเป็นรายการล่างสุด
 * ส่วนที่ผู้ใช้ไม่มีเมนูให้เห็นไม่แสดงเลย ส่วนที่มีระบบงานเดียวไม่ต้องมีหัวกลุ่มซ้ำชื่อระบบ
 */
export function AppSidebar() {
  const { systems } = useSystem();
  const { can, viaDev } = useAccess();
  const { isMobile } = useSidebar();

  const renderSection = (section: AppSection) => {
    const groups = systems
      .filter((system) => system.section === section.key)
      .map((system) => ({ key: system.key, name: system.name, nav: visibleNav(system.nav, can) }))
      .filter((group) => group.nav.length > 0);
    if (groups.length === 0) return null;
    return (
      <NavSection key={section.key} section={section} viaDev={viaDev(section.resource)}>
        {groups.map((group) => (
          // ส่วนมีระบบงานเดียวไม่ต้องมีหัวกลุ่มซ้ำชื่อระบบ
          <NavMain key={group.key} label={groups.length > 1 ? group.name : undefined} items={group.nav} />
        ))}
      </NavSection>
    );
  };

  return (
    // จอใหญ่: พื้นหลัง (ไล่สี + จุดระยิบระยับ) อยู่ที่ชั้นหลังสุดของโครงหน้า (dashboard-shell.tsx) ตัว sidebar จึงโปร่งใส
    // จอมือถือ: แผงเลื่อนมีพื้นหลังไล่สีจาก globals.css และวาดจุดระยิบระยับในแผงเอง
    <Sidebar variant="inset" collapsible="icon" className="[&>[data-slot=sidebar-inner]]:relative [&>[data-slot=sidebar-inner]]:bg-transparent">
      {isMobile ? <Sparkle className="block" still /> : null}
      <SidebarHeader className="relative z-1">
        <SidebarBrand />
      </SidebarHeader>
      <SidebarContent className="relative z-1 gap-0">
        <NavMain items={[HOME_ITEM]} />
        {SECTIONS.filter((section) => !section.bottom).map(renderSection)}
        {/* ส่วนที่ bottom: true ชิดขอบล่างของแถบ (mt-auto) เมนูยาวเกินจอก็ยังเลื่อนถึง */}
        <div className="mt-auto pt-2">
          {/* "เกี่ยวกับ" อยู่เหนือเส้นกั้นของส่วน DEV ทุกคนที่เข้าสู่ระบบเห็น */}
          <NavMain items={[ABOUT_ITEM]} />
          {SECTIONS.filter((section) => section.bottom).map(renderSection)}
        </div>
      </SidebarContent>
      <SidebarFooter className="relative z-1">
        <SidebarVersion />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
