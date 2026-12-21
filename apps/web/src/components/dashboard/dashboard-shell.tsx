"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { FADE_IN } from "@/components/spinner";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { APP_NAME } from "@/lib/app-info";
import { AccessProvider } from "./access-provider";
import { AppSidebar } from "./app-sidebar";
import { APP_PAGE_TITLES } from "./app-systems";
import { AuthGate } from "./auth-gate";
import { ConnectionStatusBar, ConnectionStatusProvider } from "./connection-status";
import { IdleLogout } from "./idle-logout";
import { MenuPinsProvider } from "./menu-pins";
import { SystemProvider, useSystem } from "./system-provider";
import { TopNavbar } from "./top-navbar";

/** โครงหน้าหลังเข้าสู่ระบบ (ตรงกับเว็บหลัก): ตรวจเซสชัน + สิทธิ์ + sidebar แถบเดียวสีน้ำเงินเข้ม (ดู app-sidebar.tsx) + พื้นที่เนื้อหาสีเทาอมฟ้าชิดแถบข้าง (แถบบน: ปุ่มย่อ sidebar, breadcrumb, ค้นหาเมนู, แจ้งเตือน, บัญชีผู้ใช้ ดู top-navbar.tsx) */
export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <AccessProvider>
        <IdleLogout />
        <TooltipProvider>
          <ConnectionStatusProvider>
            <ConnectionStatusBar />
            <SystemProvider>
              {/* โครงหน้าค่อยๆ ปรากฏหลังตรวจเซสชันและโหลดสิทธิ์เสร็จ จอใหญ่: ทั้งหน้าสูงเท่าจอพอดีและเลื่อนไม่ได้ (overflow-clip) การเลื่อนเกิดในแผ่นเนื้อหาเท่านั้น
                  กันเบราว์เซอร์เลื่อนทั้งหน้าขึ้นตอนโฟกัสช่องกรอกที่อยู่ล่างๆ */}
              <MenuPinsProvider>
                <SidebarProvider className={`${FADE_IN} lg:h-svh lg:overflow-clip`}>
                  <AppSidebar />
                  {/* จอใหญ่: SidebarInset สูงเท่าจอ ชิดแถบข้าง พื้นเทาอมฟ้า แถบบนอยู่บนสุด ใต้แถบเป็นเนื้อหาที่เลื่อนอยู่ในตัวเอง จอมือถือ: แถบบนติดขอบบน เลื่อนทั้งหน้า */}
                  <SidebarInset className="min-w-0 bg-page lg:h-svh">
                    <TopNavbar>
                      <DashboardBreadcrumb />
                    </TopNavbar>
                    <PageContent>{children}</PageContent>
                  </SidebarInset>
                </SidebarProvider>
              </MenuPinsProvider>
            </SystemProvider>
          </ConnectionStatusProvider>
        </TooltipProvider>
      </AccessProvider>
    </AuthGate>
  );
}

/**
 * พื้นที่เนื้อหาของหน้า: จอใหญ่เลื่อนอยู่ในพื้นที่นี้ (แถบบนค้าง) จอมือถือเลื่อนทั้งหน้าตามปกติ เปลี่ยนหน้าแล้วเลื่อนกลับขึ้นบนสุด
 * relative เพื่อให้องค์ประกอบ absolute ข้างใน (เช่น sr-only) อยู่ในพื้นที่นี้ ไม่ไปยืดความสูงของทั้งหน้า
 */
function PageContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const scroller_ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller_ref.current?.scrollTo({ top: 0 });
  }, [pathname]);
  return (
    <div ref={scroller_ref} className="relative flex flex-1 flex-col overflow-x-clip bg-page lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain">
      <div key={pathname} className="flex flex-1 flex-col gap-4 p-4 sm:p-6">
        {children}
      </div>
    </div>
  );
}

/** ชื่อหน้าใน breadcrumb ตาม path ของหน้าในเทมเพลต (หน้าที่ไม่ได้ใส่ไว้จะขึ้นเป็น "หน้าแรก") หน้าของกลุ่มงานเพิ่มที่ APP_PAGE_TITLES ใน app-systems.ts ไม่ต้องแก้ตรงนี้ */
const CORE_PAGE_TITLES: Record<string, string> = {
  "/dashboard": "หน้าแรก",
  "/dashboard/account": "บัญชีและสิทธิ์ของฉัน",
  "/dashboard/settings/sso": "ตั้งค่า Callback (SSO)",
  "/dashboard/settings/server": "สถานะเซิร์ฟเวอร์",
  "/dashboard/settings/managers": "กำหนดผู้ดูแล",
  "/dashboard/settings/menu-access": "สิทธิ์การเข้าถึงเมนู",
  "/dashboard/components": "Components",
  "/dashboard/about": "เกี่ยวกับ",
};

const PAGE_TITLES: Record<string, string> = { ...CORE_PAGE_TITLES, ...APP_PAGE_TITLES };

/** breadcrumb ของส่วนหัว: ระบบงานที่เลือกอยู่ › หน้าปัจจุบัน */
function DashboardBreadcrumb() {
  const { system } = useSystem();
  const pathname = usePathname();

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem className="hidden md:block">
          <BreadcrumbLink href="/dashboard">{system?.name ?? APP_NAME}</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator className="hidden md:block" />
        <BreadcrumbItem>
          <BreadcrumbPage>{PAGE_TITLES[pathname] ?? "หน้าแรก"}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
