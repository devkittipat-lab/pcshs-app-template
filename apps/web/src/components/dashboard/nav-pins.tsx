"use client";

import { MAX_MENU_PINS } from "@pcshs/shared";
import { Star } from "@/components/ui/icons";
import { useMenuPins } from "./menu-pins";
import { NavMain, RailDivider, RailMain, type NavItem } from "./nav-main";

/**
 * ส่วน "ทางลัดของฉัน" ของแถบข้าง (ตรงกับเว็บหลัก): เมนูที่ผู้ใช้ปักหมุดด้วยดาว เรียงตามลำดับที่ปัก อยู่ใต้ "หน้าแรก" บนสุดของแถบ
 * แสดงเฉพาะเมนูที่ผู้ใช้เห็นอยู่ตอนนี้ ยังไม่มีทางลัด = ไม่มีส่วนนี้ แต่มีการ์ดบอกวิธีเพิ่มท้ายรายการเมนู (PinsHint)
 * จัดการ = เปิดกล่อง "เมนูทั้งหมด" ซึ่งมีดาวทุกรายการ
 */

function usePinnedItems(): NavItem[] {
  const { pinned } = useMenuPins();
  return pinned.map((link) => ({ title: link.title, icon: link.icon, href: link.href }));
}

/** แถบกางเต็มและแผงมือถือ */
export function PinsSection({ mobile, onManage }: { mobile: boolean; onManage: () => void }) {
  const items = usePinnedItems();
  if (items.length === 0) return null;
  return (
    <section aria-label="ทางลัดของฉัน" className="flex shrink-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 pt-3.5 pb-1.5">
        <h3 className="truncate text-sm-minus font-semibold text-white">ทางลัดของฉัน</h3>
        <button
          type="button"
          onClick={onManage}
          aria-label="จัดการทางลัด (เปิดเมนูทั้งหมด กดดาวเพื่อเพิ่มหรือเอาออก)"
          className="-mr-1.5 cursor-pointer rounded-md px-1.5 py-0.5 text-xs text-white/62 outline-none hover:bg-white/[0.08] hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
        >
          จัดการ
        </button>
      </div>
      <NavMain items={items} mobile={mobile} soft />
    </section>
  );
}

/** รางย่อ: กลุ่มไอคอนใต้ "หน้าแรก" */
export function RailPins() {
  const items = usePinnedItems();
  if (items.length === 0) return null;
  return (
    <div role="group" aria-label="ทางลัดของฉัน" className="flex w-full shrink-0 flex-col items-center gap-1">
      <RailDivider />
      <RailMain items={items} soft />
    </div>
  );
}

/** การ์ด "ยังไม่มีทางลัด" ท้ายรายการเมนู (บอกวิธีเพิ่ม ไม่เพิ่มให้เอง) หายเมื่อมีทางลัดแล้ว หรือโหลดยังไม่เสร็จ */
export function PinsHint({ onManage }: { onManage: () => void }) {
  const { pinned, loading } = useMenuPins();
  if (loading || pinned.length > 0) return null;
  return (
    <section aria-labelledby="pins-hint-title" className="mt-2.5 grid shrink-0 grid-cols-1 gap-2.5 rounded-xl bg-rail-soft px-3 pt-3.5 pb-3">
      <h4 id="pins-hint-title" className="text-sm-half leading-[1.35] font-semibold text-white">
        ยังไม่มีทางลัด
      </h4>
      <p className="text-xs leading-[1.55] text-white/78">
        กด <Star className="inline-block size-[13px] align-[-2px]" aria-label="ดาว" /> ท้ายเมนูที่ใช้บ่อยในเมนูทั้งหมด หรือที่หัวหน้าของหน้านั้น (ปักได้ไม่เกิน {MAX_MENU_PINS} เมนู)
      </p>
      <button
        type="button"
        onClick={onManage}
        className="grid h-9 cursor-pointer place-items-center rounded-lg bg-white text-sm-half font-semibold text-rail outline-none hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-rail-soft"
      >
        เปิดเมนูทั้งหมด
      </button>
    </section>
  );
}
