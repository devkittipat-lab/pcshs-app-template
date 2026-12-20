"use client";

import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Inbox, Info, School, ShieldCheck } from "@/components/ui/icons";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_NAME } from "@/lib/app-info";
import { useAccess } from "./access-provider";
import { useSessionUser } from "./auth-gate";
import { ConnectionStatusList } from "./connection-status";
import { ManagerSetupBanner } from "./manager-setup-banner";
import { roleLabel } from "./role-labels";
import { useSystem } from "./system-provider";
import { ABOUT_ITEM, sectionOf, visibleNav } from "./systems";

const TODAY_FORMAT = new Intl.DateTimeFormat("th-TH", { dateStyle: "full", timeZone: "Asia/Bangkok" });
const HOUR_FORMAT = new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Bangkok" });

/** คำทักทายตามช่วงเวลาของประเทศไทย */
function greeting(now: Date): string {
  const hour = Number(HOUR_FORMAT.format(now));
  if (hour < 5) return "สวัสดียามดึก";
  if (hour < 12) return "สวัสดีตอนเช้า";
  if (hour < 17) return "สวัสดีตอนบ่าย";
  return "สวัสดีตอนเย็น";
}

/** หน้าแรกหลังเข้าสู่ระบบ: ทักทาย, ทางไปยังระบบงานที่ผู้ใช้มีสิทธิ์ (แยกตามระบบ), บัญชีของฉัน และสถานะการเชื่อมต่อ */
export function DashboardHome() {
  const user = useSessionUser();
  const { roles, can } = useAccess();
  const { systems } = useSystem();
  const now = new Date();
  // เมนูงานที่บัญชีนี้เปิดได้ (ส่วนผู้ใช้ทั่วไป/ผู้จัดการโรงเรียน/ผู้จัดการกลุ่ม) เรียงต่อกันเป็นตารางเดียว ชื่อส่วนเป็นบรรทัดรองของแต่ละไทล์
  // เมนูของส่วน DEV ไม่ขึ้นที่นี่ เครื่องมือ Dev อยู่ใน sidebar เท่านั้น
  const links = systems.filter((system) => system.section !== "dev").flatMap((system) =>
    visibleNav(system.nav, can).flatMap((item) => (item.href ? [{ title: item.title, href: item.href, icon: item.icon, system: sectionOf(system.section).name }] : [])),
  );
  const display_name = user.given_name?.trim() || user.name;

  return (
    <div className="flex w-full flex-col gap-4 sm:gap-6">
      {/* แถบทักทาย: รูปแบบเดียวกับหน้าแรกของเว็บหลัก (ไล่สีหลักไปน้ำเงินเข้ม วงกลมจางเป็นลวดลาย ภาพนิ่ง ไม่มีแอนิเมชัน) */}
      <section className="relative overflow-hidden rounded-2xl bg-primary bg-(image:--hero-graphic) p-5 text-primary-foreground shadow-sm sm:p-8">
        <div aria-hidden className="absolute -top-24 -right-16 size-72 rounded-full bg-white/10" />
        <div aria-hidden className="absolute -right-32 -bottom-32 size-96 rounded-full bg-white/8" />
        <div aria-hidden className="absolute -bottom-20 left-1/3 size-48 rounded-full bg-white/5" />
        <div className="relative flex items-center gap-6">
          <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:gap-3">
            <span className="flex w-fit items-center gap-1.5 rounded-full bg-white/18 px-2.5 py-0.5 text-xs font-medium">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              {TODAY_FORMAT.format(now)}
            </span>
            <div>
              <p className="text-sm text-white/80">{greeting(now)}</p>
              <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-4xl">{display_name}</h1>
              <p className="mt-0.5 text-sm text-white/85 sm:mt-1">ยินดีต้อนรับสู่ {APP_NAME}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="flex min-w-0 items-center gap-1.5 rounded-full bg-black/15 px-3 py-1 text-xs font-medium">
                <School className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{user.school_name ?? "ไม่สังกัดโรงเรียน"}</span>
              </span>
              {roles.map((role) => (
                <span key={role} className="flex items-center gap-1.5 rounded-full bg-black/15 px-3 py-1 text-xs font-medium">
                  <ShieldCheck className="size-3.5" aria-hidden="true" />
                  {roleLabel(role)}
                </span>
              ))}
            </div>
          </div>
          <Image
            src="/logo/pcshs.png"
            alt=""
            width={253}
            height={384}
            loading="eager"
            className="mr-2 hidden h-36 w-auto shrink-0 drop-shadow-[0_8px_16px_rgba(3,10,35,0.45)] md:block"
          />
        </div>
      </section>

      {/* ตั้งผู้จัดการระบบคนแรก: ขึ้นเฉพาะเมื่อยังไม่มีผู้จัดการและบัญชีนี้ตั้งได้ */}
      <ManagerSetupBanner />

      {/* สองการ์ดสูงเท่ากัน: เมนู (กว้าง) กับสถานะการเชื่อมต่อ (แคบ) จอแคบกว่า xl เรียงลงมา */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">ระบบงานของคุณ</CardTitle>
            <CardDescription>เลือกเมนูเพื่อเริ่มใช้งาน</CardDescription>
          </CardHeader>
          <CardContent>
            {links.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-center">
                <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <Inbox className="size-6" aria-hidden="true" />
                </span>
                <p className="font-medium">ยังไม่มีเมนูงานให้ใช้</p>
                <p className="max-w-md text-sm text-muted-foreground">
                  {can("system_admin", "read")
                    ? "บัญชีนี้ยังไม่ได้รับสิทธิ์ใช้ระบบงานใด เมนูสำหรับ DEV อยู่ที่แถบเมนูด้านซ้าย ถ้าต้องใช้ระบบงาน ให้ติดต่อผู้ดูแลระบบของโรงเรียนเพื่อขอสิทธิ์"
                    : "บัญชีนี้ยังไม่ได้รับสิทธิ์ใช้ระบบงานใด ติดต่อผู้ดูแลระบบของโรงเรียนเพื่อขอสิทธิ์"}
                </p>
              </div>
            ) : (
              // auto-fit: ไทล์ยืดเต็มแถวเสมอ เมนูน้อยก็ไม่เหลือที่ว่างด้านขวา
              <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-3">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="group flex h-full items-center gap-3.5 rounded-xl border p-4 transition-all outline-none hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                        <link.icon className="size-6" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{link.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">{link.system}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">
              สถานะการเชื่อมต่อ <span className="ml-1 font-normal text-muted-foreground">ตรวจซ้ำทุก 1 นาที</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <ConnectionStatusList />
            <Link href={ABOUT_ITEM.href ?? "/dashboard/about"} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary">
              <Info className="size-3.5 shrink-0" aria-hidden="true" />
              เกี่ยวกับระบบนี้และช่องทางติดต่อผู้ดูแล
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* หมายเหตุเรื่องสิทธิ์: การ์ดขาวบนพื้นเทา เหมือนท้ายหน้าแรกของเว็บหลัก */}
      <Card>
        <CardContent className="flex items-start gap-2 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            บทบาทและสิทธิ์มาจากระบบกลาง ณ ตอนเข้าสู่ระบบ ถ้าผู้ดูแลเปลี่ยนสิทธิ์ ให้ออกจากระบบแล้วเข้าใหม่{" "}
            <Link href="/dashboard/account" className="font-medium text-foreground underline underline-offset-3 hover:text-primary">
              ดูบัญชีและสิทธิ์
            </Link>
          </span>
        </CardContent>
      </Card>
    </div>
  );
}
