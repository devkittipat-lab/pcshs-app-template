"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellOff, ChevronDown, LogOut, Search, UserRound } from "@/components/ui/icons";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxItem } from "@/components/ui/combobox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { logout } from "@/lib/auth-client";
import { useAccess } from "./access-provider";
import { useSessionUser } from "./auth-gate";
import { formatRoles } from "./role-labels";
import { useSystem } from "./system-provider";
import { ABOUT_ITEM, HOME_ITEM, sectionOf, visibleNav } from "./systems";

/** ตัวอักษรในวงกลม: ตัวแรกของชื่อ (given_name) ไม่ใช้ชื่อเต็มเพราะขึ้นต้นด้วยคำนำหน้า (นาย/นาง/ด.ญ.) ระบบกลางไม่ได้ส่งรูปโปรไฟล์มา */
function initialOf(user: { given_name: string | null; name: string }): string {
  return (user.given_name ?? user.name).trim().slice(0, 1).toUpperCase() || "?";
}

/** ช่องค้นหาเมนู: พิมพ์ชื่อเมนูหรือชื่อระบบงานแล้วเลือกเพื่อไปหน้านั้น (เฉพาะเมนูที่บัญชีนี้มีสิทธิ์) */
function MenuSearch() {
  const router = useRouter();
  const { can } = useAccess();
  const { systems } = useSystem();
  const items: ComboboxItem[] = [
    { value: HOME_ITEM.href ?? "/dashboard", label: HOME_ITEM.title, group: "ทั่วไป" },
    { value: "/dashboard/account", label: "บัญชีและสิทธิ์ของฉัน", group: "ทั่วไป", keywords: "โปรไฟล์ สิทธิ์ บทบาท" },
    { value: ABOUT_ITEM.href ?? "/dashboard/about", label: ABOUT_ITEM.title, group: "ทั่วไป", keywords: "ติดต่อ ผู้ดูแล เวอร์ชัน" },
    // จัดกลุ่มตามส่วน (ระดับของผู้ใช้) เพื่อให้เห็นว่าเมนูไหนอยู่ระดับไหน ค้นด้วยชื่อระบบงานได้
    ...systems.flatMap((system) => {
      const group = sectionOf(system.section).name;
      return visibleNav(system.nav, can).flatMap((item) =>
        item.items
          ? item.items.map((sub) => ({ value: sub.href, label: `${item.title} › ${sub.title}`, group, keywords: system.name }))
          : item.href
            ? [{ value: item.href, label: item.title, group, keywords: system.name }]
            : [],
      );
    }),
  ];
  return (
    <Combobox
      items={items}
      value={null}
      onChange={(href) => {
        if (href) router.push(href);
      }}
      placeholder="ค้นหาเมนู…"
      search_placeholder="พิมพ์ชื่อเมนูหรือระบบงาน"
      empty_text="ไม่พบเมนูที่ค้นหา"
      leading={<Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
      className="hidden w-56 md:block lg:w-72 [&_button]:h-10! [&_button]:rounded-xl [&_button]:border-transparent [&_button]:bg-white [&_button]:shadow-sm"
    />
  );
}

/** กระดิ่งแจ้งเตือน: เทมเพลตยังไม่มีระบบแจ้งเตือน จึงแสดงสถานะว่างและไม่มีตัวเลข ระบบงานที่มีการแจ้งเตือนมาต่อที่นี่ */
function Notifications() {
  return (
    <Popover>
      <PopoverTrigger render={<Button type="button" variant="ghost" size="icon" data-nav="ctl" className="size-10 shrink-0 rounded-xl bg-white text-foreground shadow-sm hover:bg-white/90 hover:text-primary aria-expanded:bg-white aria-expanded:text-primary" aria-label="การแจ้งเตือน" />}>
        <Bell />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <p className="text-sm font-medium">การแจ้งเตือน</p>
        <div className="flex flex-col items-center gap-2 py-5 text-center">
          <span className="grid size-10 place-items-center rounded-xl bg-muted text-muted-foreground">
            <BellOff className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm text-muted-foreground">ยังไม่มีการแจ้งเตือน</p>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** ผู้ใช้ที่เข้าสู่ระบบอยู่: วงกลมตัวอักษรย่อ ชื่อ บทบาท กดแล้วเปิดเมนูบัญชีและออกจากระบบ */
function UserMenu() {
  const user = useSessionUser();
  const { roles } = useAccess();
  const router = useRouter();
  const initial = initialOf(user);

  async function handleLogout() {
    await logout();
    router.replace("/login?logged_out=1");
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            data-nav="ctl"
            className="group flex h-10 shrink-0 cursor-pointer items-center gap-2.5 rounded-xl bg-white py-1 pr-2.5 pl-1.5 text-left text-foreground shadow-sm transition-colors outline-none hover:bg-white/90 focus-visible:ring-3 focus-visible:ring-white/60 aria-expanded:bg-white max-sm:size-10 max-sm:justify-center max-sm:p-0"
            aria-label={`บัญชีของ ${user.name}`}
          />
        }
      >
        <Avatar className="size-7">
          <AvatarFallback className="bg-primary font-medium text-primary-foreground">{initial}</AvatarFallback>
        </Avatar>
        <span className="hidden max-w-44 gap-0.5 sm:grid">
          <span className="truncate text-[0.8125rem] leading-none font-semibold">{user.name}</span>
          <span className="truncate text-[0.6875rem] leading-none text-muted-foreground">{formatRoles(roles)}</span>
        </span>
        <ChevronDown className="hidden size-4 text-muted-foreground transition-transform group-aria-expanded:rotate-180 sm:block" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-fit min-w-60" align="end" sideOffset={6}>
        <DropdownMenuGroup>
          <DropdownMenuLabel className="p-0 font-normal">
            <div className="flex items-center gap-2.5 px-1.5 py-1.5 text-left text-sm">
              <Avatar>
                <AvatarFallback className="bg-primary font-medium text-primary-foreground">{initial}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 leading-tight">
                <span className="truncate font-medium text-foreground">{user.name}</span>
                <span className="truncate text-xs">{user.email ?? user.school_name ?? ""}</span>
              </div>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem className="cursor-pointer py-1.5" onClick={() => router.push("/dashboard/account")}>
            <UserRound />
            บัญชีและสิทธิ์ของฉัน
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem variant="destructive" className="cursor-pointer py-1.5" onClick={() => void handleLogout()}>
            <LogOut />
            ออกจากระบบ
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * แถบบนของหน้าหลังเข้าสู่ระบบ
 * จอใหญ่: ซ้ายเป็นปุ่มย่อเมนูกับ breadcrumb (ตัวอักษรขาวบนพื้นน้ำเงิน) ขวาเป็นแท็บขาวห้อยลงมาจากขอบบนของจอ
 * (มุมล่างโค้ง มีเงา) ใส่ช่องค้นหาเมนู กระดิ่ง และบัญชีผู้ใช้ ไม่ต่อกับ sidebar
 * จอมือถือ: แถบน้ำเงินเต็มความกว้างติดขอบบน
 */
export function TopNavbar({ children }: { children: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 bg-(image:--sidebar-graphic) bg-size-[100%_100svh] bg-top bg-no-repeat px-3 text-white md:static md:items-start md:bg-none md:px-0">
      <div className="flex min-w-0 flex-1 items-center gap-2 md:h-14 md:px-2">
        <SidebarTrigger className="cursor-pointer text-white hover:bg-white/15 hover:text-white" />
        <Separator orientation="vertical" className="mr-1 bg-white/25 data-vertical:h-4 data-vertical:self-auto" />
        <div className="min-w-0 **:data-[slot=breadcrumb-list]:text-white/80 [&_a]:hover:text-white **:data-[slot=breadcrumb-page]:font-medium **:data-[slot=breadcrumb-page]:text-white">{children}</div>
      </div>
      {/* แท็บห้อย: ของข้างในเป็นพื้นเทาอ่อนไม่มีเงาเมื่ออยู่บนแท็บขาว (จอใหญ่) */}
      <div className="flex items-center gap-2 md:h-14 md:rounded-b-2xl md:bg-white md:px-3 md:text-foreground md:shadow-[0_10px_24px_-12px_rgba(3,10,35,0.55)] md:**:data-[nav=ctl]:bg-muted md:**:data-[nav=ctl]:shadow-none md:[&_[data-slot=combobox]_button]:bg-muted md:[&_[data-slot=combobox]_button]:shadow-none">
        <MenuSearch />
        <Notifications />
        <UserMenu />
      </div>
    </header>
  );
}
