"use client";

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { MAX_MENU_PINS } from "@pcshs/shared";
import { LayoutGrid, Search, Star, type AppIcon } from "@/components/ui/icons";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useAccess } from "./access-provider";
import { useMenuPins } from "./menu-pins";
import { RAIL_BUTTON, RAIL_HERE } from "./nav-main";
import { PinStar } from "./pin-star";
import { useSystem } from "./system-provider";
import { ABOUT_ITEM, HOME_ITEM, SECTIONS, visibleNav } from "./systems";

/**
 * "เมนูทั้งหมด" (ตรงกับปุ่มของเว็บหลัก): ปุ่มใต้หัวแถบเมนูกับในรางย่อ เปิดหน้าต่างรวมเมนูทุกเมนูที่บัญชีนี้มีสิทธิ์ จัดเป็นส่วนเหมือน sidebar
 * พิมพ์ค้นหาได้ (ชื่อเมนู ชื่อส่วน ชื่อระบบงาน) Enter เปิดเมนูแรกที่เจอ ⌘K / Ctrl K เปิดหรือปิดจากทุกหน้า
 * ข้อมูลมาจาก systems.ts ผ่าน visibleNav (กรองสิทธิ์แบบเดียวกับ sidebar) ไม่มีข้อมูลหรือ endpoint ใหม่
 * ดาวท้ายแถว = ปักหมุดเป็น "ทางลัดของฉัน" ในแถบข้าง (หน้าแรกและเกี่ยวกับไม่มีดาว) ใช้ไปไม่เกิน MAX_MENU_PINS เมนู
 * (ประวัติและเมนูที่ใช้บ่อยของเว็บหลักต้องมีที่เก็บข้อมูลของผู้ใช้เพิ่ม จึงไม่มีใน template นี้)
 */

type BoardItem = { href: string; title: string; icon: AppIcon; haystack: string };
type BoardGroup = { key: string; name: string; items: BoardItem[] };

/** คำใบ้คีย์ลัด: ⌘K บน Mac นอกนั้น Ctrl K (ตั้งหลังโหลดเพื่อไม่ให้ข้อความเซิร์ฟเวอร์กับเบราว์เซอร์ต่างกัน) */
export function useShortcutLabel(): string {
  const [label, set_label] = useState("Ctrl K");
  useEffect(() => {
    if (/Mac|iPhone|iPad/i.test(navigator.userAgent)) set_label("⌘K");
  }, []);
  return label;
}

/** สถานะเปิด/ปิดของหน้าต่าง กับคีย์ลัด ⌘K / Ctrl K (ไม่เปิดซ้อนเมื่อมีหน้าต่างอื่นเปิดอยู่) */
export function useMenuBoardState() {
  const [open, set_open] = useState(false);
  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "k") return;
      if (document.querySelector('[data-slot="dialog-content"][data-open], [data-slot="sheet-content"][data-open], .swal2-container')) return;
      event.preventDefault();
      set_open((current) => !current);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  return { open, set_open };
}

/** ปุ่ม "เมนูทั้งหมด" ในแถบกางเต็มและแผงมือถือ (เปิดอยู่ = แผ่นขาว) */
export function MenuBoardButton({ open, mobile, shortcut_label, onClick }: { open: boolean; mobile: boolean; shortcut_label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-haspopup="dialog"
      aria-label={mobile ? "เมนูทั้งหมด" : `เมนูทั้งหมด (${shortcut_label})`}
      data-active={open ? "" : undefined}
      className={cn(
        "mx-3 mb-2.5 flex shrink-0 cursor-pointer items-center gap-3 rounded-xl pr-2.5 pl-3 text-left text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-white/70",
        mobile ? "h-[46px]" : "h-11",
        open ? "bg-white text-rail" : "bg-rail-up text-white hover:bg-white/[0.2]",
      )}
    >
      <LayoutGrid className={cn("size-[19px] shrink-0", open && "text-primary")} aria-hidden="true" />
      <span className="flex-1">เมนูทั้งหมด</span>
      {mobile ? null : <kbd className={cn("rounded-md px-1.5 py-px font-sans text-2xs leading-4 font-medium", open ? "bg-muted text-muted-foreground" : "bg-white/[0.16] text-white")}>{shortcut_label}</kbd>}
    </button>
  );
}

/** ปุ่ม "เมนูทั้งหมด" ในรางย่อ */
export function RailBoardButton({ open, shortcut_label, onClick }: { open: boolean; shortcut_label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`เมนูทั้งหมด (${shortcut_label})`}
      aria-expanded={open}
      aria-haspopup="dialog"
      title={`เมนูทั้งหมด (${shortcut_label})`}
      data-active={open ? "" : undefined}
      className={cn(RAIL_BUTTON, "bg-rail-up hover:bg-white/[0.2]", open && RAIL_HERE)}
    >
      <LayoutGrid className="size-[22px] shrink-0" aria-hidden="true" />
    </button>
  );
}

/** รายการของหน้าต่าง จัดกลุ่มตามส่วนของเมนู (หน้าแรกกับเกี่ยวกับอยู่ในส่วน "ทั่วไป") */
function useBoardGroups(): BoardGroup[] {
  const { systems } = useSystem();
  const { can } = useAccess();
  return useMemo(() => {
    const entry = (href: string, title: string, icon: AppIcon, group: string, system?: string): BoardItem => ({
      href,
      title,
      icon,
      haystack: `${title} ${group} ${system ?? ""}`.toLocaleLowerCase(),
    });
    return SECTIONS.flatMap((section) => {
      const items: BoardItem[] = [];
      if (section.key === "user") items.push(entry(HOME_ITEM.href ?? "/dashboard", HOME_ITEM.title, HOME_ITEM.icon, section.name));
      for (const system of systems.filter((candidate) => candidate.section === section.key)) {
        for (const item of visibleNav(system.nav, can)) {
          if (item.items) items.push(...item.items.map((sub) => entry(sub.href, `${item.title} › ${sub.title}`, item.icon, section.name, system.name)));
          else if (item.href) items.push(entry(item.href, item.title, item.icon, section.name, system.name));
        }
      }
      if (section.key === "user") items.push(entry(ABOUT_ITEM.href ?? "/dashboard/about", ABOUT_ITEM.title, ABOUT_ITEM.icon, section.name));
      return items.length > 0 ? [{ key: section.key, name: section.name, items }] : [];
    });
  }, [systems, can]);
}

export function MenuBoard({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const groups = useBoardGroups();
  const { links, pinned } = useMenuPins();
  const [query, set_query] = useState("");

  // เปิดใหม่ทุกครั้งเริ่มจากช่องค้นหาว่าง
  useEffect(() => {
    if (open) set_query("");
  }, [open]);

  const wanted = query.trim().toLocaleLowerCase();
  const shown = groups
    .map((group) => ({ ...group, items: wanted ? group.items.filter((item) => item.haystack.includes(wanted)) : group.items }))
    .filter((group) => group.items.length > 0);

  function openFirst(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    const first = shown[0]?.items[0];
    if (!first) return;
    event.preventDefault();
    onOpenChange(false);
    router.push(first.href);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="3xl" className="gap-3">
        <DialogHeader className="pr-8">
          <DialogTitle className="flex items-center gap-2 text-base">
            <LayoutGrid className="size-5 text-primary" aria-hidden="true" />
            เมนูทั้งหมด
          </DialogTitle>
          <DialogDescription>เลือกเมนูที่ต้องการ หรือพิมพ์ชื่อเมนูหรือระบบงานเพื่อค้นหา</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={query}
            onChange={(event) => set_query(event.target.value)}
            onKeyDown={openFirst}
            placeholder="ค้นหาเมนู"
            aria-label="ค้นหาเมนู"
            autoComplete="off"
            enterKeyHint="go"
            className="h-10 rounded-xl pl-9"
          />
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Star className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            กดดาวท้ายเมนูเพื่อเพิ่มใน <b className="font-semibold text-foreground">ทางลัดของฉัน</b> ใช้ไป {pinned.length} จาก {MAX_MENU_PINS} เมนู
          </span>
        </p>
        {shown.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">ไม่พบเมนูที่ค้นหา ลองพิมพ์คำอื่น เช่น ชื่อระบบงาน</p>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] items-start gap-x-6 gap-y-4">
            {shown.map((group) => (
              <section key={group.key} aria-label={group.name} className="flex min-w-0 flex-col gap-0.5">
                <h3 className="border-b px-2.5 pb-2 text-sm font-semibold">{group.name}</h3>
                {group.items.map((item) => {
                  const here = item.href === pathname;
                  const pinnable = links.has(item.href);
                  return (
                    <div key={item.href} className={cn("flex min-w-0 items-center rounded-lg", here ? "bg-primary/10" : "hover:bg-muted", pinnable && "pr-0.5")}>
                      <Link
                        href={item.href}
                        title={item.title}
                        aria-current={here ? "page" : undefined}
                        onClick={() => onOpenChange(false)}
                        className={cn(
                          "flex min-h-10 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                          here && "font-semibold text-primary",
                        )}
                      >
                        <item.icon className={cn("size-[18px] shrink-0", here ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate">{item.title}</span>
                      </Link>
                      {pinnable ? <PinStar href={item.href} title={item.title} /> : null}
                    </div>
                  );
                })}
              </section>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
