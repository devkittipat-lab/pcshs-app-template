"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, type AppIcon } from "@/components/ui/icons";
import type { AccessAction, Resource } from "@pcshs/shared";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { AppSection } from "./systems";

/** รายการเมนู: มี items = กลุ่มที่กางได้ , มี href = ลิงก์, ไม่มีทั้งคู่ = ยังไม่มีหน้ารองรับ (กดไม่ได้ ติดป้ายเร็วๆ นี้) */
export type NavItem = {
  title: string;
  icon: AppIcon;
  href?: string;
  /** สิทธิ์ที่ต้องมีจึงจะเห็นรายการนี้ (ไม่ระบุ = ทุกคนที่เห็นระบบนี้เห็น) กรองด้วย `visibleNav` ใน systems.ts */
  access?: NavAccess;
  /** กลุ่มที่กางได้: กางไว้ตั้งแต่เริ่มหรือไม่ (ถ้าเมนูย่อยตรงกับหน้าปัจจุบันจะกางเองอยู่แล้ว) */
  defaultOpen?: boolean;
  items?: ReadonlyArray<{ title: string; href: string; access?: NavAccess }>;
};

/** สิทธิ์ที่ต้องมี: ทำการกระทำนี้กับทรัพยากรนี้ได้ (ดู RESOURCES / ACCESS_ACTIONS ใน @pcshs/shared) */
export type NavAccess = { resource: Resource; action: AccessAction };

/**
 * รายการในแถบเมนู (หน้าตาตรงกับเว็บหลัก: พื้นน้ำเงินเข้ม --rail ตัวหนังสือขาว หน้าที่เปิดอยู่เป็นแผ่นขาวตัวหนังสือสีเดียวกับราง ไอคอน Bold Duotone สีหลัก)
 * NavMain = แถบกางเต็ม (264px และแผงเลื่อนบนมือถือ) · RailMain = รางย่อ 64px แสดงเฉพาะไอคอน ชี้เห็นชื่อ (Tooltip) กลุ่มที่มีเมนูย่อยชี้แล้วเปิดรายการออกทางขวา
 * เน้นเฉพาะหน้าปัจจุบัน (pathname ตรงกับ href) ข้อมูลเมนูมาจาก systems.ts และกรองตามสิทธิ์ก่อนส่งมาที่นี่แล้ว
 */

/** หัวส่วนของเมนู (แบบเดียวกับหัวข้อ "ทางลัดของฉัน" ของเว็บหลัก: ขาว ตัวหนา 13px ทุกส่วนสีเดียวกัน ไม่มีสีประจำส่วน) viaDev = ผู้ใช้เห็นส่วนนี้เพราะเป็น Dev ติดป้ายสีเทา "Dev" ท้ายหัวส่วน */
export function NavSection({ section, viaDev = false, children }: { section: AppSection; viaDev?: boolean; children: ReactNode }) {
  return (
    <section aria-label={section.name} className="flex shrink-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 pt-3.5 pb-1.5">
        <h3 className="truncate text-sm-minus font-semibold text-white">{section.name}</h3>
        {viaDev ? (
          <span className="shrink-0 rounded-md bg-slate-200 px-1.5 py-0.5 text-3xs leading-none font-medium text-slate-700" title="คุณเห็นเมนูนี้เพราะเป็น Dev">
            Dev
          </span>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** ขนาดและสีของแถวเมนู: here = หน้าที่เปิดอยู่ (แผ่นขาว) · sub = เมนูย่อยใต้กลุ่ม ตัวเล็กและจางกว่าหนึ่งขั้น · mobile = แถวสูง 44 */
function rowClasses({ here, sub, mobile, soft }: { here: boolean; sub?: boolean; mobile: boolean; soft?: boolean }) {
  return cn(
    "flex w-full min-w-0 shrink-0 items-center gap-3 rounded-lg py-1.5 pr-2 pl-3 text-left leading-[1.4] outline-none focus-visible:ring-2 focus-visible:ring-white/70",
    sub ? "text-sm-minus" : "text-sm",
    mobile ? "min-h-11" : sub ? "min-h-[34px]" : "min-h-9",
    here && soft ? "bg-white/[0.14] font-semibold text-white" : here ? "bg-white font-semibold text-rail focus-visible:ring-primary/60" : sub ? "text-white/78 hover:bg-white/[0.08] hover:text-white" : "text-white hover:bg-white/[0.08]",
  );
}

function rowIconClasses({ here, sub, soft }: { here: boolean; sub?: boolean; soft?: boolean }) {
  return cn("shrink-0", sub ? "size-[17px]" : "size-[18px]", here && soft ? "text-white" : here ? "text-primary" : sub ? "text-white/60" : "text-white/78");
}

function NavRow({ href, title, icon: Icon, here, mobile, sub, soft }: { href: string; title: string; icon?: AppIcon; here: boolean; mobile: boolean; sub?: boolean; soft?: boolean }) {
  return (
    <Link
      href={href}
      aria-current={here ? "page" : undefined}
      // ชื่อยาวถูกตัดด้วย … ชี้แล้วเห็นชื่อเต็ม
      title={title}
      className={rowClasses({ here, sub, mobile, soft })}
    >
      {Icon ? <Icon className={rowIconClasses({ here, sub, soft })} aria-hidden="true" /> : null}
      <span className="min-w-0 flex-1 truncate">{title}</span>
    </Link>
  );
}

/** กลุ่มเมนูหนึ่งกลุ่มในแถบกางเต็ม: label = หัวกลุ่ม (ชื่อระบบงาน) ไม่ระบุ = ไม่มีหัวกลุ่ม */
/** soft = หน้าที่เปิดอยู่เน้นเบาๆ (ใช้กับ "ทางลัดของฉัน" ที่เมนูเดียวกันอยู่ในส่วนของมันด้วย จะได้ไม่มีแผ่นขาวสองแผ่นพร้อมกัน) */
export function NavMain({ label, items, mobile = false, soft = false }: { label?: string; items: ReadonlyArray<NavItem>; mobile?: boolean; soft?: boolean }) {
  const pathname = usePathname();
  return (
    <div className="flex shrink-0 flex-col">
      {label ? <p className="truncate px-3 pt-2 pb-0.5 text-2xs font-medium text-white/50">{label}</p> : null}
      {items.map((item) => {
        if (item.items?.length) {
          const open_by_page = item.items.some((sub_item) => sub_item.href === pathname);
          return (
            <Collapsible key={item.title} defaultOpen={item.defaultOpen || open_by_page} className="group/collapsible grid shrink-0 grid-cols-1">
              <CollapsibleTrigger className={cn(rowClasses({ here: false, mobile }), "cursor-pointer font-semibold")}>
                <item.icon className={rowIconClasses({ here: false })} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{item.title}</span>
                <ChevronRight className="size-[15px] shrink-0 opacity-55 transition-transform duration-200 group-data-open/collapsible:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="mb-1 ml-[21px] flex flex-col border-l border-white/[0.14] pl-2">
                  {item.items.map((sub_item) => (
                    <NavRow key={sub_item.title} href={sub_item.href} title={sub_item.title} here={pathname === sub_item.href} mobile={mobile} sub />
                  ))}
                </div>
              </CollapsibleContent>
            </Collapsible>
          );
        }

        if (item.href) return <NavRow key={item.title} href={item.href} title={item.title} icon={item.icon} here={pathname === item.href} mobile={mobile} soft={soft} />;

        // ยังไม่มีหน้ารองรับ: กดไม่ได้ ติดป้ายเร็วๆ นี้
        return (
          <div key={item.title} aria-disabled="true" className={cn(rowClasses({ here: false, mobile }), "cursor-default text-white/50")}>
            <item.icon className="size-[18px] shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{item.title}</span>
            <span className="shrink-0 rounded-md bg-white/12 px-1.5 py-0.5 text-3xs leading-none font-medium text-white/78">เร็วๆ นี้</span>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- รางแบบย่อ ---------- */

/** ปุ่มของรางย่อ (กว้าง 48 กลางราง สูงขั้นต่ำ 46 ไอคอน 22): เหมือนปุ่มของรางในเว็บหลัก */
export const RAIL_BUTTON =
  "relative flex min-h-[46px] w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl text-white outline-none hover:bg-white/10 focus-visible:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/60 data-popup-open:bg-white/10";
export const RAIL_HERE = "bg-white font-semibold text-rail hover:bg-white focus-visible:bg-white data-popup-open:bg-white [&>svg]:text-primary";

/** หน้าที่เปิดอยู่แบบเน้นเบา (ทางลัดในราง) */
export const RAIL_HERE_SOFT = "bg-white/[0.14] font-semibold hover:bg-white/[0.14]";

/** เส้นกั้นกลุ่มในรางย่อ */
export function RailDivider() {
  return <span aria-hidden="true" className="my-[5px] h-px w-[34px] shrink-0 bg-white/16" />;
}

function RailIcon({ icon: Icon, label }: { icon: AppIcon; label: string }) {
  return (
    <>
      <Icon className="size-[22px] shrink-0" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </>
  );
}

/** กลุ่มเมนูหนึ่งกลุ่มในรางย่อ: ลิงก์ = ปุ่มไอคอนมี Tooltip · มีเมนูย่อย = ชี้หรือกดเพื่อเปิดรายการออกทางขวา */
export function RailMain({ items, soft = false }: { items: ReadonlyArray<NavItem>; soft?: boolean }) {
  const pathname = usePathname();
  return (
    <>
      {items.map((item) => {
        if (item.items?.length) {
          const here = item.items.some((sub_item) => sub_item.href === pathname);
          return (
            <DropdownMenu key={item.title}>
              <DropdownMenuTrigger openOnHover delay={80} closeDelay={150} aria-label={item.title} data-active={here ? "" : undefined} className={cn(RAIL_BUTTON, here && RAIL_HERE)}>
                <RailIcon icon={item.icon} label={item.title} />
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-fit min-w-44" side="right" align="start" sideOffset={8}>
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{item.title}</DropdownMenuLabel>
                  {item.items.map((sub_item) => (
                    <DropdownMenuItem key={sub_item.title} render={<Link href={sub_item.href} />} className="cursor-pointer">
                      {sub_item.title}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        }

        const here = item.href !== undefined && pathname === item.href;
        return (
          <Tooltip key={item.title}>
            {item.href ? (
              <TooltipTrigger render={<Link href={item.href} aria-current={here ? "page" : undefined} className={cn(RAIL_BUTTON, here && (soft ? RAIL_HERE_SOFT : RAIL_HERE))} />}>
                <RailIcon icon={item.icon} label={item.title} />
              </TooltipTrigger>
            ) : (
              <TooltipTrigger render={<span aria-disabled="true" className={cn(RAIL_BUTTON, "cursor-default text-white/40 hover:bg-transparent")} />}>
                <RailIcon icon={item.icon} label={`${item.title} (เร็วๆ นี้)`} />
              </TooltipTrigger>
            )}
            <TooltipContent side="right" sideOffset={8}>
              {item.href ? item.title : `${item.title} (เร็วๆ นี้)`}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </>
  );
}
