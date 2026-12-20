"use client";

import { usePathname } from "next/navigation";
import { MAX_MENU_PINS } from "@pcshs/shared";
import { Star, StarFilled } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { useMenuPins, useMenuPinsOptional } from "./menu-pins";

/**
 * ปุ่มดาวปักหมุดเมนู (ตรงกับเว็บหลัก): ทึบสีเหลือง = เป็นทางลัดแล้ว · โปร่ง = ยังไม่เป็น กดสลับทันที
 * เป็นปุ่มจริง มี aria-pressed และชื่อภาษาไทย พื้นที่กดบนมือถือ 40px (จอใหญ่ 32px) ทางลัดครบ MAX_MENU_PINS แล้วกดเพิ่มไม่ได้ ชี้หรือกดแล้วบอกเหตุผล
 * ปุ่มนี้ไม่ใช่การป้องกัน การเก็บและตรวจจริงอยู่ที่ API
 */
export function PinStar({ href, title, className }: { href: string; title: string; className?: string }) {
  const { isPinned, full, loading, toggle } = useMenuPins();
  const pinned = isPinned(href);
  const blocked = !pinned && full;
  const reason = `ทางลัดครบ ${MAX_MENU_PINS} เมนูแล้ว เอาเมนูอื่นออกก่อน`;
  const Icon = pinned ? StarFilled : Star;
  return (
    <button
      type="button"
      aria-pressed={pinned}
      aria-disabled={blocked || loading || undefined}
      aria-label={pinned ? `เอา ${title} ออกจากทางลัด` : blocked ? reason : `ปักหมุดเมนู ${title}`}
      title={pinned ? "เอาออกจากทางลัด" : blocked ? reason : "ปักหมุดเป็นทางลัด"}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!loading) toggle(href);
      }}
      className={cn(
        "grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg outline-none transition-colors hover:bg-foreground/[0.06] focus-visible:ring-3 focus-visible:ring-ring/50 sm:size-8",
        pinned ? "text-caution-bright hover:text-caution" : "text-muted-foreground/70 hover:text-caution-bright",
        (blocked || loading) && "opacity-50",
        className,
      )}
    >
      <Icon className="size-[18px]" aria-hidden="true" />
    </button>
  );
}

/** ดาวของหน้าปัจจุบันที่หัวหน้า: ขึ้นเฉพาะหน้าที่เป็นเมนูที่ผู้ใช้เห็น (หน้าแรก หน้าเกี่ยวกับ และหน้าย่อยไม่มีดาว) */
export function PageStar({ className }: { className?: string }) {
  const pins = useMenuPinsOptional();
  const pathname = usePathname();
  const link = pins?.links.get(pathname);
  if (!link) return null;
  return <PinStar href={link.href} title={link.title} className={className} />;
}
