"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, CircleCheck, Globe, Info, KeyRound, RefreshCw, ShieldAlert, ShieldCheck, type AppIcon } from "@/components/ui/icons";
import { THREAT_LABELS, type ThreatSummary } from "@pcshs/shared";
import { FADE_IN, Loading, Spinner } from "@/components/spinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatDateTime } from "@/lib/format";
import { fetchThreatSummary } from "@/lib/logs-client";
import { currentPath, loginPagePath } from "@/lib/login-links";
import { cn } from "@/lib/utils";
import { RequestLogTable } from "./request-log-table";

const REFRESH_MS = 60_000;

function Stat({ icon: Icon, label, value, tone }: { icon: AppIcon; label: string; value: string; tone: "ok" | "alert" | "neutral" }) {
  return (
    <Card size="sm">
      <CardContent className="flex items-center gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl",
            tone === "alert" ? "bg-destructive/10 text-destructive" : tone === "ok" ? "bg-success-bright/15 text-success" : "bg-primary/10 text-primary",
          )}
        >
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="truncate font-semibold tabular-nums">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * ตรวจจับการโจมตี (ผู้จัดการระบบ สิทธิ์ system_admin): สรุปคำขอที่น่าสงสัยซึ่งเข้ามาถึง API ใน 24 ชั่วโมงล่าสุด
 * ระบบจัดประเภทจากรูปแบบของที่อยู่ที่เรียกและผลลัพธ์ เป็นการ "ตรวจพบและบันทึก" ไม่ได้บล็อกเอง
 * เป็นเนื้อหาของแท็บ "การโจมตี" ในหน้าสถานะเซิร์ฟเวอร์ (server-status-page.tsx) จึงไม่มีหัวหน้าเอง
 * Base UI ไม่สร้างแท็บที่ไม่ได้เปิด ข้อมูลของแท็บนี้จึงโหลดเมื่อเปิดแท็บเท่านั้น
 */
export function SecurityPanel() {
  const router = useRouter();
  const [data, set_data] = useState<ThreatSummary | null>(null);
  const [error, set_error] = useState<string | null>(null);
  const [refreshing, set_refreshing] = useState(false);
  const [version, set_version] = useState(0);

  const load = useCallback(async () => {
    set_refreshing(true);
    const result = await fetchThreatSummary();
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
        <AlertTitle>โหลดข้อมูลการตรวจจับไม่สำเร็จ</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    ) : (
      <Loading message="กำลังตรวจบันทึกการใช้งาน" />
    );
  }

  const found = data.by_type.filter((item) => item.count > 0).sort((a, b) => b.count - a.count);
  const max_type = Math.max(1, ...found.map((item) => item.count));
  const max_day = Math.max(1, ...data.daily.map((day) => day.count));
  const quiet = data.total === 0 && data.denied_ips.length === 0;

  return (
    <div className={cn("flex w-full flex-col gap-4", FADE_IN)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="text-sm text-muted-foreground">คำขอที่น่าสงสัยซึ่งเข้ามาถึงระบบใน {data.window_hours} ชั่วโมงล่าสุด โหลดใหม่เองทุก 1 นาที</p>
        <Button
          type="button"
          variant="outline"
          className="w-full cursor-pointer sm:w-auto"
          disabled={refreshing}
          onClick={() => {
            void load();
            set_version((value) => value + 1);
          }}
        >
          {refreshing ? <Spinner /> : <RefreshCw data-icon="inline-start" />}
          โหลดข้อมูลการตรวจจับใหม่
        </Button>
      </div>

      <div
        role="status"
        className={cn(
          "flex items-center gap-3 rounded-xl px-5 py-4 text-white shadow-sm",
          quiet ? "bg-[color-mix(in_oklab,var(--success-bright)_70%,var(--success))]" : "bg-warning",
        )}
      >
        {quiet ? <ShieldCheck className="size-6 shrink-0" aria-hidden="true" /> : <ShieldAlert className="size-6 shrink-0" aria-hidden="true" />}
        <p className="text-lg font-semibold">{quiet ? "ไม่พบคำขอที่น่าสงสัย" : `พบคำขอที่น่าสงสัย ${data.total.toLocaleString("th-TH")} ครั้ง`}</p>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-4">
        <Stat icon={ShieldAlert} label={`คำขอน่าสงสัยใน ${data.window_hours} ชม.`} value={`${data.total.toLocaleString("th-TH")} ครั้ง`} tone={data.total > 0 ? "alert" : "ok"} />
        <Stat icon={Globe} label="จำนวน IP ที่เกี่ยวข้อง" value={`${data.top_ips.length}${data.top_ips.length >= 10 ? "+" : ""} IP`} tone={data.top_ips.length > 0 ? "alert" : "ok"} />
        <Stat icon={CircleAlert} label="ประเภทที่พบมากที่สุด" value={found[0] ? THREAT_LABELS[found[0].type] : "ไม่มี"} tone="neutral" />
        <Stat icon={KeyRound} label="IP ที่ถูกปฏิเสธสิทธิ์ซ้ำๆ" value={`${data.denied_ips.length} IP`} tone={data.denied_ips.length > 0 ? "alert" : "ok"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">แยกตามประเภท</CardTitle>
            <CardDescription>จัดประเภทจากรูปแบบของที่อยู่ที่เรียกเข้ามา</CardDescription>
          </CardHeader>
          <CardContent>
            {found.length === 0 ? (
              <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                <CircleCheck className="size-4 text-success-bright" aria-hidden="true" />
                ไม่พบในช่วงเวลานี้
              </p>
            ) : (
              <ul className="grid gap-3">
                {found.map((item) => (
                  <li key={item.type} className="grid gap-1.5">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium">{THREAT_LABELS[item.type]}</span>
                      <span className="text-muted-foreground tabular-nums">{item.count.toLocaleString("th-TH")} ครั้ง</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-destructive" style={{ width: `${Math.max(3, (item.count / max_type) * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">ย้อนหลัง {data.daily.length} วัน</CardTitle>
            <CardDescription>จำนวนคำขอที่น่าสงสัยต่อวัน</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="flex h-28 items-end gap-1.5" aria-label="จำนวนคำขอที่น่าสงสัยต่อวัน">
              {data.daily.map((day) => (
                <li key={day.date} title={`${formatDate(day.date)}: ${day.count} ครั้ง`} className="flex h-full flex-1 flex-col justify-end">
                  <span className={cn("block rounded-t-[4px]", day.count > 0 ? "bg-destructive" : "bg-muted")} style={{ height: day.count > 0 ? `${Math.max(8, (day.count / max_day) * 100)}%` : "4px" }} />
                  <span className="sr-only">
                    {formatDate(day.date)}: {day.count} ครั้ง
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-2 flex justify-between text-xs text-muted-foreground">
              <span>{data.daily[0] ? formatDate(data.daily[0].date) : ""}</span>
              <span>วันนี้</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">IP ที่ส่งคำขอน่าสงสัยมากที่สุด</CardTitle>
            <CardDescription>ถ้าเป็น IP เดิมซ้ำหลายวัน ควรบล็อกที่ไฟร์วอลล์หรือผู้ให้บริการเครือข่าย</CardDescription>
          </CardHeader>
          <CardContent>
            {data.top_ips.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">ไม่มี</p>
            ) : (
              <ul className="grid gap-2">
                {data.top_ips.map((item) => (
                  <li key={item.ip} className="grid gap-2 rounded-xl border p-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <code className="min-w-0 font-mono text-sm font-medium break-all">{item.ip}</code>
                      <span className="shrink-0 text-sm font-medium tabular-nums">{item.count.toLocaleString("th-TH")} ครั้ง</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {item.types.map((type) => (
                        <Badge key={type} variant="destructive">
                          {THREAT_LABELS[type]}
                        </Badge>
                      ))}
                      <span className="ml-auto text-xs text-muted-foreground">ล่าสุด {formatDateTime(item.last_at)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">IP ที่ถูกปฏิเสธสิทธิ์ซ้ำๆ</CardTitle>
            <CardDescription>ได้ผล 401 หรือ 403 ตั้งแต่ 10 ครั้งขึ้นไป อาจเป็นการลองเข้าถึงโดยไม่มีสิทธิ์ หรือเซสชันของผู้ใช้หมดอายุค้างอยู่</CardDescription>
          </CardHeader>
          <CardContent>
            {data.denied_ips.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">ไม่มี</p>
            ) : (
              <ul className="grid gap-2">
                {data.denied_ips.map((item) => (
                  <li key={item.ip} className="grid gap-1 rounded-xl border p-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <code className="min-w-0 font-mono text-sm font-medium break-all">{item.ip}</code>
                      <span className="shrink-0 text-sm font-medium tabular-nums">{item.count.toLocaleString("th-TH")} ครั้ง</span>
                    </div>
                    <span className="text-xs text-muted-foreground">ล่าสุด {formatDateTime(item.last_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">รายการคำขอที่น่าสงสัย</CardTitle>
          <CardDescription>ใหม่อยู่บน ข้อความสีเทาคือสิ่งที่ผู้เรียกส่งมา</CardDescription>
        </CardHeader>
        <CardContent>
          <RequestLogTable key={version} filter="threats" locked />
        </CardContent>
      </Card>

      <Alert variant="info">
        <Info aria-hidden="true" />
        <AlertTitle>หน้านี้ตรวจพบและบันทึก ไม่ได้บล็อกให้</AlertTitle>
        <AlertDescription>
          เห็นเฉพาะคำขอที่มาถึงเซิร์ฟเวอร์ของระบบนี้ และตรวจจากรูปแบบของที่อยู่เท่านั้น ไม่ได้ตรวจเนื้อหาที่ส่งมา คำขอปกติบางรายการอาจถูกจัดว่าน่าสงสัย และการโจมตีบางแบบอาจไม่ถูกตรวจพบ
          การป้องกันจริงต้องทำที่ไฟร์วอลล์หรือบริการป้องกันหน้าเซิร์ฟเวอร์
        </AlertDescription>
      </Alert>
    </div>
  );
}
