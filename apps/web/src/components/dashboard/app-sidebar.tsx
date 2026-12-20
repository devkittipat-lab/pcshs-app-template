"use client";

import { Sidebar, SidebarRail, useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { useAccess } from "./access-provider";
import { MenuBoard, MenuBoardButton, RailBoardButton, useMenuBoardState, useShortcutLabel } from "./menu-board";
import { NavMain, NavSection, RailDivider, RailMain } from "./nav-main";
import { PinsHint, PinsSection, RailPins } from "./nav-pins";
import { SidebarStatus } from "./nav-user";
import { RailBrand, SidebarBrand } from "./sidebar-brand";
import { useSystem } from "./system-provider";
import { ABOUT_ITEM, HOME_ITEM, SECTIONS, visibleNav, type AppSection } from "./systems";

/**
 * แถบเมนูด้านข้างของหน้าหลังเข้าสู่ระบบ: หน้าตาและพฤติกรรมตรงกับเว็บหลัก (แถบเดียวพื้นน้ำเงินเข้มทึบ --rail เต็มความสูง)
 *   กางเต็ม 264px: หัว (ตรา ชื่อแอป) › ปุ่ม "เมนูทั้งหมด" (⌘K) › หน้าแรก › แต่ละส่วนของเมนู › (ชิดขอบล่าง) ส่วน DEV › ท้ายแถบ: "เกี่ยวกับ" คู่กับสถานะระบบ
 *   ย่อ = รางไอคอน 64px (ค่าเริ่มต้นของผู้ใช้ใหม่ กดขยายแล้วจำไว้ต่อเครื่อง) ชี้ไอคอนเห็นชื่อ กลุ่มที่มีเมนูย่อยชี้แล้วเปิดรายการออกทางขวา
 *   จอแคบกว่า lg (1024px) เป็นแผงเลื่อนจากซ้าย แถวสูง 44 กดลิงก์แล้วแผงปิด
 * เมนูเดียวรวมทุกระบบงานที่ผู้ใช้มีสิทธิ์ จัดเป็นส่วนตามระดับของผู้ใช้ (SECTIONS ใน systems.ts)
 * "เกี่ยวกับ" อยู่ท้ายแถบคู่กับปุ่มสถานะระบบ เหมือนเว็บหลัก (รางย่อ: ท้ายราง ต่อจากส่วน DEV แล้วปุ่มสถานะ) ทุกคนที่เข้าสู่ระบบเห็น
 * ส่วนที่ผู้ใช้ไม่มีเมนูให้เห็นไม่แสดงเลย ส่วนที่มีระบบงานเดียวไม่ต้องมีหัวกลุ่มซ้ำชื่อระบบ
 * "ทางลัดของฉัน" (เมนูที่ปักหมุดด้วยดาว ดู menu-pins.tsx) อยู่ใต้ "หน้าแรก" ไม่มีทางลัด = ไม่มีส่วนนี้ แต่มีการ์ดบอกวิธีเพิ่มท้ายรายการ
 * (เมนูที่ผู้ใช้จัดกลุ่มเอง ตัวเลขแจ้งเตือน และจำนวนคนออนไลน์ ของเว็บหลักไม่มีใน template นี้ เพราะไม่มีข้อมูลรองรับ)
 */
export function AppSidebar() {
  const { systems } = useSystem();
  const { can, viaDev } = useAccess();
  const { isMobile, state, setOpenMobile } = useSidebar();
  const collapsed = !isMobile && state === "collapsed";
  const { open: board_open, set_open: set_board_open } = useMenuBoardState();
  const shortcut_label = useShortcutLabel();
  /** เปิดหรือปิดหน้าต่าง "เมนูทั้งหมด" (มือถือปิดแผงเมนูก่อนเปิด) */
  const toggleBoard = () => {
    if (!board_open && isMobile) setOpenMobile(false);
    set_board_open(!board_open);
  };

  /** ส่วนของเมนูที่ผู้ใช้เห็นจริง (ส่วนที่ไม่มีเมนูให้เห็นไม่อยู่ในรายการ) */
  const sections = SECTIONS.map((section) => ({
    section,
    groups: systems
      .filter((system) => system.section === section.key)
      .map((system) => ({ key: system.key, name: system.name, nav: visibleNav(system.nav, can) }))
      .filter((group) => group.nav.length > 0),
  })).filter((entry) => entry.groups.length > 0);
  const main_sections = sections.filter((entry) => !entry.section.bottom);
  const bottom_sections = sections.filter((entry) => entry.section.bottom);

  /** เปิดกล่อง "เมนูทั้งหมด" ให้กดดาวจัดทางลัด (มือถือปิดแผงเมนูก่อน) */
  const openBoard = () => {
    if (isMobile) setOpenMobile(false);
    set_board_open(true);
  };

  const renderSection = ({ section, groups }: { section: AppSection; groups: (typeof sections)[number]["groups"] }) => (
    <NavSection key={section.key} section={section} viaDev={viaDev(section.resource)}>
      {groups.map((group) => (
        // ส่วนมีระบบงานเดียวไม่ต้องมีหัวกลุ่มซ้ำชื่อระบบ
        <NavMain key={group.key} label={groups.length > 1 ? group.name : undefined} items={group.nav} mobile={isMobile} />
      ))}
    </NavSection>
  );

  return (
    <>
      <Sidebar collapsible="icon" className="z-30 group-data-[side=left]:border-r-0">
        {/* ตัดส่วนเกินระหว่างความกว้างของแถบเลื่อนตอนย่อ/ขยาย (รายการกางเต็มกว้างคงที่ 264px จึงไม่ถูกบีบระหว่างทาง) */}
        <div className="flex h-full min-h-0 w-full overflow-hidden bg-rail">
          {collapsed ? (
            <div className="flex h-full w-full flex-col items-center gap-1 overflow-y-auto bg-rail pt-3.5 pb-3 text-rail-foreground [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <RailBrand />
              <RailBoardButton open={board_open} shortcut_label={shortcut_label} onClick={toggleBoard} />
              <RailMain items={[HOME_ITEM]} />
              <RailPins />
              {main_sections.map((entry) => (
                <div key={entry.section.key} role="group" aria-label={entry.section.name} className="flex w-full shrink-0 flex-col items-center gap-1">
                  <RailDivider />
                  {entry.groups.map((group) => (
                    <RailMain key={group.key} items={group.nav} />
                  ))}
                </div>
              ))}
              <span aria-hidden="true" className="min-h-2 flex-1" />
              {bottom_sections.map((entry) => (
                <div key={entry.section.key} role="group" aria-label={entry.section.name} className="flex w-full shrink-0 flex-col items-center gap-1">
                  <RailDivider />
                  {entry.groups.map((group) => (
                    <RailMain key={group.key} items={group.nav} />
                  ))}
                </div>
              ))}
              <RailDivider />
              <RailMain items={[ABOUT_ITEM]} />
              <SidebarStatus collapsed />
            </div>
          ) : (
            <div className={cn("flex h-full min-h-0 flex-col bg-rail text-rail-foreground", isMobile ? "w-full" : "w-(--sidebar-width) shrink-0")}>
              <SidebarBrand onClose={isMobile ? () => setOpenMobile(false) : undefined} />
              <MenuBoardButton open={board_open} mobile={isMobile} shortcut_label={shortcut_label} onClick={toggleBoard} />
              <nav
                aria-label="เมนูหลัก"
                className={cn(
                  "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 pt-0.5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                  isMobile && "[mask-image:linear-gradient(to_bottom,#000_calc(100%-28px),transparent)]",
                )}
              >
                <NavMain items={[HOME_ITEM]} mobile={isMobile} />
                <PinsSection mobile={isMobile} onManage={openBoard} />
                {main_sections.map(renderSection)}
                <PinsHint onManage={openBoard} />
                {/* ส่วนที่ bottom: true ชิดขอบล่างของแถบ (mt-auto) เมนูยาวเกินจอก็ยังเลื่อนถึง */}
                <div className="mt-auto flex shrink-0 flex-col pt-2">
                  {bottom_sections.length > 0 ? <div role="separator" className="mx-3 mt-0.5 mb-1.5 h-px shrink-0 bg-white/12" /> : null}
                  {bottom_sections.map(renderSection)}
                </div>
              </nav>
              {/* ท้ายแถบ: เกี่ยวกับ + สถานะระบบ (ทุกคนที่เข้าสู่ระบบเห็น) */}
              <footer className={cn("flex shrink-0 items-center gap-1.5 border-t border-white/12 px-3", isMobile ? "h-14" : "h-[52px]")}>
                <div className="min-w-0 flex-1">
                  <NavMain items={[ABOUT_ITEM]} mobile={isMobile} />
                </div>
                <SidebarStatus />
              </footer>
            </div>
          )}
        </div>
        {isMobile ? null : <SidebarRail />}
      </Sidebar>
    {/* นอก Sidebar: แผงมือถือถอดออกจากหน้าเมื่อปิด หน้าต่างต้องไม่หายไปด้วย */}
    <MenuBoard open={board_open} onOpenChange={set_board_open} />
    </>
  );
}
