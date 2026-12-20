"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, CircleAlert, Info, ListChecks, Lock, Search, ShieldCheck, UserCog, UserRound, Users, X, type AppIcon } from "@/components/ui/icons";
import {
  ACCESS_ACTION_LABELS,
  APP_MANAGER_LEVELS,
  APP_MANAGER_LEVEL_LABELS,
  GRANTABLE_ACTIONS,
  KNOWN_ROLES,
  MENU_GRANT_MENUS,
  type AccessAction,
  type GrantableResource,
  type ManagerCandidate,
  type MenuGrant,
  type MenuGrantTarget,
  type ProblemDetails,
} from "@pcshs/shared";
import { useAccess } from "@/components/dashboard/access-provider";
import { roleDescription, roleLabel } from "@/components/dashboard/role-labels";
import { ABOUT_ITEM, SECTIONS, SYSTEMS, type AppSection } from "@/components/dashboard/systems";
import { PageHeader } from "@/components/page-header";
import { FadeIn, FADE_IN, Loading } from "@/components/spinner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { alert } from "@/lib/alert";
import type { ApiResult } from "@/lib/api-client";
import { currentPath, loginPagePath } from "@/lib/login-links";
import { listMenuGrants, searchMenuGrantCandidates, setMenuGrant } from "@/lib/menu-grants-client";
import { cn } from "@/lib/utils";
import { CandidateList } from "./manager-add-dialog";

/**
 * สิทธิ์การเข้าถึงเมนู (ส่วน DEV): เลือก "ผู้รับสิทธิ์" ก่อน แล้วกำหนดสิทธิ์ของแต่ละเมนูให้ผู้รับนั้น (เจ้าของโปรเจกต์กำหนดหน้าตา 2026-12-04)
 *   บน    การ์ด "สิทธิ์เพิ่มเติมรายบุคคล": ค้นหาคนที่เคยเข้าสู่ระบบ (รอ 0.3 วินาที) หรือกดชื่อคนที่มีสิทธิ์รายบุคคลอยู่แล้ว
 *   ซ้าย  การ์ด "กลุ่มผู้ใช้งาน": บทบาทจากระบบกลาง (KNOWN_ROLES + บทบาทอื่นที่มีแถวอยู่) และผู้จัดการ (ระดับในแอป) บอกจำนวนเมนูที่ได้
 *   ขวา   การ์ดเมนูของผู้รับที่เลือก เรียงตามส่วนและลำดับเดียวกับ sidebar (SECTIONS / SYSTEMS ใน systems.ts ดู MENU_ROWS)
 *         เมนูที่ตั้งสิทธิ์จากหน้านี้ได้ (GRANTABLE_ACTIONS) มีปุ่ม ดู / เพิ่ม / แก้ไข / ลบ (ACTION_TONES) กดเพื่อเปิดหรือปิด
 * กดแล้วบันทึกทันที (PUT /menu-grants ส่ง actions ทั้งชุดของเมนูนั้น ว่าง = ถอนสิทธิ์) ไม่มีปุ่มบันทึกรวม ไม่สำเร็จคืนค่าเดิมและแจ้งเตือน
 * จอแคบ: สามการ์ดเรียงลงมา เลือกผู้รับแล้วเลื่อนไปที่การ์ดเมนูให้
 */

const SEARCH_DEBOUNCE_MS = 300;

/** สีของปุ่มการกระทำเมื่อเปิดอยู่ (เจ้าของโปรเจกต์กำหนด): ดู ฟ้า · เพิ่ม เขียว · แก้ไข น้ำตาล · ลบ แดง */
const ACTION_TONES: Record<AccessAction, string> = {
  read: "bg-[#dbe5f1] text-[#2f5f8f] hover:bg-[#cddbec]",
  create: "bg-[#d5eedc] text-[#2f7d4f] hover:bg-[#c5e6ce]",
  update: "bg-[#eeddd5] text-[#9c5a2c] hover:bg-[#e6cfc4]",
  delete: "bg-[#f7dfe3] text-[#c23a3a] hover:bg-[#f2ced4]",
};

/** สีหัวข้อของแต่ละส่วน ตรงกับสีของส่วนนั้นใน sidebar (ทั่วไป น้ำเงิน · โรงเรียน เขียว · กลุ่ม ม่วง · DEV เหลือง) */
const SECTION_TONES: Record<AppSection["key"], { header: string; border: string }> = {
  user: { header: "bg-primary/8 text-primary", border: "border-primary/25" },
  school: { header: "bg-emerald-50 text-emerald-700", border: "border-emerald-200" },
  group: { header: "bg-violet-50 text-violet-700", border: "border-violet-200" },
  dev: { header: "bg-amber-50 text-amber-800", border: "border-amber-200" },
};

const LEVEL_DETAILS: Record<(typeof APP_MANAGER_LEVELS)[number], string> = {
  school: "คนที่ถูกตั้งเป็นผู้จัดการโรงเรียน",
  group: "คนที่ถูกตั้งเป็นผู้จัดการกลุ่ม",
};

/** เมนูหนึ่งแถวในการ์ดขวา */
type MenuRow = {
  key: string;
  title: string;
  icon: AppIcon;
  detail: string;
  /** resource ที่ตั้งสิทธิ์จากหน้านี้ได้ ไม่ระบุ = เมนูของระดับผู้จัดการหรือ Dev (ตั้งที่หน้ากำหนดผู้ดูแล) */
  resource?: GrantableResource;
};

function isGrantable(resource: string | undefined): resource is GrantableResource {
  return resource !== undefined && Object.hasOwn(GRANTABLE_ACTIONS, resource);
}

const menuDetail = (resource: GrantableResource) => MENU_GRANT_MENUS.find((menu) => menu.resource === resource)?.detail ?? "";

/**
 * เมนูทั้งหมดเรียงตาม sidebar: ส่วน (ทั่วไป / โรงเรียน / กลุ่ม จภ. / DEV) แล้วตามลำดับเมนูในส่วนนั้น
 * "เกี่ยวกับ" อยู่ท้ายส่วนทั่วไปเหมือนใน sidebar (สิทธิ์ที่ตั้งได้คือแก้เนื้อหา = app_settings)
 * เมนูสองรายการที่ใช้ resource เดียวกันจะเปิด/ปิดสิทธิ์ชุดเดียวกัน
 */
const MENU_ROWS: ReadonlyArray<{ section: AppSection; rows: MenuRow[] }> = SECTIONS.map((section) => {
  const rows: MenuRow[] = [];
  for (const system of SYSTEMS) {
    if (system.section !== section.key) continue;
    const items = system.nav.flatMap((nav) => (nav.items ? nav.items.map((sub) => ({ ...sub, icon: nav.icon })) : [{ title: nav.title, href: nav.href ?? nav.title, access: nav.access, icon: nav.icon }]));
    for (const item of items) {
      const resource = item.access?.resource ?? system.resource;
      const grantable = isGrantable(resource) ? resource : undefined;
      rows.push({
        key: item.href,
        title: item.title,
        icon: item.icon,
        detail: grantable ? menuDetail(grantable) : section.key === "dev" ? "เฉพาะ Dev ตั้งที่หน้ากำหนดผู้ดูแล" : `เฉพาะ${section.level} ตั้งที่หน้ากำหนดผู้ดูแล`,
        resource: grantable,
      });
    }
  }
  if (section.key === "user") {
    rows.push({ key: ABOUT_ITEM.href ?? "about", title: ABOUT_ITEM.title, icon: ABOUT_ITEM.icon ?? Info, detail: menuDetail("app_settings"), resource: "app_settings" });
  }
  return { section, rows };
}).filter((group) => group.rows.length > 0);

/** ผู้รับที่กำลังกำหนดสิทธิ์ */
type Selected = { target: MenuGrantTarget; name: string; detail: string; kind_name: string };

function targetKey(target: MenuGrantTarget): string {
  return target.kind === "user" ? `user:${target.user_id}` : `${target.kind}:${target.code}`;
}

function grantKey(grant: MenuGrant): string {
  return grant.kind === "user" ? `user:${grant.user_id ?? ""}` : `${grant.kind}:${grant.code ?? ""}`;
}

function problemMessage(problem: ProblemDetails | null): string {
  if (!problem) return "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่";
  if (problem.code === "forbidden") return "บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้";
  if (problem.code === "user_not_found") return "ไม่พบบัญชีนี้ในระบบ อาจถูกลบไปแล้ว";
  return problem.detail ?? problem.title;
}

export function MenuAccessPage() {
  const router = useRouter();
  const { refresh } = useAccess();
  const [grants, set_grants] = useState<MenuGrant[] | null>(null);
  const [error, set_error] = useState<string | null>(null);
  const [selected, set_selected] = useState<Selected>(() => roleSelection(KNOWN_ROLES[0]));
  const [menu_query, set_menu_query] = useState("");
  // เมนูที่กำลังบันทึกของผู้รับที่เลือก: `${targetKey}|${resource}` → actions ชุดใหม่ (แสดงก่อนผลกลับมา)
  const [pending, set_pending] = useState<Record<string, AccessAction[]>>({});
  const menus_ref = useRef<HTMLDivElement>(null);

  // ค้นหาบุคคล
  const [query, set_query] = useState("");
  const [candidates, set_candidates] = useState<ManagerCandidate[] | null>(null);
  const [search_error, set_search_error] = useState<string | null>(null);
  // เลขคำขอค้นหาล่าสุด: ผลของคำขอเก่าที่กลับมาช้ากว่าไม่นำมาแสดงทับ
  const seq_ref = useRef(0);

  /** ผลที่ไม่สำเร็จเพราะเซสชันหมด: พาไปหน้า login แล้วกลับมาหน้านี้ คืน true เมื่อจัดการแล้ว */
  const handleUnauthenticated = useCallback(
    (result: ApiResult<unknown>) => {
      if (result.ok || !result.unauthenticated) return false;
      router.replace(loginPagePath(currentPath()));
      return true;
    },
    [router],
  );

  const load = useCallback(async () => {
    const result = await listMenuGrants();
    if (handleUnauthenticated(result)) return;
    if (result.ok) {
      set_grants(result.data.items);
      set_error(null);
    } else {
      set_error(problemMessage(result.problem));
    }
  }, [handleUnauthenticated]);

  useEffect(() => {
    void load();
  }, [load]);

  const searching = query.trim() !== "";
  useEffect(() => {
    if (!searching) return;
    const seq = ++seq_ref.current;
    const timer = window.setTimeout(async () => {
      const result = await searchMenuGrantCandidates({ q: query.trim() });
      if (seq !== seq_ref.current) return;
      if (handleUnauthenticated(result)) return;
      if (result.ok) {
        set_candidates(result.data.items);
        set_search_error(null);
      } else {
        set_candidates(null);
        set_search_error(problemMessage(result.problem));
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query, searching, handleUnauthenticated]);

  /** บทบาทนอก KNOWN_ROLES ที่มีแถวอยู่ (ระบบกลางเพิ่มบทบาทใหม่ได้) */
  const role_codes = useMemo(() => {
    const codes = (grants ?? []).filter((item) => item.kind === "role" && item.code).map((item) => item.code as string);
    return [...new Set([...KNOWN_ROLES, ...codes])];
  }, [grants]);

  /** บุคคลที่มีสิทธิ์รายบุคคลอยู่แล้ว (ไม่ซ้ำ เรียงตามชื่อ) */
  const granted_people = useMemo(() => {
    const people = new Map<string, ManagerCandidate>();
    for (const item of grants ?? []) {
      if (item.kind !== "user" || !item.user_id) continue;
      people.set(item.user_id, { user_id: item.user_id, name: item.user_name ?? item.user_email ?? "บุคคล", email: item.user_email, school_name: item.user_school_name });
    }
    return [...people.values()].sort((a, b) => a.name.localeCompare(b.name, "th"));
  }, [grants]);

  /** สิทธิ์ที่บันทึกไว้: targetKey → resource → grant */
  const by_target = useMemo(() => {
    const map = new Map<string, Map<string, MenuGrant>>();
    for (const item of grants ?? []) {
      const key = grantKey(item);
      const inner = map.get(key) ?? new Map<string, MenuGrant>();
      inner.set(item.resource, item);
      map.set(key, inner);
    }
    return map;
  }, [grants]);

  const menuCount = (key: string) => by_target.get(key)?.size ?? 0;
  const total_menus = MENU_GRANT_MENUS.length;
  const selected_key = targetKey(selected.target);

  function select(next: Selected) {
    set_selected(next);
    set_menu_query("");
    // จอแคบการ์ดเมนูอยู่ล่างสุด เลื่อนไปให้เห็นว่าเลือกแล้ว
    if (window.matchMedia("(max-width: 1023px)").matches) window.setTimeout(() => menus_ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  async function toggle(resource: GrantableResource, action: AccessAction, on: boolean) {
    const target = selected.target;
    const key = targetKey(target);
    const pending_key = `${key}|${resource}`;
    const menu_actions: readonly AccessAction[] = GRANTABLE_ACTIONS[resource];
    const current = pending[pending_key] ?? by_target.get(key)?.get(resource)?.actions ?? [];
    const next = menu_actions.filter((item) => (item === action ? on : current.includes(item)));
    set_pending((previous) => ({ ...previous, [pending_key]: next }));
    const result = await setMenuGrant({ resource, target, actions: next });
    set_pending((previous) => {
      const { [pending_key]: _done, ...rest } = previous;
      return rest;
    });
    if (handleUnauthenticated(result)) return;
    if (!result.ok) return void alert.error("บันทึกสิทธิ์ไม่สำเร็จ", problemMessage(result.problem));
    const saved = result.data;
    set_grants((previous) => {
      const others = (previous ?? []).filter((item) => !(item.resource === resource && grantKey(item) === key));
      return saved ? [...others, saved] : others;
    });
    // สิทธิ์ของ Dev เองอาจเปลี่ยน ให้เมนูและปุ่มในหน้าอื่นตามทันที
    void refresh();
  }

  const menu_q = menu_query.trim().toLowerCase();
  const visible_groups = MENU_ROWS.map((group) => ({
    section: group.section,
    rows: group.rows.filter((row) => menu_q === "" || row.title.toLowerCase().includes(menu_q) || row.detail.toLowerCase().includes(menu_q)),
  })).filter((group) => group.rows.length > 0);

  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader icon={ListChecks} title="สิทธิ์การเข้าถึงเมนู" description="เลือกกลุ่มผู้ใช้งานหรือบุคคล แล้วกดเลือกว่าแต่ละเมนูให้ ดู เพิ่ม แก้ไข หรือลบ ได้" />

      {error ? (
        <div className={`flex flex-col items-center gap-2 py-12 text-center ${FADE_IN}`}>
          <span className="grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
            <CircleAlert className="size-6" aria-hidden="true" />
          </span>
          <p className="text-sm text-destructive">{error}</p>
          <Button type="button" variant="outline" size="sm" className="cursor-pointer" onClick={() => void load()}>
            ลองใหม่
          </Button>
        </div>
      ) : !grants ? (
        <Loading detail="กำลังดึงสิทธิ์ที่ตั้งไว้" />
      ) : (
        <FadeIn className="flex flex-col gap-4">
          {/* บน: สิทธิ์เพิ่มเติมรายบุคคล */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center gap-x-3 gap-y-1">
              <UserCog className="size-5 shrink-0 text-primary" aria-hidden="true" />
              <CardTitle className="text-base">สิทธิ์เพิ่มเติมรายบุคคล</CardTitle>
              <span className="text-sm text-muted-foreground">ค้นหาคน แล้วกดเลือกสิทธิ์ของเมนูที่ให้เพิ่มเฉพาะคนนั้น</span>
            </CardHeader>
            <CardContent className="grid gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input value={query} onChange={(event) => set_query(event.target.value)} maxLength={100} placeholder="พิมพ์ค้นหาชื่อหรืออีเมล..." aria-label="ค้นหาบุคคลจากชื่อหรืออีเมล" className="h-10 pr-9 pl-9" />
                {searching ? (
                  <Button type="button" variant="ghost" size="icon-sm" className="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer" aria-label="ล้างคำค้น" onClick={() => set_query("")}>
                    <X />
                  </Button>
                ) : null}
              </div>

              {searching ? (
                search_error ? (
                  <p className="py-2 text-center text-sm text-destructive">{search_error}</p>
                ) : candidates === null ? (
                  <div className="grid gap-2" role="status" aria-label="กำลังค้นหา">
                    {[0, 1].map((index) => (
                      <Skeleton key={index} className="h-[4.25rem] rounded-xl" />
                    ))}
                  </div>
                ) : candidates.length === 0 ? (
                  <p className="py-2 text-center text-sm text-muted-foreground">ไม่พบคนที่ค้นหา คนที่ยังไม่เคยเข้าใช้ระบบนี้จะยังไม่ปรากฏ</p>
                ) : (
                  <CandidateList
                    items={candidates}
                    selected_id={selected.target.kind === "user" ? selected.target.user_id : null}
                    onSelect={(person) => {
                      select(personSelection(person));
                      set_query("");
                    }}
                  />
                )
              ) : granted_people.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted-foreground">คนที่มีสิทธิ์เพิ่มเติมอยู่แล้ว:</span>
                  {granted_people.map((person) => {
                    const active = selected_key === `user:${person.user_id}`;
                    return (
                      <Button
                        key={person.user_id}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        aria-pressed={active}
                        className="h-auto max-w-full cursor-pointer rounded-full py-1 whitespace-normal"
                        onClick={() => select(personSelection(person))}
                      >
                        <UserRound data-icon="inline-start" />
                        <span className="min-w-0 text-left break-words">{person.name}</span>
                        <span className={cn("text-xs tabular-nums", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                          {menuCount(`user:${person.user_id}`)}/{total_menus}
                        </span>
                      </Button>
                    );
                  })}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            {/* ซ้าย: ขั้นที่ 1 เลือกผู้รับสิทธิ์ */}
            <Card className="gap-0 overflow-hidden pb-0">
              <CardHeader className="flex flex-row items-center gap-3 border-b pb-4">
                <StepNumber step={1} />
                <CardTitle className="text-base">เลือกกลุ่มผู้ใช้งาน</CardTitle>
              </CardHeader>
              <GroupHeading icon={Users} title="บทบาทจากระบบกลาง" note="ทุกคนที่มีบทบาทนั้น" />
              <ul className="divide-y" aria-label="บทบาทจากระบบกลาง">
                {role_codes.map((code) => (
                  <GroupItem
                    key={`role:${code}`}
                    active={selected_key === `role:${code}`}
                    name={roleLabel(code)}
                    detail={(KNOWN_ROLES as readonly string[]).includes(code) ? roleDescription(code) : "บทบาทใหม่จากระบบกลาง"}
                    count={menuCount(`role:${code}`)}
                    total={total_menus}
                    onSelect={() => select(roleSelection(code))}
                  />
                ))}
              </ul>
              <GroupHeading icon={ShieldCheck} title="ผู้จัดการในแอป" note="คนที่ Dev ตั้งไว้" />
              <ul className="divide-y" aria-label="ผู้จัดการในแอป">
                {APP_MANAGER_LEVELS.map((code) => (
                  <GroupItem
                    key={`level:${code}`}
                    active={selected_key === `level:${code}`}
                    name={APP_MANAGER_LEVEL_LABELS[code]}
                    detail={LEVEL_DETAILS[code]}
                    count={menuCount(`level:${code}`)}
                    total={total_menus}
                    onSelect={() => select(levelSelection(code))}
                  />
                ))}
              </ul>
            </Card>

            {/* ขวา: ขั้นที่ 2 กำหนดสิทธิ์เมนูของผู้รับที่เลือก */}
            <Card ref={menus_ref} className="scroll-mt-20 gap-0 overflow-hidden pb-0">
              <CardHeader className="flex flex-row flex-wrap items-center gap-x-3 gap-y-2 border-b pb-4">
                <StepNumber step={2} />
                <CardTitle className="text-base">กำหนดสิทธิ์เมนูของ</CardTitle>
                <span className="max-w-full rounded-lg bg-primary/10 px-2.5 py-1 font-semibold break-words text-primary">{selected.name}</span>
                <Badge variant="secondary">{selected.kind_name}</Badge>
                <span className="text-sm text-muted-foreground sm:ml-auto">
                  ให้แล้ว {menuCount(selected_key)} จาก {total_menus} เมนู
                </span>
              </CardHeader>

              {/* แถบเครื่องมือ: ค้นหาเมนู และคำอธิบายสีของปุ่ม */}
              <div className="flex flex-col gap-3 border-b bg-muted/30 px-4 py-3 sm:flex-row sm:items-center">
                <div className="relative sm:w-64">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input value={menu_query} onChange={(event) => set_menu_query(event.target.value)} maxLength={100} placeholder="ค้นหาชื่อเมนู" aria-label="ค้นหาชื่อเมนู" className="bg-background pl-9" />
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground sm:ml-auto">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-flex h-5 items-center gap-0.5 rounded-full bg-[#dbe5f1] px-2 text-[#2f5f8f]">
                      <Check className="size-3" aria-hidden="true" />
                    </span>
                    มีสี = ทำได้
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-5 w-7 rounded-full border border-dashed border-border bg-background" />
                    ขอบประ = ทำไม่ได้
                  </span>
                  <span>กดแล้วบันทึกทันที</span>
                </div>
              </div>

              <CardContent className="grid gap-4 py-4">
                {visible_groups.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">ไม่พบเมนูที่ค้นหา</p>
                ) : (
                  visible_groups.map((group) => {
                    const SectionIcon = group.section.icon;
                    const tone = SECTION_TONES[group.section.key];
                    const settable = group.rows.filter((row) => row.resource).length;
                    return (
                      <section key={group.section.key} className={cn("overflow-hidden rounded-xl border", tone.border)} aria-label={`เมนูส่วน ${group.section.name}`}>
                        <h3 className={cn("flex flex-wrap items-center gap-2 px-3 py-2 text-sm font-semibold", tone.header)}>
                          <SectionIcon className="size-4" aria-hidden="true" />
                          {group.section.name}
                          {settable > 0 ? (
                            <span className="ml-auto text-xs font-normal opacity-80">ตั้งสิทธิ์ได้ {settable} เมนู</span>
                          ) : (
                            <span className="ml-auto inline-flex items-center gap-1 text-xs font-normal opacity-80">
                              <Lock className="size-3" aria-hidden="true" />
                              {group.section.key === "dev" ? "เฉพาะ Dev" : `เฉพาะ${group.section.level}`} ตั้งที่หน้ากำหนดผู้ดูแล
                            </span>
                          )}
                        </h3>
                        <ul className="divide-y border-t bg-background">
                          {group.rows.map((row) => {
                            const Icon = row.icon;
                            const resource = row.resource;
                            if (!resource) {
                              return (
                                <li key={row.key} className="flex items-center gap-2.5 px-3 py-2 text-sm text-muted-foreground">
                                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                                  <span className="min-w-0 break-words">{row.title}</span>
                                </li>
                              );
                            }
                            const pending_key = `${selected_key}|${resource}`;
                            const value = pending[pending_key] ?? by_target.get(selected_key)?.get(resource)?.actions ?? [];
                            return (
                              <li key={row.key} className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                                <div className="flex min-w-0 items-start gap-2.5">
                                  <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                                  <div className="min-w-0">
                                    <div className="font-medium">{row.title}</div>
                                    <div className="text-xs text-muted-foreground">{row.detail}</div>
                                  </div>
                                </div>
                                <ActionChips
                                  actions={GRANTABLE_ACTIONS[resource]}
                                  value={value}
                                  disabled={pending_key in pending}
                                  label={`${row.title} ของ ${selected.name}`}
                                  onToggle={(action, on) => void toggle(resource, action, on)}
                                />
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    );
                  })
                )}
              </CardContent>

              <div className="flex items-start gap-2 border-t bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <p>
                  {selected.detail} สิทธิ์ที่นี่บวกเพิ่มจากสิทธิ์ของระบบกลาง ไม่ลดสิทธิ์เดิม ส่วน Dev และผู้จัดการตั้งที่หน้า{" "}
                  <Link href="/dashboard/settings/managers" className="font-medium text-foreground underline underline-offset-2">
                    กำหนดผู้ดูแล
                  </Link>
                </p>
              </div>
            </Card>
          </div>
        </FadeIn>
      )}
    </div>
  );
}

function roleSelection(code: string): Selected {
  return {
    target: { kind: "role", code },
    name: roleLabel(code),
    kind_name: "บทบาทจากระบบกลาง",
    detail: "ทุกคนที่มีบทบาทนี้ตามระบบกลางได้สิทธิ์ที่เลือก",
  };
}

function levelSelection(code: (typeof APP_MANAGER_LEVELS)[number]): Selected {
  return {
    target: { kind: "level", code },
    name: APP_MANAGER_LEVEL_LABELS[code],
    kind_name: "ผู้จัดการในแอป",
    detail: "เฉพาะคนที่ถูกตั้งในหน้ากำหนดผู้ดูแลได้สิทธิ์ที่เลือก",
  };
}

function personSelection(person: ManagerCandidate): Selected {
  return {
    target: { kind: "user", user_id: person.user_id },
    name: person.name,
    kind_name: "รายบุคคล",
    detail: "เฉพาะบุคคลนี้ได้สิทธิ์ที่เลือก เพิ่มจากที่ได้ตามกลุ่มของเขา",
  };
}

/** เลขขั้นตอนหน้าหัวการ์ด */
function StepNumber({ step }: { step: number }) {
  return <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{step}</span>;
}

/** หัวกลุ่มย่อยในการ์ดซ้าย (บทบาทจากระบบกลาง / ผู้จัดการในแอป) */
function GroupHeading({ icon: Icon, title, note }: { icon: AppIcon; title: string; note: string }) {
  return (
    <div className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2 text-xs font-semibold not-first:border-t">
      <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
      {title}
      <span className="ml-auto font-normal text-muted-foreground">{note}</span>
    </div>
  );
}

type GroupItemProps = {
  active: boolean;
  name: string;
  detail: string;
  count: number;
  total: number;
  onSelect: () => void;
};

/** กลุ่มผู้ใช้งานหนึ่งรายการในการ์ดซ้าย ด้านขวาบอกจำนวนเมนูที่ให้แล้ว */
function GroupItem({ active, name, detail, count, total, onSelect }: GroupItemProps) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={active}
        onClick={onSelect}
        className={cn(
          "flex w-full cursor-pointer items-center gap-3 border-l-4 border-transparent px-4 py-2.5 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted/60",
          active && "border-primary bg-primary/8 hover:bg-primary/8",
        )}
      >
        <span className="min-w-0 flex-1">
          <span className={cn("block font-semibold", active && "text-primary")}>{name}</span>
          <span className="block text-xs text-muted-foreground">{detail}</span>
        </span>
        <span
          className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs tabular-nums", count > 0 ? "bg-primary/10 font-medium text-primary" : "bg-muted text-muted-foreground")}
          aria-label={count === 0 ? "ยังไม่ได้ให้เมนูเพิ่ม" : `ให้แล้ว ${count} จาก ${total} เมนู`}
        >
          {count}/{total}
        </span>
        <ChevronRight className={cn("size-4 shrink-0", active ? "text-primary" : "text-muted-foreground/50")} aria-hidden="true" />
      </button>
    </li>
  );
}

type ActionChipsProps = {
  /** การกระทำที่เมนูนี้มีให้ตั้ง */
  actions: readonly AccessAction[];
  /** การกระทำที่เปิดอยู่ */
  value: readonly AccessAction[];
  disabled: boolean;
  /** ใช้ในป้ายอ่านออกเสียง */
  label: string;
  onToggle: (action: AccessAction, on: boolean) => void;
};

/** ปุ่ม ดู / เพิ่ม / แก้ไข / ลบ ของเมนูหนึ่ง: มีสี = ทำได้ ขอบเทา = ทำไม่ได้ */
function ActionChips({ actions, value, disabled, label, onToggle }: ActionChipsProps) {
  return (
    <div className="flex shrink-0 flex-wrap gap-1.5" role="group" aria-label={`สิทธิ์ของเมนู ${label}`}>
      {actions.map((action) => {
        const on = value.includes(action);
        return (
          <button
            key={action}
            type="button"
            aria-pressed={on}
            aria-label={`${ACCESS_ACTION_LABELS[action]} (${on ? "ทำได้" : "ทำไม่ได้"}) ${label}`}
            disabled={disabled}
            onClick={() => onToggle(action, !on)}
            className={cn(
              "inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default disabled:opacity-60",
              on ? ACTION_TONES[action] : "border border-dashed border-border bg-background text-muted-foreground/70 hover:bg-muted/60",
            )}
          >
            {on ? <Check className="size-3.5" aria-hidden="true" /> : null}
            {ACCESS_ACTION_LABELS[action]}
          </button>
        );
      })}
    </div>
  );
}
