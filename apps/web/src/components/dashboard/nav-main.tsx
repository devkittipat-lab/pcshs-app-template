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
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import type { AppSection, SectionKey } from "./systems";

/** รายการเมนู: มี items = กลุ่มที่กางได้ (sidebar-07), มี href = ลิงก์, ไม่มีทั้งคู่ = ยังไม่มีหน้ารองรับ (กดไม่ได้ ติดป้ายเร็วๆ นี้) */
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
 * เอฟเฟกต์ตอน hover ปุ่มเมนูใน sidebar: ไอคอนแรกขยายและหมุนเล็กน้อย ข้อความเลื่อนไปทางขวานิดนึง
 * (เฉพาะไอคอนตัวแรก เพื่อไม่ให้ลูกศรกางเมนูที่หมุนตามสถานะเปิด/ปิดถูกหมุนซ้ำ) transition-transform ครอบคลุม scale/rotate/translate ใน Tailwind v4
 */
export const MENU_HOVER_ANIMATION =
  "cursor-pointer [&>svg:first-child]:transition-transform [&>svg:first-child]:duration-150 [&>svg:first-child]:ease-out hover:[&>svg:first-child]:scale-110 hover:[&>svg:first-child]:rotate-6 [&>span]:transition-transform [&>span]:duration-150 [&>span]:ease-out hover:[&>span]:translate-x-1";

/** เมนูที่เปิดอยู่: แผ่นขาวตัวอักษรสีหลักบน sidebar สีน้ำเงิน (ทับสี accent ที่ใช้ตอน hover) */
export const MENU_ACTIVE =
  "h-9! rounded-lg data-active:bg-sidebar-primary! data-active:text-sidebar-primary-foreground! data-active:shadow-sm";

/**
 * สีประจำส่วนของเมนู (บนพื้นน้ำเงินเข้ม): หัวส่วนและเมนูที่ไม่ได้เปิดอยู่ใช้สีของส่วน เมนูที่เปิดอยู่ยังเป็นแผ่นขาวเหมือนกันทุกส่วน
 * user = ขาวอมน้ำเงิน (สีปกติของ sidebar) · school = เขียว · group = ม่วง · dev = เหลือง (เฉพาะส่วน DEV ห้ามใช้เหลืองกับส่วนอื่น)
 * header = คลาสของหัวส่วน · menu = คลาสที่ครอบเมนูและหัวกลุ่มย่อยภายในส่วน (เขียนเป็นข้อความเต็มเพื่อให้ Tailwind เจอคลาส)
 */
const SECTION_TONES: Record<SectionKey, { header: string; menu: string }> = {
  user: { header: "text-white", menu: "" },
  school: {
    header: "text-emerald-300",
    menu: "[&_[data-slot=sidebar-group-label]]:text-emerald-300 [&_[data-slot=sidebar-menu-button]:not([data-active])]:text-emerald-100 [&_[data-slot=sidebar-menu-button]:not([data-active])>svg]:text-emerald-300",
  },
  group: {
    header: "text-violet-300",
    menu: "[&_[data-slot=sidebar-group-label]]:text-violet-300 [&_[data-slot=sidebar-menu-button]:not([data-active])]:text-violet-100 [&_[data-slot=sidebar-menu-button]:not([data-active])>svg]:text-violet-300",
  },
  dev: {
    header: "text-yellow-300",
    menu: "[&_[data-slot=sidebar-group-label]]:text-yellow-300 [&_[data-slot=sidebar-menu-button]:not([data-active])]:text-yellow-200 [&_[data-slot=sidebar-menu-button]:not([data-active])>svg]:text-yellow-300",
  },
};

/**
 * ส่วนของเมนูหนึ่งส่วน (ผู้ใช้งานทั่วไป / ผู้จัดการโรงเรียน / ผู้จัดการกลุ่ม / DEV): เส้นคั่นบางๆ + หัวส่วนที่เด่นกว่าหัวกลุ่ม + เมนูของส่วนนั้น (children เป็น NavMain)
 * โหมดย่อเหลือไอคอน: หัวส่วนซ่อน เหลือแค่เส้นคั่น
 * viaDev = ผู้ใช้เห็นส่วนนี้เพราะเป็น Dev (ไม่ได้ถูกตั้งเป็นผู้จัดการระดับนี้) ติดป้ายสีเทา "Dev" ท้ายหัวส่วน
 */
export function NavSection({ section, viaDev = false, children }: { section: AppSection; viaDev?: boolean; children: ReactNode }) {
  const tone = SECTION_TONES[section.key];
  return (
    <section aria-label={section.name} className={cn("mx-2 mt-2 border-t border-white/15 pt-2", tone.menu)}>
      <div className="px-4 pt-1 pb-0.5 group-data-[collapsible=icon]:hidden">
        <p className={cn("flex items-center gap-2 text-sm font-semibold", tone.header)}>
          <section.icon className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{section.name}</span>
          {viaDev ? (
            <span
              className="ml-auto shrink-0 rounded-md bg-slate-200 px-1.5 py-0.5 text-[0.6875rem] leading-none font-medium text-slate-700"
              title="คุณเห็นเมนูนี้เพราะเป็น Dev"
            >
              Dev
            </span>
          ) : null}
        </p>
      </div>
      {children}
    </section>
  );
}

/** กลุ่มเมนูหนึ่งกลุ่ม: label = หัวกลุ่ม (ชื่อระบบงาน) ไม่ระบุ = ไม่มีหัวกลุ่ม */
export function NavMain({ label, items }: { label?: string; items: ReadonlyArray<NavItem> }) {
  const pathname = usePathname();
  const { state, isMobile } = useSidebar();
  // จอใหญ่ที่ย่อแถบเหลือแต่ไอคอน: กลุ่มเมนูไม่กางในแถบ (ไม่มีที่) ให้เอาเมาส์ไปชี้ไอคอนเพื่อเปิดเมนูย่อยออกทางขวา
  const is_icon_only = state === "collapsed" && !isMobile;

  return (
    <SidebarGroup>
      {label ? <SidebarGroupLabel>{label}</SidebarGroupLabel> : null}
      <SidebarMenu className="gap-1">
        {items.map((item) => {
          if (item.items?.length && is_icon_only) {
            return (
              <SidebarMenuItem key={item.title}>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    openOnHover
                    delay={80}
                    closeDelay={150}
                    render={
                      <SidebarMenuButton
                        isActive={item.items.some((sub_item) => sub_item.href === pathname)}
                        className={`${MENU_HOVER_ANIMATION} ${MENU_ACTIVE}`}
                      />
                    }
                  >
                    <item.icon />
                    <span>{item.title}</span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-fit min-w-44" side="right" align="start" sideOffset={4}>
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
              </SidebarMenuItem>
            );
          }

          if (item.items?.length) {
            return (
              <Collapsible
                key={item.title}
                defaultOpen={item.defaultOpen || item.items.some((sub_item) => sub_item.href === pathname)}
                className="group/collapsible"
                render={<SidebarMenuItem />}
              >
                <CollapsibleTrigger render={<SidebarMenuButton tooltip={item.title} className={`${MENU_HOVER_ANIMATION} h-9! rounded-lg`} />}>
                  <item.icon />
                  <span>{item.title}</span>
                  <ChevronRight className="ml-auto transition-transform duration-200 group-data-open/collapsible:rotate-90" />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {item.items.map((sub_item) => (
                      <SidebarMenuSubItem key={sub_item.title}>
                        <SidebarMenuSubButton
                          render={<Link href={sub_item.href} />}
                          isActive={pathname === sub_item.href}
                          className="cursor-pointer data-active:bg-sidebar-primary! data-active:text-sidebar-primary-foreground! [&>span]:transition-transform [&>span]:duration-150 [&>span]:ease-out hover:[&>span]:translate-x-1"
                        >
                          <span>{sub_item.title}</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </Collapsible>
            );
          }

          if (item.href) {
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  render={<Link href={item.href} />}
                  isActive={pathname === item.href}
                  tooltip={item.title}
                  className={`${MENU_HOVER_ANIMATION} ${MENU_ACTIVE}`}
                >
                  <item.icon />
                  <span>{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          }

          return (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton disabled tooltip={`${item.title} (เร็วๆ นี้)`}>
                <item.icon />
                <span>{item.title}</span>
              </SidebarMenuButton>
              <SidebarMenuBadge>เร็วๆ นี้</SidebarMenuBadge>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}
