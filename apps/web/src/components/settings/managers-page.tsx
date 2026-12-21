"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CircleAlert, Clock, Crown, Inbox, Info, KeyRound, Plus, School, Settings, Trash2, TriangleAlert, UserCog, type AppIcon } from "@/components/ui/icons";
import type { ManagerCandidateList, ProblemDetails, SsoDeveloper, SystemManagerList } from "@pcshs/shared";
import { useAccess } from "@/components/dashboard/access-provider";
import { PageHeader } from "@/components/page-header";
import { FADE_IN, FadeIn, Loading, Spinner } from "@/components/spinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { alert } from "@/lib/alert";
import { CENTRAL_NAME } from "@/lib/app-info";
import type { ApiResult } from "@/lib/api-client";
import { addAppManager, listAppManagers, removeAppManager, searchAppManagerCandidates } from "@/lib/app-managers-client";
import { formatDate, spaceDev } from "@/lib/format";
import { currentPath, loginPagePath } from "@/lib/login-links";
import { addManager, listManagers, removeManager, searchManagerCandidates } from "@/lib/system-managers-client";
import { AddManagerDialog } from "./manager-add-dialog";

/**
 * กำหนดผู้ดูแล (ส่วน DEV): หน้าเดียวจัดการรายชื่อสามระดับของแอปนี้ด้วย Tabs
 *   ผู้จัดการโรงเรียน (/app-managers level school)  เห็นข้อมูลของโรงเรียนที่ตัวเองสังกัดตามระบบกลาง
 *   ผู้จัดการกลุ่ม     (/app-managers level group)   เห็นข้อมูลของทุกโรงเรียน
 *   Dev (ผู้จัดการระบบ) (/system-managers)           เห็นเมนูสำหรับ DEV
 * สองระดับแรก Dev ทุกคนเพิ่ม/ถอนได้ (system_admin: read) ระดับ Dev เฉพาะเจ้าของ (system_admin: update) ปุ่มที่ไม่มีสิทธิ์ซ่อนไว้ แต่ API ตรวจสิทธิ์ซ้ำทุกคำขอ
 * เพิ่มได้สองทาง: เลือกจากคนที่เคยเข้าสู่ระบบแอปนี้ หรือพิมพ์อีเมลไว้ล่วงหน้า (ได้สิทธิ์เมื่อเจ้าของอีเมลเข้าสู่ระบบครั้งถัดไป)
 * ส่วนที่ใช้ร่วมกัน (ตาราง การถอน กล่องเพิ่ม manager-add-dialog.tsx) แยกตามระดับด้วย LEVELS ด้านล่าง ไม่ลอกโค้ดซ้ำสามชุด
 */

type Level = "school" | "group" | "dev";

/** แถวของรายชื่อ รูปร่างร่วมของ AppManager และ SystemManager (is_owner มีเฉพาะ Dev) */
type ManagerRow = {
  id: string;
  name: string | null;
  email: string | null;
  school_name: string | null;
  pending: boolean;
  is_owner?: boolean;
  added_by_name: string | null;
  created_at: string;
};

type LevelApi = {
  search: (q: string) => Promise<ApiResult<ManagerCandidateList>>;
  add: (input: { user_id: string } | { email: string }) => Promise<ApiResult<{ pending: boolean }>>;
  remove: (id: string) => Promise<ApiResult<null>>;
};

type LevelConfig = {
  key: Level;
  /** ชื่อแท็บและชื่อเรียกระดับนี้ */
  name: string;
  /** ชื่อสั้นบนจอแคบ */
  short: string;
  icon: AppIcon;
  /** ระดับนี้เห็นข้อมูลอะไร */
  description: string;
  /** หัวคอลัมน์โรงเรียน */
  school_column: string;
  email_hint: string;
  /** ข้อความยืนยันถอน (ใช้ต่อท้ายหัวข้อ) ของแถวที่ยังรอเข้าสู่ระบบ / ของแถวที่ใช้งานอยู่ */
  remove_pending: string;
  remove_active: string;
  api: LevelApi;
};

function appLevelApi(level: "school" | "group"): LevelApi {
  return {
    search: (q) => searchAppManagerCandidates({ level, q }),
    add: (input) => addAppManager({ level, ...input }),
    remove: removeAppManager,
  };
}

const LEVELS: ReadonlyArray<LevelConfig> = [
  {
    key: "school",
    name: "ผู้จัดการโรงเรียน",
    short: "โรงเรียน",
    icon: School,
    description: `เห็นและจัดการข้อมูลของโรงเรียนที่ตัวเองสังกัดตาม ${CENTRAL_NAME} เท่านั้น ถ้าย้ายโรงเรียนที่ ${CENTRAL_NAME} โรงเรียนที่ดูแลจะเปลี่ยนตาม`,
    school_column: "โรงเรียนที่ดูแล",
    email_hint: `เจ้าของอีเมลนี้จะได้สิทธิ์เมื่อเข้าสู่ระบบครั้งถัดไป และดูแลโรงเรียนที่เขาสังกัดตาม ${CENTRAL_NAME}`,
    remove_pending: "อีเมลนี้จะไม่ได้สิทธิ์ผู้จัดการโรงเรียนเมื่อเข้าสู่ระบบ",
    remove_active: "เขาจะไม่เห็นเมนูและข้อมูลของโรงเรียนอีก แต่ยังเข้าใช้งานระบบตามปกติ",
    api: appLevelApi("school"),
  },
  {
    key: "group",
    name: "ผู้จัดการกลุ่ม",
    short: "กลุ่ม",
    icon: Building2,
    description: "เห็นและจัดการข้อมูลของทุกโรงเรียนในกลุ่ม ให้เฉพาะผู้ที่ต้องดูภาพรวมของทุกโรงเรียน",
    school_column: "สังกัดโรงเรียน",
    email_hint: "เจ้าของอีเมลนี้จะได้สิทธิ์ดูข้อมูลทุกโรงเรียนเมื่อเข้าสู่ระบบครั้งถัดไป",
    remove_pending: "อีเมลนี้จะไม่ได้สิทธิ์ผู้จัดการกลุ่มเมื่อเข้าสู่ระบบ",
    remove_active: "เขาจะไม่เห็นเมนูและข้อมูลของทุกโรงเรียนอีก แต่ยังเข้าใช้งานระบบตามปกติ",
    api: appLevelApi("group"),
  },
  {
    key: "dev",
    name: "Dev (ผู้จัดการระบบ)",
    short: "Dev",
    icon: Settings,
    description: "เห็นเมนูสำหรับ DEV เช่น สถานะเซิร์ฟเวอร์ ตรวจจับการโจมตี และตั้งค่าการเชื่อมต่อ เพิ่มและถอน Dev ได้เฉพาะเจ้าของระบบ",
    school_column: "สังกัดโรงเรียน",
    email_hint: "เจ้าของอีเมลนี้จะได้สิทธิ์ Dev เมื่อเข้าสู่ระบบครั้งถัดไป",
    remove_pending: "อีเมลนี้จะไม่ได้สิทธิ์ Dev เมื่อเข้าสู่ระบบ",
    remove_active: "เขาจะไม่เห็นเมนูสำหรับ DEV อีก แต่ยังเข้าใช้งานระบบตามปกติ",
    api: { search: searchManagerCandidates, add: addManager, remove: removeManager },
  },
];

/** ชื่อที่ใช้ในประโยค (ชื่อแท็บของ Dev ยาวไป ในประโยคใช้ "Dev") */
const noun = (config: LevelConfig): string => (config.key === "dev" ? "Dev" : config.name);

/** ข้อความที่แสดงเมื่อคำขอไม่สำเร็จ */
function problemMessage(problem: ProblemDetails | null): string {
  if (!problem) return "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่";
  if (problem.code === "forbidden") return "บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้";
  return problem.detail ?? problem.title;
}

function StatusBadge({ row }: { row: ManagerRow }) {
  if (row.is_owner) {
    return (
      <Badge>
        <Crown />
        เจ้าของ
      </Badge>
    );
  }
  if (row.pending) {
    return (
      <Badge variant="warning">
        <Clock />
        รอเข้าสู่ระบบ
      </Badge>
    );
  }
  return (
    <Badge variant="info">
      <UserCog />
      ผู้จัดการ
    </Badge>
  );
}

/** โหลดรายชื่อจาก endpoint หนึ่ง: items = null ระหว่างโหลด error = ข้อความเมื่อโหลดไม่ได้ เซสชันหมดพาไปหน้า login */
function useRowsLoader<T, D extends { items: T[] }>(fetcher: () => Promise<ApiResult<D>>, onUnauthenticated: (result: ApiResult<unknown>) => boolean) {
  const [data, set_data] = useState<D | null>(null);
  const [error, set_error] = useState<string | null>(null);
  const load = useCallback(async () => {
    const result = await fetcher();
    if (onUnauthenticated(result)) return;
    if (result.ok) {
      set_data(result.data);
      set_error(null);
    } else {
      set_error(problemMessage(result.problem));
    }
  }, [fetcher, onUnauthenticated]);
  useEffect(() => {
    void load();
  }, [load]);
  return { items: data ? data.items : null, data, error, load };
}

export function ManagersPage() {
  const router = useRouter();
  const { can } = useAccess();
  const [tab, set_tab] = useState<Level>("school");
  const [adding, set_adding] = useState(false);

  /** ผลที่ไม่สำเร็จเพราะเซสชันหมด: พาไปหน้า login แล้วกลับมาหน้านี้ คืน true เมื่อจัดการแล้ว */
  const handleUnauthenticated = useCallback(
    (result: ApiResult<unknown>) => {
      if (result.ok || !result.unauthenticated) return false;
      router.replace(loginPagePath(currentPath()));
      return true;
    },
    [router],
  );

  // /app-managers ตอบสองระดับในคำขอเดียว แยกตาม level ที่ฝั่งหน้าเว็บ
  const app = useRowsLoader(listAppManagers, handleUnauthenticated);
  const system = useRowsLoader(listManagers, handleUnauthenticated);

  const active = LEVELS.find((level) => level.key === tab) ?? LEVELS[0]!;
  // สองระดับแรก Dev ทุกคนจัดการได้ ระดับ Dev เฉพาะเจ้าของ
  const canManage = (level: Level) => (level === "dev" ? can("system_admin", "update") : can("system_admin", "read"));

  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader icon={UserCog} title="กำหนดผู้ดูแล" description="กำหนดว่าใครเป็นผู้จัดการโรงเรียน ผู้จัดการกลุ่ม หรือ Dev ของระบบนี้ ตั้งได้หลายคน">
        {canManage(active.key) ? (
          <Button type="button" size="lg" animate className="cursor-pointer px-4" onClick={() => set_adding(true)}>
            <Plus data-icon="inline-start" />
            {spaceDev(`เพิ่ม${noun(active)}`)}
          </Button>
        ) : null}
      </PageHeader>

      <Tabs value={tab} onValueChange={(value) => set_tab(value as Level)} className="min-w-0">
        {/* จอแคบ: แท็บกว้างเต็มแถว แบ่งเท่ากัน ใช้ชื่อสั้นและซ่อนไอคอน เพื่อให้ครบสามแท็บในจอเดียว */}
        <TabsList aria-label="ระดับผู้ดูแล" className="max-sm:w-full max-sm:[&_svg]:hidden">
          {LEVELS.map((level) => (
            <TabsTrigger key={level.key} value={level.key}>
              <level.icon />
              <span className="sm:hidden">{level.short}</span>
              <span className="hidden sm:inline">{level.name}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        {LEVELS.map((level) => {
          const source = level.key === "dev" ? system : app;
          const rows = source.items === null ? null : level.key === "dev" ? (source.items as ManagerRow[]) : (source.items as Array<ManagerRow & { level: string }>).filter((item) => item.level === level.key);
          return (
            <TabsContent key={level.key} value={level.key} className="mt-3 min-w-0">
              <ManagerPanel config={level} rows={rows} error={source.error} can_manage={canManage(level.key)} sso={level.key === "dev" ? system.data : null} reload={source.load} onUnauthenticated={handleUnauthenticated} />
            </TabsContent>
          );
        })}
      </Tabs>

      {adding ? (
        <AddManagerDialog
          level_name={noun(active)}
          description={active.description}
          email_hint={active.email_hint}
          needs_school={active.key === "school"}
          search={active.api.search}
          add={active.api.add}
          onClose={() => set_adding(false)}
          onUnauthenticated={handleUnauthenticated}
          onAdded={() => {
            set_adding(false);
            void (active.key === "dev" ? system.load() : app.load());
          }}
        />
      ) : null}
    </div>
  );
}

type ManagerPanelProps = {
  config: LevelConfig;
  rows: ManagerRow[] | null;
  error: string | null;
  can_manage: boolean;
  /** ผู้ดูแล SSO (เฉพาะแท็บ Dev) null = ไม่ใช่แท็บนี้หรือยังโหลดไม่เสร็จ */
  sso: SystemManagerList | null;
  reload: () => Promise<void>;
  onUnauthenticated: (result: ApiResult<unknown>) => boolean;
};

/** รายชื่อของหนึ่งระดับ: คำอธิบายว่าระดับนี้เห็นอะไร จำนวนคน ตาราง และปุ่มถอน (การ์ดบนโทรศัพท์) */
function ManagerPanel({ config, rows, error, can_manage, sso, reload, onUnauthenticated }: ManagerPanelProps) {
  const [removing_id, set_removing_id] = useState<string | null>(null);
  const is_school_level = config.key === "school";

  async function remove(row: ManagerRow) {
    const who = row.name ?? row.email ?? "คนนี้";
    const confirmed = await alert.confirm({
      title: spaceDev(`ถอน “${who}” ออกจาก${noun(config)}?`),
      text: row.pending ? config.remove_pending : config.remove_active,
      confirm_text: "ถอนสิทธิ์",
      danger: true,
    });
    if (!confirmed) return;
    set_removing_id(row.id);
    const result = await config.api.remove(row.id);
    set_removing_id(null);
    if (onUnauthenticated(result)) return;
    if (result.ok) {
      alert.success(spaceDev(`ถอน${noun(config)}แล้ว`));
      return void (await reload());
    }
    if (result.problem?.code === "manager_not_found") {
      alert.info("ไม่พบรายชื่อนี้แล้ว", "อาจมีคนถอนไปก่อนหน้า รายชื่อถูกโหลดใหม่ให้แล้ว");
      return void (await reload());
    }
    if (result.problem?.code === "manager_owner_locked") return void alert.error("ถอนเจ้าของระบบไม่ได้", "เจ้าของเป็นผู้จัดการระบบถาวร");
    alert.error("ถอนไม่สำเร็จ", problemMessage(result.problem));
  }

  return (
    <div className="flex flex-col gap-4">
      {!can_manage ? (
        <Alert variant="info">
          <Info aria-hidden="true" />
          <AlertTitle>คุณดูรายชื่อได้อย่างเดียว</AlertTitle>
          <AlertDescription>เจ้าของระบบเป็นผู้เพิ่มและถอน Dev ถ้าต้องการเปลี่ยนรายชื่อ ให้แจ้งเจ้าของระบบ</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{spaceDev(`รายชื่อ${noun(config)}`)}</CardTitle>
          <CardDescription>{config.description}</CardDescription>
          {rows ? (
            <CardAction className="self-center">
              <Badge variant="secondary" className="tabular-nums">
                {rows.length} คน
              </Badge>
            </CardAction>
          ) : null}
        </CardHeader>
        <CardContent>
          {error ? (
            <div className={`flex flex-col items-center gap-2 py-12 text-center ${FADE_IN}`}>
              <span className="grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
                <CircleAlert className="size-6" aria-hidden="true" />
              </span>
              <p className="text-sm text-destructive">{error}</p>
              <Button type="button" variant="outline" size="sm" className="cursor-pointer" onClick={() => void reload()}>
                ลองใหม่
              </Button>
            </div>
          ) : !rows ? (
            <Loading detail={spaceDev(`กำลังดึงรายชื่อ${noun(config)}`)} />
          ) : rows.length === 0 ? (
            <div className={`flex flex-col items-center gap-2 py-12 text-center ${FADE_IN}`}>
              <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                <Inbox className="size-6" aria-hidden="true" />
              </span>
              <p className="font-medium">{spaceDev(`ยังไม่มี${noun(config)}`)}</p>
              <p className="text-sm text-muted-foreground">
                {config.key === "dev" ? "บัญชีที่อีเมลอยู่ใน FIRST_MANAGER_EMAILS ตั้งตัวเองเป็น Dev คนแรกได้ที่หน้าแรก" : can_manage ? spaceDev(`กดปุ่ม “เพิ่ม${noun(config)}” ด้านบนเพื่อเริ่มกำหนด`) : "เมื่อมีรายชื่อจะแสดงที่นี่"}
              </p>
            </div>
          ) : (
            <FadeIn>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>ชื่อ</TableHead>
                    <TableHead>{config.school_column}</TableHead>
                    <TableHead>สถานะ</TableHead>
                    <TableHead>เพิ่มโดย</TableHead>
                    <TableHead>วันที่เพิ่ม</TableHead>
                    {can_manage ? <TableHead className="w-20 text-right">ถอน</TableHead> : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="py-3 sm:max-w-80">
                        {row.pending ? (
                          <>
                            <div className="font-medium sm:truncate">{row.email ?? "-"}</div>
                            <div className="text-xs whitespace-normal text-muted-foreground">จะได้สิทธิ์เมื่อเข้าสู่ระบบด้วยอีเมลนี้</div>
                          </>
                        ) : (
                          <>
                            <div className="font-medium sm:truncate">{row.name ?? "-"}</div>
                            {row.email ? <div className="text-xs text-muted-foreground sm:truncate">{row.email}</div> : null}
                          </>
                        )}
                      </TableCell>
                      <TableCell label={config.school_column} className="max-sm:col-span-2 sm:max-w-64">
                        {is_school_level && !row.pending && !row.school_name ? (
                          <span className="flex items-start gap-1.5 text-warning">
                            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                            <span className="min-w-0 whitespace-normal">
                              <span className="block font-medium">ไม่สังกัดโรงเรียน</span>
                              <span className="block text-xs">ยังไม่เห็นข้อมูลของโรงเรียนใด ตรวจสังกัดที่ {CENTRAL_NAME}</span>
                            </span>
                          </span>
                        ) : (
                          <span className={is_school_level ? "block sm:truncate" : "block text-muted-foreground sm:truncate"}>{row.school_name ?? "-"}</span>
                        )}
                      </TableCell>
                      <TableCell label="สถานะ">
                        <StatusBadge row={row} />
                      </TableCell>
                      <TableCell label="เพิ่มโดย" className="text-muted-foreground">
                        {row.added_by_name ?? (row.is_owner ? "ตั้งเอง" : "-")}
                      </TableCell>
                      <TableCell label="วันที่เพิ่ม" className="text-muted-foreground tabular-nums">
                        {formatDate(row.created_at)}
                      </TableCell>
                      {can_manage ? (
                        row.is_owner ? (
                          <TableCell actions className="max-sm:hidden!" />
                        ) : (
                          <TableCell actions className="text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className="cursor-pointer text-destructive hover:bg-destructive/10 hover:text-destructive max-sm:w-auto max-sm:gap-1.5 max-sm:px-2.5"
                              aria-label={spaceDev(`ถอน ${row.name ?? row.email ?? noun(config)}`)}
                              disabled={removing_id === row.id}
                              onClick={() => void remove(row)}
                            >
                              {removing_id === row.id ? <Spinner /> : <Trash2 />}
                              <span className="sm:hidden">ถอนสิทธิ์</span>
                            </Button>
                          </TableCell>
                        )
                      ) : null}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </FadeIn>
          )}
        </CardContent>
      </Card>

      {sso ? <SsoDevelopersCard data={sso} /> : null}
    </div>
  );
}

/** ผู้ดูแล SSO ของระบบนี้: เป็น Dev ระดับเจ้าของโดยอัตโนมัติ ไม่มีแถวในตาราง จึงถอนจากแอปนี้ไม่ได้ (ต้องถอดชื่อที่ระบบกลาง) */
function SsoDevelopersCard({ data }: { data: SystemManagerList }) {
  const { sso_developers: developers, sso_developers_pending: pending, sso_developers_known: known } = data;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">ผู้ดูแล SSO ของระบบนี้</CardTitle>
        <CardDescription>
          คนกลุ่มนี้มาจากโปรไฟล์ของระบบนี้ในเมนู “SSO และ API Access” ของ {CENTRAL_NAME} จึงเป็น Dev ระดับเจ้าของให้อัตโนมัติ ถ้าจะถอนสิทธิ์ ให้ถอดชื่อออกจากโปรไฟล์ที่ {CENTRAL_NAME}
        </CardDescription>
        {known && developers.length > 0 ? (
          <CardAction className="self-center">
            <Badge variant="secondary" className="tabular-nums">
              {developers.length} คน
            </Badge>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {developers.length > 0 ? (
          <ul className="flex flex-col divide-y rounded-xl border">
            {developers.map((developer) => (
              <SsoDeveloperRow key={developer.user_id} developer={developer} />
            ))}
          </ul>
        ) : null}
        {pending > 0 ? (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0">อีก {pending} คนยังไม่เคยเข้าสู่ระบบนี้ จะเห็นชื่อที่นี่หลังเข้าสู่ระบบครั้งแรก</span>
          </p>
        ) : null}
        {!known ? (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0">ยังอ่านรายชื่อผู้ดูแล SSO จาก {CENTRAL_NAME} ไม่ได้ในตอนนี้ ระบบจะลองใหม่เองเมื่อโหลดหน้านี้อีกครั้ง</span>
          </p>
        ) : developers.length === 0 && pending === 0 ? (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0">โปรไฟล์ของระบบนี้ที่ {CENTRAL_NAME} ยังไม่ระบุผู้ดูแล SSO</span>
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function SsoDeveloperRow({ developer }: { developer: SsoDeveloper }) {
  return (
    <li className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <div className="font-medium break-words">{developer.name}</div>
        {developer.email ? <div className="text-xs break-all text-muted-foreground">{developer.email}</div> : null}
        {developer.school_name ? <div className="text-xs break-words text-muted-foreground">{developer.school_name}</div> : null}
      </div>
      <Badge className="self-start sm:shrink-0 sm:self-center">
        <KeyRound />
        อัตโนมัติ
      </Badge>
    </li>
  );
}
