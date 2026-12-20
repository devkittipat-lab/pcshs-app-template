"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, CircleAlert, CircleCheck, Clock, Cpu, Database, HardDrive, MemoryStick, RefreshCw, ScrollText, Server, ShieldAlert, type AppIcon } from "@/components/ui/icons";
import { LOG_RETENTION_DAYS, type ServerStatusResponse, type StatusComponent, type StatusComponentHistory, type StatusDay } from "@pcshs/shared";
import { PageHeader } from "@/components/page-header";
import { FADE_IN, Loading, Spinner } from "@/components/spinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { APP_NAME, CENTRAL_NAME } from "@/lib/app-info";
import { formatBytes, formatDate, formatDateTime, formatDuration } from "@/lib/format";
import { currentPath, loginPagePath } from "@/lib/login-links";
import { fetchServerStatus } from "@/lib/server-status-client";
import { cn } from "@/lib/utils";
import { RequestLogTable } from "./request-log-table";
import { SecurityPanel } from "./security-page";

/** โหลดข้อมูลใหม่เองทุกเท่านี้ขณะเปิดหน้านี้ */
const REFRESH_MS = 30_000;

const COMPONENT_INFO: Record<StatusComponent, { name: string; detail: string }> = {
  api: { name: `เซิร์ฟเวอร์ของ${APP_NAME}`, detail: "ตัวโปรแกรมที่ให้บริการข้อมูลแก่หน้าเว็บ" },
  database: { name: "ฐานข้อมูล", detail: "ที่เก็บข้อมูลของระบบงาน" },
  central: { name: CENTRAL_NAME, detail: "ระบบกลางที่ใช้เข้าสู่ระบบและกำหนดสิทธิ์" },
};

/** สีของแถบรายวันตามร้อยละของเวลาที่ใช้งานได้ (ไม่มีข้อมูล = เทา) */
function dayTone(percent: number | null): string {
  if (percent === null) return "bg-muted";
  if (percent >= 99.9) return "bg-success-bright";
  if (percent >= 99) return "bg-chart-3";
  if (percent >= 95) return "bg-warning";
  return "bg-destructive";
}

function dayLabel(day: StatusDay): string {
  return `${formatDate(day.date)}: ${day.uptime_percent === null ? "ไม่มีข้อมูล" : `ใช้งานได้ ${day.uptime_percent}%`}`;
}

/** แถบสถานะย้อนหลังของหนึ่งส่วน: หนึ่งขีดต่อวัน เก่าอยู่ซ้าย วันนี้อยู่ขวา (จอแคบแสดง 30 วันล่าสุด) */
function HistoryRow({ component }: { component: StatusComponentHistory }) {
  const info = COMPONENT_INFO[component.key];
  const ok = component.state === "ok";
  const mobile_from = component.days.length - 30;
  return (
    <li className="grid gap-2.5 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{info.name}</p>
          <p className="text-xs text-muted-foreground">{info.detail}</p>
        </div>
        <span className={cn("flex shrink-0 items-center gap-1.5 text-sm font-medium", ok ? "text-success" : "text-destructive")}>
          {ok ? <CircleCheck className="size-4" aria-hidden="true" /> : <CircleAlert className="size-4" aria-hidden="true" />}
          {ok ? "ทำงานปกติ" : "ขัดข้อง"}
        </span>
      </div>
      <ol className="flex h-9 items-stretch gap-[2px]" aria-label={`สถานะรายวันของ ${info.name}`}>
        {component.days.map((day, index) => (
          <li key={day.date} title={dayLabel(day)} className={cn("flex-1 rounded-[3px]", dayTone(day.uptime_percent), index < mobile_from && "hidden sm:block")}>
            <span className="sr-only">{dayLabel(day)}</span>
          </li>
        ))}
      </ol>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="hidden sm:inline">{component.days.length} วันก่อน</span>
        <span className="sm:hidden">30 วันก่อน</span>
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
        <span className="font-medium text-foreground tabular-nums">{component.uptime_percent === null ? "ยังไม่มีข้อมูล" : `ใช้งานได้ ${component.uptime_percent}%`}</span>
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
        <span>วันนี้</span>
      </div>
    </li>
  );
}

/** สีของตัววัดตามระดับการใช้ (สูงเกิน 90% แดง เกิน 75% ส้ม) */
function meterTone(percent: number): string {
  if (percent >= 90) return "[&_[data-slot=progress-indicator]]:bg-destructive";
  if (percent >= 75) return "[&_[data-slot=progress-indicator]]:bg-warning";
  return "";
}

function Meter({ icon: Icon, title, percent, value, rows }: { icon: AppIcon; title: string; percent: number | null; value: string; rows: Array<[string, string]> }) {
  return (
    <Card>
      <CardContent className="grid gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">{title}</p>
            <p className="truncate text-lg leading-tight font-semibold tabular-nums">{value}</p>
          </div>
        </div>
        {percent === null ? null : <Progress value={percent} aria-label={title} className={meterTone(percent)} />}
        <dl className="grid gap-1 text-xs">
          {rows.map(([label, text]) => (
            <div key={label} className="flex items-baseline justify-between gap-3">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="truncate font-medium tabular-nums">{text}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

const TABS = ["status", "usage", "logs", "security"] as const;
type TabKey = (typeof TABS)[number];

/**
 * สถานะเซิร์ฟเวอร์ (ผู้จัดการระบบ สิทธิ์ system_admin): สี่แท็บ แท็บที่เลือกอยู่ใน URL (?tab=security) ลิงก์ตรงเข้าแท็บได้
 * "สถานะระบบ" = แถบสถานะรายวันย้อนหลังของแต่ละส่วน / "การใช้ทรัพยากร" = CPU หน่วยความจำ ดิสก์ ฐานข้อมูล และเวลาทำงานของเครื่องที่รัน API
 * "บันทึกการใช้งาน" = ทุกคำขอที่เข้า API (ตารางเดียวกับแท็บการโจมตี) / "การโจมตี" = สรุปคำขอที่น่าสงสัย (security-page.tsx โหลดข้อมูลเมื่อเปิดแท็บ)
 */
export function ServerStatusPage({ initial_tab }: { initial_tab?: string }) {
  const router = useRouter();
  const [tab, set_tab] = useState<TabKey>((TABS as readonly string[]).includes(initial_tab ?? "") ? (initial_tab as TabKey) : "status");
  const [data, set_data] = useState<ServerStatusResponse | null>(null);
  const [error, set_error] = useState<string | null>(null);
  const [refreshing, set_refreshing] = useState(false);

  const load = useCallback(async () => {
    set_refreshing(true);
    const result = await fetchServerStatus();
    set_refreshing(false);
    if (!result.ok && result.unauthenticated) return router.replace(loginPagePath(currentPath()));
    if (result.ok) {
      set_data(result.data);
      set_error(null);
    } else {
      set_error(result.problem?.detail ?? result.problem?.title ?? "โหลดข้อมูลไม่สำเร็จ");
    }
  }, [router]);

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => void load(), REFRESH_MS);
    return () => window.clearInterval(interval);
  }, [load]);

  if (!data) {
    return error ? (
      <Alert variant="destructive">
        <CircleAlert aria-hidden="true" />
        <AlertTitle>โหลดสถานะเซิร์ฟเวอร์ไม่สำเร็จ</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    ) : (
      <Loading message="กำลังตรวจสถานะเซิร์ฟเวอร์" />
    );
  }

  const { usage } = data;
  const down = data.components.filter((component) => component.state !== "ok");
  const all_ok = down.length === 0;

  return (
    <div className={cn("flex w-full flex-col gap-4", FADE_IN)}>
      <PageHeader icon={Server} title="สถานะเซิร์ฟเวอร์" description={`ตรวจล่าสุด ${formatDateTime(data.checked_at)} โหลดใหม่เองทุก 30 วินาที`}>
        <Button type="button" size="lg" variant="outline" className="cursor-pointer px-4" onClick={() => void load()} disabled={refreshing}>
          {refreshing ? <Spinner /> : <RefreshCw data-icon="inline-start" />}
          โหลดใหม่
        </Button>
      </PageHeader>

      {/* แถบสรุป: เขียวเมื่อทุกส่วนปกติ แดงเมื่อมีส่วนที่ขัดข้อง */}
      <div
        role="status"
        className={cn(
          "flex items-center gap-3 rounded-xl px-5 py-4 text-white shadow-sm",
          all_ok ? "bg-[color-mix(in_oklab,var(--success-bright)_70%,var(--success))]" : "bg-destructive",
        )}
      >
        {all_ok ? <CircleCheck className="size-6 shrink-0" aria-hidden="true" /> : <CircleAlert className="size-6 shrink-0" aria-hidden="true" />}
        <p className="text-lg font-semibold">{all_ok ? "ทุกระบบทำงานปกติ" : `ขัดข้อง: ${down.map((component) => COMPONENT_INFO[component.key].name).join(", ")}`}</p>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => {
          set_tab(value as TabKey);
          // เก็บแท็บไว้ใน URL โดยไม่โหลดหน้าใหม่ (แท็บแรกไม่ต้องมี query)
          window.history.replaceState(null, "", value === "status" ? window.location.pathname : `${window.location.pathname}?tab=${value}`);
        }}
        className="min-w-0"
      >
        {/* จอแคบ: แท็บกว้างเต็มแถว แบ่งเท่ากัน ใช้ชื่อสั้นและซ่อนไอคอน เพื่อให้ครบทุกแท็บในจอเดียว */}
        <TabsList aria-label="มุมมอง" className="max-sm:w-full max-sm:[&_svg]:hidden">
          <TabsTrigger value="status">
            <Activity />
            <span className="sm:hidden">สถานะ</span>
            <span className="hidden sm:inline">สถานะระบบ</span>
          </TabsTrigger>
          <TabsTrigger value="usage">
            <Cpu />
            <span className="sm:hidden">ทรัพยากร</span>
            <span className="hidden sm:inline">การใช้ทรัพยากร</span>
          </TabsTrigger>
          <TabsTrigger value="logs">
            <ScrollText />
            <span className="sm:hidden">บันทึก</span>
            <span className="hidden sm:inline">บันทึกการใช้งาน</span>
          </TabsTrigger>
          <TabsTrigger value="security">
            <ShieldAlert />
            <span className="sm:hidden">โจมตี</span>
            <span className="hidden sm:inline">การโจมตี</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="status" className="mt-3">
          <Card className="gap-0 py-0">
            <CardHeader className="border-b py-4">
              <CardTitle className="text-lg">
                สถานะย้อนหลัง <span className="hidden sm:inline">{data.window_days}</span>
                <span className="sm:hidden">30</span> วัน
              </CardTitle>
              <CardDescription>หนึ่งขีดคือหนึ่งวัน ระบบตรวจทุก 1 นาที ตัวเลขร้อยละคิดจาก {data.window_days} วันล่าสุดที่มีข้อมูล</CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              <ul className="divide-y">
                {data.components.map((component) => (
                  <HistoryRow key={component.key} component={component} />
                ))}
              </ul>
            </CardContent>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t px-5 py-3 text-xs text-muted-foreground">
              {[
                ["bg-success-bright", "ปกติ (99.9% ขึ้นไป)"],
                ["bg-chart-3", "ติดขัดเล็กน้อย"],
                ["bg-warning", "ติดขัด"],
                ["bg-destructive", "ขัดข้องนาน"],
                ["bg-muted", "ไม่มีข้อมูล"],
              ].map(([tone, label]) => (
                <span key={label} className="flex items-center gap-1.5">
                  <span className={cn("size-3 rounded-[3px]", tone)} aria-hidden="true" />
                  {label}
                </span>
              ))}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="usage" className="mt-3 grid gap-4">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-4">
            <Meter
              icon={Cpu}
              title="หน่วยประมวลผล (CPU)"
              percent={usage.cpu.usage_percent}
              value={usage.cpu.usage_percent === null ? "กำลังวัด" : `${usage.cpu.usage_percent}%`}
              rows={[
                ["จำนวนแกน", `${usage.host.cpu_count} แกน`],
                ["โหลดเฉลี่ย 1 / 5 / 15 นาที", `${usage.cpu.load_1} / ${usage.cpu.load_5} / ${usage.cpu.load_15}`],
              ]}
            />
            <Meter
              icon={MemoryStick}
              title="หน่วยความจำ (RAM)"
              percent={usage.memory.used_percent}
              value={`${usage.memory.used_percent}%`}
              rows={[
                ["ใช้อยู่ / ทั้งหมด", `${formatBytes(usage.memory.used_bytes)} / ${formatBytes(usage.memory.total_bytes)}`],
                ["โปรแกรมของระบบนี้ใช้", formatBytes(usage.memory.process_rss_bytes)],
              ]}
            />
            <Meter
              icon={HardDrive}
              title="พื้นที่ดิสก์"
              percent={usage.disk?.used_percent ?? null}
              value={usage.disk ? `${usage.disk.used_percent}%` : "อ่านไม่ได้"}
              rows={usage.disk ? [["ใช้อยู่ / ทั้งหมด", `${formatBytes(usage.disk.used_bytes)} / ${formatBytes(usage.disk.total_bytes)}`], ["เหลือ", formatBytes(usage.disk.total_bytes - usage.disk.used_bytes)]] : []}
            />
            <Meter
              icon={Database}
              title="ฐานข้อมูล"
              percent={usage.database ? Math.round((usage.database.connections / Math.max(1, usage.database.max_connections)) * 100) : null}
              value={usage.database ? formatBytes(usage.database.size_bytes) : "เชื่อมต่อไม่ได้"}
              rows={
                usage.database
                  ? [
                      ["การเชื่อมต่อที่ใช้อยู่", `${usage.database.connections} / ${usage.database.max_connections}`],
                      ["เวลาตอบสนอง", `${usage.database.latency_ms} มิลลิวินาที`],
                    ]
                  : []
              }
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Clock className="size-4 text-muted-foreground" aria-hidden="true" />
                เครื่องและเวลาทำงาน
              </CardTitle>
              <CardDescription>ข้อมูลของเครื่องที่รันเซิร์ฟเวอร์ของระบบนี้</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 xl:grid-cols-3">
                {[
                  ["ระบบนี้ทำงานต่อเนื่องมาแล้ว", formatDuration(usage.uptime.process_seconds)],
                  ["เริ่มทำงานล่าสุดเมื่อ", formatDateTime(usage.uptime.started_at)],
                  ["เครื่องเปิดต่อเนื่องมาแล้ว", formatDuration(usage.uptime.system_seconds)],
                  ["ระบบปฏิบัติการ", `${usage.host.platform} (${usage.host.arch})`],
                  ["รุ่นของ CPU", usage.host.cpu_model || "-"],
                  ["Node.js", usage.host.node_version],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0 border-b pb-3">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="truncate font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs" className="mt-3 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">บันทึกการใช้งาน</CardTitle>
              <CardDescription>ทุกคำขอที่เรียกข้อมูลจากเซิร์ฟเวอร์ของระบบนี้ เก็บย้อนหลัง {LOG_RETENTION_DAYS} วัน ไม่เก็บเนื้อหาที่ส่งหรือได้รับ</CardDescription>
            </CardHeader>
            <CardContent>
              <RequestLogTable />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="mt-3 min-w-0">
          <SecurityPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
