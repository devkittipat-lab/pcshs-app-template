"use client";

import Image from "next/image";
import Link from "next/link";
import { X } from "@/components/ui/icons";
import { APP_NAME } from "@/lib/app-info";
import { cn } from "@/lib/utils";

/** ตราโรงเรียน (วางบนพื้นน้ำเงินโดยตรง ไม่มีกรอบ เงาลงเล็กน้อย) */
export function Crest({ className }: { className?: string }) {
  return (
    <Image
      src="/logo/pcshs.png"
      alt=""
      width={253}
      height={384}
      priority
      className={cn("h-[42px] w-auto max-w-none drop-shadow-[0_3px_6px_rgba(3,10,35,0.45)]", className)}
    />
  );
}

/**
 * หัวแถบเมนูกางเต็ม (ตรงกับเว็บหลัก): ตรา + ชื่อแอป (NEXT_PUBLIC_APP_NAME) กดแล้วกลับหน้าแรก สูง 72px
 * มือถือมีปุ่ม X ปิดแผงด้านขวา (onClose) สถานะการเชื่อมต่ออยู่ท้ายแถบ (nav-user.tsx)
 */
export function SidebarBrand({ onClose }: { onClose?: () => void }) {
  return (
    <div className="flex h-[72px] shrink-0 items-center gap-3 pr-4 pl-[18px]">
      <Link href="/dashboard" aria-label={`${APP_NAME} กลับหน้าแรก`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-white/70">
        <Crest />
        <p className="line-clamp-2 min-w-0 flex-1 text-sm-plus leading-[1.3] font-semibold text-white">{APP_NAME}</p>
      </Link>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดแถบเมนู"
          className="-mr-1.5 grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl text-white outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/70"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

/** ตราในรางย่อ: กดกลับหน้าแรก */
export function RailBrand() {
  return (
    <Link href="/dashboard" aria-label={`${APP_NAME} กลับหน้าแรก`} title={APP_NAME} className="mb-2 grid shrink-0 place-items-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-white">
      <Crest />
    </Link>
  );
}
