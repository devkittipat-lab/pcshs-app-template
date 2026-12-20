"use client";

import { ChevronUpIcon, GitCommitHorizontal } from "@/components/ui/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { APP_VERSION, COMMIT_SHA } from "@/lib/app-info";
import { cn } from "@/lib/utils";
import { ConnectionStatusList, useConnectionSummary } from "./connection-status";

/** สีจุดของสถานะรวมบนพื้นน้ำเงินเข้ม */
const DOT: Record<ReturnType<typeof useConnectionSummary>["state"], string> = {
  ok: "bg-success-bright",
  down: "bg-red-400",
  checking: "bg-white/50 animate-pulse motion-reduce:animate-none",
  unknown: "bg-white/50",
};

/**
 * สถานะระบบแบบย่อท้าย sidebar (ตรงกับเว็บหลัก): จุดสี + "ระบบปกติ" / "ระบบขัดข้อง" / "กำลังตรวจระบบ"
 * กดแล้วกางการ์ดรายละเอียดขึ้นด้านบน: สถานะการเชื่อมต่อระบบกลางและข้อมูลระบบงาน (ผลตรวจชุดเดียวกับแถบบน) และเวอร์ชันกับรหัส commit ของโค้ดที่รันอยู่
 * collapsed = ในรางย่อ แสดงแค่จุดสี (ข้อความอยู่ใน aria-label)
 * บัญชีผู้ใช้และปุ่มออกจากระบบอยู่ที่แถบบน (top-navbar.tsx)
 */
export function SidebarStatus({ className, collapsed = false }: { className?: string; collapsed?: boolean }) {
  const summary = useConnectionSummary();
  return (
    <Popover>
      <PopoverTrigger
        aria-label={`สถานะระบบ: ${summary.label} กดเพื่อดูรายละเอียด`}
        title={collapsed ? summary.label : undefined}
        className={cn(
          "group/status flex shrink-0 cursor-pointer items-center rounded-lg text-xs whitespace-nowrap text-white/78 outline-none hover:bg-white/[0.08] hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 aria-expanded:bg-white/[0.08] aria-expanded:text-white",
          collapsed ? "size-12 justify-center rounded-xl" : "h-[1.875rem] gap-1.5 pr-2 pl-[9px]",
          summary.state === "down" && "font-medium text-red-200",
          className,
        )}
      >
        <span aria-hidden="true" className={cn("size-[7px] shrink-0 rounded-full", DOT[summary.state])} />
        {collapsed ? null : (
          <>
            {summary.label}
            <ChevronUpIcon className="size-[13px] opacity-70 transition-transform group-aria-expanded/status:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
          </>
        )}
      </PopoverTrigger>
      <PopoverContent side={collapsed ? "right" : "top"} align="end" sideOffset={10} className="w-[19rem] gap-3 rounded-2xl p-3.5 shadow-xl">
        <p className="text-sm font-semibold text-foreground">สถานะระบบ</p>
        <ConnectionStatusList />
        <p className="flex items-center justify-center gap-1.5 border-t border-foreground/[0.07] pt-2.5 text-2xs text-muted-foreground">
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
      </PopoverContent>
    </Popover>
  );
}
