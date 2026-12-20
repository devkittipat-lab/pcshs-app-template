import { GitCommitHorizontal } from "@/components/ui/icons";
import { APP_VERSION, CENTRAL_NAME, COMMIT_SHA } from "@/lib/app-info";
import { SidebarConnectionStatus } from "./connection-status";

/** ท้ายแถบเมนู: สถานะการเชื่อมต่อ (Core และข้อมูลระบบงาน) แล้วตามด้วยเวอร์ชันและรหัส commit ของโค้ดที่รันอยู่ (ซ่อนตอนย่อ sidebar) บัญชีผู้ใช้และปุ่มออกจากระบบอยู่ที่แถบบน (top-navbar.tsx) */
export function SidebarVersion() {
  return (
    <div className="grid justify-items-center gap-1 py-1 group-data-[collapsible=icon]:hidden">
      <SidebarConnectionStatus fallback={`เชื่อมต่อ ${CENTRAL_NAME}`} />
      <p className="flex items-center justify-center gap-1.5 text-[0.6875rem] text-sidebar-foreground/60">
      <span>เวอร์ชัน {APP_VERSION}</span>
      {COMMIT_SHA ? (
        <>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 font-mono" title="รหัส commit ของโค้ดที่รันอยู่">
            <GitCommitHorizontal className="size-3" aria-hidden="true" />
            {COMMIT_SHA}
          </span>
        </>
      ) : null}
      </p>
    </div>
  );
}
