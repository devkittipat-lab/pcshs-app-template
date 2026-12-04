"use client";

import Image from "next/image";
import Link from "next/link";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { APP_NAME } from "@/lib/app-info";

/** หัวแถบเมนู: ตราโรงเรียน (มีเงา ไม่มีกรอบ) และชื่อแอป (NEXT_PUBLIC_APP_NAME) กดแล้วกลับหน้าแรก สถานะการเชื่อมต่ออยู่ท้ายแถบเมนูเหนือเลขเวอร์ชัน (nav-user.tsx) */
export function SidebarBrand() {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          tooltip={APP_NAME}
          render={<Link href="/dashboard" />}
          className="h-14 cursor-pointer overflow-visible! rounded-xl group-data-[collapsible=icon]:rounded-lg group-data-[collapsible=icon]:p-0!"
        >
          {/* ตราวางบนพื้นหลังโดยตรง (ไม่มีกรอบขาว) มีแค่เงาใต้ตราให้ลอยจากพื้นสีน้ำเงิน */}
          <span className="grid w-8 shrink-0 place-items-center">
            <Image
              src="/logo/pcshs.png"
              alt="ตราโรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย"
              width={253}
              height={384}
              priority
              className="h-11 w-auto max-w-none drop-shadow-[0_3px_6px_rgba(3,10,35,0.45)] transition-[height] group-data-[collapsible=icon]:h-8"
            />
          </span>
          <div className="grid min-w-0 flex-1 text-left group-data-[collapsible=icon]:hidden text-sm leading-tight">
            <span className="line-clamp-2 font-semibold text-white">{APP_NAME}</span>
          </div>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
