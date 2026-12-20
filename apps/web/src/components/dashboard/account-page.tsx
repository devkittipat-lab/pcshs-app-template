"use client";

import Link from "next/link";
import { ACCESS_ACTIONS, LOCAL_RESOURCES, type Resource } from "@pcshs/shared";
import { ChevronDown, Clock, ExternalLink, Info, LifeBuoy, Lock, Mail, School, ShieldCheck, Timer, Wrench, type AppIcon } from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { CENTRAL_NAME, CORE_PORTAL_URL } from "@/lib/app-info";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAccess } from "./access-provider";
import { useSessionUser } from "./auth-gate";
import type { NavAccess } from "./nav-main";
import { roleDescription, roleLabel } from "./role-labels";
import { SECTIONS, SYSTEMS, sectionOf } from "./systems";

const ACTION_LABELS: Record<string, string> = { read: "ดู", create: "เพิ่ม", update: "แก้ไข", delete: "ลบ" };
/** สีป้ายของแต่ละการกระทำ (ที่ไม่รู้จัก เช่น approve ใช้แบบ outline) */
const ACTION_VARIANTS: Record<string, "info" | "success" | "warning" | "destructive"> = {
  read: "info",
  create: "success",
  update: "warning",
  delete: "destructive",
};

/** ไม่มีการใช้งานกี่นาทีจึงออกจากระบบเอง (ค่าเดียวกับ idle-logout.tsx) */
const IDLE_MINUTES = Number(process.env.NEXT_PUBLIC_IDLE_TIMEOUT_MINUTES ?? 30);

/** เรียงการกระทำที่รู้จักตามลำดับ ดู/เพิ่ม/แก้ไข/ลบ ที่ไม่รู้จัก (เช่น approve) ต่อท้ายตามตัวอักษร */
function sortActions(actions: readonly string[]): string[] {
  const order = (action: string) => {
    const index = (ACCESS_ACTIONS as readonly string[]).indexOf(action);
    return index === -1 ? ACCESS_ACTIONS.length : index;
  };
  return [...actions].sort((a, b) => order(a) - order(b) || a.localeCompare(b));
}

function InfoRow({ icon: Icon, label, value, hint }: { icon: AppIcon; label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="font-medium break-words">{value}</dd>
        {hint ? <dd className="mt-0.5 text-xs text-muted-foreground">{hint}</dd> : null}
      </div>
    </div>
  );
}

/**
 * บัญชีและสิทธิ์ของฉัน: ตอบสองคำถามของผู้ใช้ "ฉันเป็นใครในระบบนี้" และ "ฉันทำอะไรได้บ้าง" ด้วยภาษาทั่วไป
 * สิ่งที่ใช้ได้ขึ้นก่อน เมนูที่ยังไม่มีสิทธิ์อยู่ท้ายพร้อมบอกว่าต้องติดต่อใคร รหัสสิทธิ์และรายละเอียดเทคนิคอยู่ในส่วนพับสำหรับผู้ดูแล
 * ข้อมูลทั้งหมดมาจากเซสชันและสิทธิ์ที่โหลดไว้แล้ว ไม่เรียก API เพิ่ม การตรวจสิทธิ์จริงอยู่ที่ API เสมอ
 */
export function AccountPage() {
  const user = useSessionUser();
  const { roles, access, can, viaDev } = useAccess();
  const initial = (user.given_name ?? user.name).trim().slice(0, 1).toUpperCase() || "?";
  const allows = (need?: NavAccess) => !need || can(need.resource, need.action);

  const systems = SYSTEMS.map((system) => {
    const visible = !system.resource || can(system.resource, "read");
    const menus = system.nav.flatMap((item) =>
      item.items
        ? item.items.map((sub) => ({ title: sub.title, href: sub.href as string | undefined, icon: item.icon, need: sub.access ?? item.access }))
        : [{ title: item.title, href: item.href, icon: item.icon, need: item.access }],
    );
    return {
      key: system.key,
      name: system.name,
      note: system.note,
      level: sectionOf(system.section).name,
      menus: menus.map((menu) => ({ ...menu, open: visible && allows(menu.need) })),
    };
  });
  // เมนูที่เปิดได้ เรียงเป็นตารางเดียว บรรทัดรองบอกระดับ (ส่วน) ของเมนู
  const links = systems.flatMap((system) =>
    system.menus.flatMap((menu) => (menu.open && menu.href ? [{ title: menu.title, href: menu.href, icon: menu.icon, system: system.level }] : [])),
  );
  const notes = systems.flatMap((system) => (system.note && system.menus.some((menu) => menu.open) ? [{ name: system.name, note: system.note }] : []));
  // เมนูระดับผู้จัดการและ Dev (สิทธิ์ที่แอปนี้ตั้งเอง ดู LOCAL_RESOURCES) ไม่แสดงให้ผู้ที่ไม่มีสิทธิ์เห็นเลย รวมถึงในรายการ "ยังไม่มีสิทธิ์"
  const is_local = (resource?: Resource) => resource !== undefined && (LOCAL_RESOURCES as readonly string[]).includes(resource);
  const locked = systems.flatMap((system) =>
    system.menus.filter((menu) => !menu.open && !is_local(menu.need?.resource)).map((menu) => ({ ...menu, system: system.name })),
  );
  // ระดับของบัญชีนี้ในระบบนี้: ผู้ใช้งานทั่วไปทุกคน + ระดับผู้จัดการ/Dev ที่ Dev กำหนดให้ (คนละอย่างกับบทบาทจากระบบกลาง)
  // ระดับที่เห็นเพราะเป็น Dev (viaDev) ไม่นับเป็นระดับของบัญชี
  const levels = SECTIONS.filter((section) => !section.resource || (can(section.resource, "read") && !viaDev(section.resource)));
  const resources = Object.keys(access).sort();

  return (
    <div className="flex w-full flex-col gap-4">
      {/* หัวโปรไฟล์: แถบสีหลัก วงกลมตัวอักษรย่อคร่อมขอบแถบ ชื่อ โรงเรียน และบทบาท */}
      <Card className="gap-0 overflow-hidden py-0">
        <div className="relative h-20 overflow-hidden bg-primary">
          <div aria-hidden className="absolute -top-16 -right-10 size-56 rounded-full bg-white/10" />
          <div aria-hidden className="absolute -right-28 -bottom-32 size-72 rounded-full bg-white/8" />
          <div aria-hidden className="absolute -bottom-16 left-1/4 size-40 rounded-full bg-white/5" />
        </div>
        <div className="flex flex-col gap-4 px-5 pb-5 sm:px-6">
          <div className="flex min-w-0 flex-1 items-end gap-4">
            <span className="relative z-10 -mt-10 grid size-20 shrink-0 place-items-center rounded-full bg-primary text-3xl font-semibold text-primary-foreground shadow-lg ring-4 ring-card">
              {initial}
            </span>
            <div className="min-w-0 flex-1 pt-3">
              <h1 className="font-display text-xl leading-tight font-semibold tracking-tight break-words sm:truncate sm:text-2xl">{user.name}</h1>
              <p className="mt-0.5 flex items-start gap-1.5 text-sm text-muted-foreground sm:items-center">
                <School className="mt-0.5 size-4 shrink-0 sm:mt-0" aria-hidden="true" />
                <span className="sm:truncate">{user.school_name ?? "ไม่สังกัดโรงเรียน"}</span>
              </p>
            </div>
          </div>
          {/* สองกลุ่มป้ายที่ต่างความหมาย: ระดับในระบบนี้ (กำหนดในแอปนี้ ป้ายขอบ) กับบทบาทจากระบบกลาง (ป้ายสีหลัก) */}
          <div className="flex flex-wrap gap-x-8 gap-y-3 border-t pt-4">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
              <span className="text-xs text-muted-foreground">ระดับในระบบนี้</span>
              <div className="flex flex-wrap gap-1.5">
                {levels.map((section) => (
                  <Badge key={section.key} variant="outline" className="h-7 px-3 text-[0.8125rem]">
                    <section.icon />
                    {section.level}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
              <span className="text-xs text-muted-foreground">บทบาทจาก {CENTRAL_NAME}</span>
              <div className="flex flex-wrap gap-1.5">
                {roles.length === 0 ? (
                  <Badge variant="outline">ไม่มีบทบาท</Badge>
                ) : (
                  roles.map((role) => (
                    <Badge key={role} className="h-7 px-3 text-[0.8125rem]">
                      <ShieldCheck />
                      {roleLabel(role)}
                    </Badge>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
        {/* คอลัมน์หลัก: สิ่งที่ใช้ได้ */}
        <div className="grid gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">สิ่งที่คุณใช้ได้</CardTitle>
              <CardDescription>กดเพื่อเปิดเมนูนั้นได้เลย</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {links.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-8 text-center">
                  <span className="grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground">
                    <Lock className="size-6" aria-hidden="true" />
                  </span>
                  <p className="font-medium">บัญชีนี้ยังไม่มีสิทธิ์ใช้เมนูใด</p>
                  <p className="text-sm text-muted-foreground">ติดต่อผู้ดูแลระบบของโรงเรียนเพื่อขอสิทธิ์</p>
                </div>
              ) : (
                // flex-wrap: แถวสุดท้ายที่เหลือช่องว่างให้ไทล์ขยายเต็มแถว (เมนูหลายส่วนทำให้จำนวนไทล์ไม่ลงตัวกับจำนวนคอลัมน์)
                <ul className="flex flex-wrap gap-3">
                  {links.map((link) => (
                    <li key={link.href} className="flex min-w-0 flex-[1_1_16rem]">
                    <Link
                      href={link.href}
                      className="group flex w-full items-center gap-3.5 rounded-xl border p-4 transition-all outline-none hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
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
              {notes.map((item) => (
                <p key={item.name} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                  <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  {item.name}: {item.note}
                </p>
              ))}
            </CardContent>
          </Card>

          {locked.length > 0 ? (
            <Card className="bg-muted/40">
              <CardHeader>
                <CardTitle>เมนูที่ยังไม่มีสิทธิ์</CardTitle>
                <CardDescription className="flex items-start gap-1.5">
                  <LifeBuoy className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  ถ้าต้องใช้เมนูเหล่านี้ ติดต่อผู้ดูแลระบบของโรงเรียนเพื่อขอสิทธิ์ แล้วออกจากระบบและเข้าใหม่
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-2">
                  {locked.map((menu) => (
                    <li key={`${menu.system}-${menu.title}`} className="flex items-center gap-3 rounded-xl border border-dashed bg-card/60 p-3 text-muted-foreground">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted">
                        <Lock className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{menu.title}</span>
                        <span className="block truncate text-xs">{menu.system}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}

          {/* รายละเอียดเทคนิค: พับไว้ ผู้ดูแลกดเปิดเมื่อต้องตรวจว่าระบบกลางส่งสิทธิ์อะไรมา */}
          <Collapsible className="rounded-xl border bg-card">
            <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-3 rounded-xl p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                <Wrench className="size-[18px]" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">รายละเอียดสำหรับผู้ดูแล</span>
                <span className="block text-xs text-muted-foreground">รหัสสิทธิ์ที่ {CENTRAL_NAME} ส่งมาให้บัญชีนี้</span>
              </span>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-panel-open:rotate-180" aria-hidden="true" />
            </CollapsibleTrigger>
            <CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0">
              <div className="grid gap-2 border-t p-4">
                {resources.length === 0 ? (
                  <p className="text-sm text-muted-foreground">ระบบกลางไม่ได้ส่งสิทธิ์ของระบบใดมาให้บัญชีนี้</p>
                ) : (
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {resources.map((resource) => {
                      const system_names = SYSTEMS.filter((item) => item.resource === resource).map((item) => item.name);
                      return (
                        <li key={resource} className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/60 px-3 py-2">
                          <span className="min-w-0 flex-1">
                            <code className="block truncate font-mono text-xs font-medium">{resource}</code>
                            <span className="block truncate text-xs text-muted-foreground">{system_names.length > 0 ? system_names.join(", ") : "แอปนี้ยังไม่มีระบบงานที่ใช้"}</span>
                          </span>
                          <span className="flex flex-wrap gap-1">
                            {sortActions(access[resource] ?? []).map((action) => (
                              <Badge key={action} variant={ACTION_VARIANTS[action] ?? "outline"}>
                                {ACTION_LABELS[action] ?? action}
                              </Badge>
                            ))}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <p className="text-xs text-muted-foreground">บทบาทจากระบบกลาง: {roles.length > 0 ? roles.join(", ") : "ไม่มี"}</p>
              </div>
            </CollapsibleContent>
          </Collapsible>
          <p className="flex items-start gap-2 px-1 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            สิทธิ์เป็นค่า ณ ตอนเข้าสู่ระบบ ถ้าผู้ดูแลเปลี่ยนสิทธิ์ให้แล้ว ต้องออกจากระบบแล้วเข้าใหม่จึงมีผล
          </p>
        </div>

        {/* คอลัมน์ข้าง: ตัวตนและการเข้าสู่ระบบ */}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">บทบาทจาก {CENTRAL_NAME}</CardTitle>
              <CardDescription>มาจากทะเบียนนักเรียนและบุคลากรของระบบกลาง ใช้ได้ทุกระบบของกลุ่มโรงเรียน</CardDescription>
            </CardHeader>
            <CardContent>
              {roles.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">ยังไม่มีบทบาท ติดต่อผู้ดูแลระบบของโรงเรียน</p>
              ) : (
                <ul className="grid gap-2">
                  {roles.map((role) => (
                    <li key={role} className="flex items-start gap-3 rounded-xl bg-primary/5 p-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
                        <ShieldCheck className="size-[18px]" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 text-sm">
                        <p className="font-medium">{roleLabel(role)}</p>
                        <p className="text-xs text-muted-foreground">{roleDescription(role)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">ระดับในระบบนี้</CardTitle>
              <CardDescription>กำหนดโดย Dev ของแอปนี้ ไม่เกี่ยวกับบทบาทจาก {CENTRAL_NAME}</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-2">
                {levels.map((section) => (
                  <li key={section.key} className="flex items-start gap-3 rounded-xl bg-primary/5 p-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
                      <section.icon className="size-[18px]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 text-sm">
                      <p className="font-medium">{section.level}</p>
                      <p className="text-xs text-muted-foreground">{section.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="md:col-span-2 xl:col-span-1">
            <CardHeader>
              <CardTitle className="text-lg">บัญชีและการเข้าสู่ระบบ</CardTitle>
              <CardDescription>ข้อมูลมาจาก {CENTRAL_NAME} แก้ไขได้ที่นั่น</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <dl className="divide-y text-sm">
                <InfoRow icon={Mail} label="อีเมล" value={user.email ?? "-"} />
                <InfoRow icon={Clock} label="เข้าสู่ระบบล่าสุด" value={formatDateTime(user.last_login_at)} />
                {IDLE_MINUTES > 0 ? <InfoRow icon={Timer} label="ออกจากระบบอัตโนมัติ" value={`เมื่อไม่ใช้งาน ${IDLE_MINUTES} นาที`} hint="กันคนอื่นใช้บัญชีต่อเมื่อคุณลืมออกจากระบบ" /> : null}
              </dl>
              {CORE_PORTAL_URL ? (
                <a href={CORE_PORTAL_URL} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
                  เปิด {CENTRAL_NAME}
                  <ExternalLink className="opacity-70" aria-hidden="true" />
                </a>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

    </div>
  );
}
