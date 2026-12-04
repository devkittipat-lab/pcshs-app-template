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
import { Sparkle } from "@/components/dashboard/sparkle";
import { FADE_IN } from "@/components/spinner";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { APP_NAME } from "@/lib/app-info";
import { AccessProvider } from "./access-provider";
import { AppSidebar } from "./app-sidebar";
import { AuthGate } from "./auth-gate";
import { ConnectionStatusBar, ConnectionStatusProvider } from "./connection-status";
import { IdleLogout } from "./idle-logout";
import { SystemProvider, useSystem } from "./system-provider";
import { TopNavbar } from "./top-navbar";

/** โครงหน้าหลังเข้าสู่ระบบ (แบบ A): ตรวจเซสชัน + สิทธิ์ + sidebar สีน้ำเงิน + แผ่นเนื้อหาสีขาวมุมโค้ง (แถบบนแยกแผ่น: ปุ่มย่อ sidebar, breadcrumb, ค้นหาเมนู, แจ้งเตือน, บัญชีผู้ใช้ ดู top-navbar.tsx) */
export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <AccessProvider>
        <IdleLogout />
        <TooltipProvider>
          <ConnectionStatusProvider>
            <ConnectionStatusBar />
            <SystemProvider>
              {/* โครงหน้าค่อยๆ ปรากฏหลังตรวจเซสชันและโหลดสิทธิ์เสร็จ */}
              <SidebarProvider className={FADE_IN}>
                {/* พื้นหลังของ sidebar และขอบรอบแผ่นเนื้อหา (จอใหญ่): ไล่สีแบบแผงแบรนด์หน้า login + ลายจุด (ภาพนิ่ง ไม่มีแอนิเมชัน เพราะอยู่บนจอตลอดเวลา) ตรึงกับจอ ไม่เลื่อนตามเนื้อหา */}
                <div aria-hidden className="pointer-events-none fixed inset-0 z-0 hidden bg-(image:--sidebar-graphic) md:block">
                  <Sparkle className="block" still />
                </div>
                <AppSidebar />
                {/* จอใหญ่: SidebarInset สูงเท่าจอ (หักขอบ m-2 บนล่าง) แถบบนชิดขอบบนของจอ (ฝั่งขวาเป็นแท็บขาวห้อยลงมา) ใต้แถบเป็นแผ่นเนื้อหาสีขาวที่เลื่อนอยู่ในตัวเอง จอมือถือ: แถบบนติดขอบบน เลื่อนทั้งหน้า */}
                <SidebarInset className="min-w-0 md:h-[calc(100svh-0.5rem)] md:gap-2 md:bg-transparent md:peer-data-[variant=inset]:mt-0 md:peer-data-[variant=inset]:shadow-none">
                  <TopNavbar>
                    <DashboardBreadcrumb />
                  </TopNavbar>
                  <PageContent>{children}</PageContent>
                </SidebarInset>
              </SidebarProvider>
            </SystemProvider>
          </ConnectionStatusProvider>
        </TooltipProvider>
      </AccessProvider>
    </AuthGate>
  );
}

/**
 * แผ่นเนื้อหาของหน้า: จอใหญ่เลื่อนอยู่ในแผ่นนี้ (แถบบนค้าง) จอมือถือเลื่อนทั้งหน้าตามปกติ
 * เนื้อหาค่อยๆ ปรากฏทุกครั้งที่เปลี่ยนหน้า (key ตาม path ทำให้ animation เล่นใหม่) และเลื่อนกลับขึ้นบนสุดเมื่อเปลี่ยนหน้า
 */
function PageContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const scroller_ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller_ref.current?.scrollTo({ top: 0 });
  }, [pathname]);
  return (
    <div ref={scroller_ref} className="flex flex-1 flex-col overflow-x-clip bg-background md:min-h-0 md:overflow-y-auto md:overscroll-contain md:rounded-2xl md:shadow-md">
      <div key={pathname} className={`flex flex-1 flex-col gap-4 p-4 sm:p-6 ${FADE_IN}`}>
        {children}
      </div>
    </div>
  );
}

/** ชื่อหน้าใน breadcrumb ตาม path (หน้าใหม่ที่ไม่ได้ใส่ไว้จะขึ้นเป็น "หน้าแรก" เพิ่มรายการที่นี่เมื่อสร้างหน้าใหม่) */
const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "หน้าแรก",
  "/dashboard/examples": "รายการของฉัน",
  "/dashboard/school/examples": "รายการของโรงเรียน",
  "/dashboard/group/examples": "รายการทุกโรงเรียน",
  "/dashboard/account": "บัญชีและสิทธิ์ของฉัน",
  "/dashboard/settings/sso": "ตั้งค่า Callback (SSO)",
  "/dashboard/settings/server": "สถานะเซิร์ฟเวอร์",
  "/dashboard/settings/managers": "กำหนดผู้ดูแล",
  "/dashboard/settings/menu-access": "สิทธิ์การเข้าถึงเมนู",
  "/dashboard/components": "Components",
  "/dashboard/about": "เกี่ยวกับ",
};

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
