"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CircleAlert,
  CircleCheck,
  CircleMinus,
  CircleX,
  Copy,
  FlaskConical,
  Globe,
  IdCard,
  KeyRound,
  Link2,
  Fingerprint,
  ListChecks,
  LockKeyhole,
  LogIn,
  Mail,
  RefreshCw,
  School,
  Server,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { isSsoErrorCode, type ProblemDetails, type SsoErrorCode, type SsoCheckResult, type SsoCheckStatus, type SsoSettings } from "@pcshs/shared";
import { useAccess } from "@/components/dashboard/access-provider";
import { FADE_IN, Loading, Spinner } from "@/components/spinner";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ApiResult } from "@/lib/api-client";
import { CENTRAL_NAME } from "@/lib/app-info";
import { formatDateTime } from "@/lib/format";
import { currentPath, loginPagePath } from "@/lib/login-links";
import { checkSsoConnection, fetchSsoSettings } from "@/lib/settings-client";

/**
 * หน้าตั้งค่า Callback (SSO): เห็นเฉพาะผู้จัดการระบบ (สิทธิ์ system_admin)
 * แสดงค่าที่ต้องลงทะเบียนในหน้าระบบย่อยของระบบกลาง ตรวจการเชื่อมต่อ และบอกวิธีแก้
 * ค่ามาจาก .env ของเซิร์ฟเวอร์ แก้จากหน้านี้ไม่ได้ (ถ้าแก้ผิด จะไม่มีใครเข้าสู่ระบบได้ รวมถึงผู้ดูแลเอง)
 */

function problemMessage(problem: ProblemDetails | null): string {
  if (!problem) return "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่";
  if (problem.code === "too_many_attempts") return "ตรวจถี่เกินไป กรุณารอสักครู่แล้วลองใหม่ (ทุกครั้งที่ตรวจจะส่งคำขอไปที่ระบบกลางจริง)";
  if (problem.code === "forbidden") return "บัญชีนี้ไม่มีสิทธิ์ดูหน้าตั้งค่า (เฉพาะผู้จัดการระบบ)";
  return problem.detail ?? problem.title;
}

const STATUS_STYLE: Record<SsoCheckStatus, { icon: LucideIcon; tile: string; badge: "success" | "warning" | "destructive" | "outline"; label: string }> = {
  ok: { icon: CircleCheck, tile: "bg-success-bright/18 text-success-bright", badge: "success", label: "ผ่าน" },
  warn: { icon: TriangleAlert, tile: "bg-warning/14 text-warning", badge: "warning", label: "ควรตรวจ" },
  fail: { icon: CircleX, tile: "bg-destructive/10 text-destructive", badge: "destructive", label: "ไม่ผ่าน" },
  skipped: { icon: CircleMinus, tile: "bg-muted text-muted-foreground", badge: "outline", label: "ข้าม" },
};

/**
 * คำอธิบายของแต่ละ scope: ได้ข้อมูลอะไร (ชื่อ field ใน session ของแอปนี้) และระบบงานนำไปใช้ต่อได้อย่างไร
 * เพิ่ม scope ใหม่ใน SSO_SCOPES (apps/api) แล้วให้เพิ่มคำอธิบายที่นี่ด้วย
 */
const SCOPE_INFO: Record<string, { icon: LucideIcon; data: string; fields: string; uses: string[] }> = {
  openid: {
    icon: Fingerprint,
    data: "รหัสผู้ใช้ที่ไม่ซ้ำและไม่เปลี่ยน",
    fields: "sub",
    uses: ["ผูกบัญชีในแอปนี้กับบัญชีของระบบกลาง (คนเดิมเข้ากี่ครั้งก็เป็นบัญชีเดิม)", "ใช้อ้างอิงเจ้าของข้อมูล เช่น ผู้สร้างหรือผู้แก้ไขรายการ"],
  },
  profile: {
    icon: UserRound,
    data: "ชื่อที่แสดง ชื่อจริง และนามสกุล",
    fields: "name · given_name · family_name",
    uses: ["แสดงชื่อผู้ใช้บนหน้าเว็บและในรายการ (เช่น ชื่อผู้สร้าง)", "ใส่ชื่อในเอกสารหรือรายงานที่ระบบงานออกให้"],
  },
  email: {
    icon: Mail,
    data: "อีเมลของผู้ใช้",
    fields: "email",
    uses: ["ติดต่อหรือส่งการแจ้งเตือนถึงผู้ใช้", "ใช้ค้นหาและยืนยันตัวบุคคลเมื่อผู้ใช้แจ้งปัญหา"],
  },
  school: {
    icon: School,
    data: "โรงเรียนที่ผู้ใช้สังกัด",
    fields: "school_id · school_code · school_name",
    uses: ["แยกข้อมูลตามโรงเรียน ผู้ใช้เห็นและแก้ได้เฉพาะข้อมูลของโรงเรียนตัวเอง", "แสดงชื่อโรงเรียน และสรุปรายงานรายโรงเรียน"],
  },
  roles: {
    icon: ShieldCheck,
    data: "บทบาทของผู้ใช้ในระบบกลาง",
    fields: "roles",
    uses: ["ให้สิทธิ์เพิ่มตามบทบาท เช่น ผู้ดูแลโรงเรียนแก้หน้าเกี่ยวกับได้", "แสดงป้ายบทบาท และปรับเนื้อหาหน้าให้เหมาะกับบทบาท"],
  },
  permissions: {
    icon: LockKeyhole,
    data: "สิทธิ์รายระบบงาน (ดู เพิ่ม แก้ไข ลบ)",
    fields: "permissions",
    uses: ["แสดงหรือซ่อนเมนูและปุ่มตามสิทธิ์ของแต่ละคน", "API ตรวจสิทธิ์ทุกคำขอก่อนอ่านหรือแก้ข้อมูล"],
  },
};

const ICON_TILE = "grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary";

function CopyButton({ value, label }: { value: string; label: string }) {
  const [state, set_state] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      set_state("copied");
    } catch {
      set_state("failed");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => set_state("idle"), 2000);
  }

  return (
    <Button type="button" variant="outline" size="sm" className="cursor-pointer" onClick={copy} aria-label={`คัดลอก ${label}`}>
      {state === "copied" ? <Check /> : <Copy />}
      {state === "copied" ? "คัดลอกแล้ว" : state === "failed" ? "คัดลอกไม่ได้" : "คัดลอก"}
    </Button>
  );
}

/** หนึ่งแถวของค่าที่ตั้งไว้: ไอคอน ชื่อ ชื่อตัวแปรใน .env ที่ต้องแก้ และค่า */
function SettingRow({ icon: Icon, label, env_name, children }: { icon: LucideIcon; label: string; env_name?: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-3.5">
      <span className={ICON_TILE}>
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <div className="grid min-w-0 flex-1 gap-1.5 sm:grid-cols-[13rem_1fr] sm:items-center sm:gap-4">
        <dt className="text-sm font-medium">
          {label}
          {env_name ? <span className="block font-mono text-[0.6875rem] font-normal text-muted-foreground">{env_name}</span> : null}
        </dt>
        <dd className="min-w-0 text-sm">{children}</dd>
      </div>
    </div>
  );
}

function CopyableValue({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="rounded-md bg-muted px-2 py-1 font-mono text-xs break-all">{value}</code>
      <CopyButton value={value} label={label} />
    </div>
  );
}

/** การ์ดสรุปด้านบน: ไอคอน หัวข้อ ค่า และป้ายสถานะ */
function SummaryCard({ icon: Icon, label, value, tone = "primary", children }: { icon: LucideIcon; label: string; value: string; tone?: "primary" | "success" | "warning" | "destructive"; children?: ReactNode }) {
  const tile = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success-bright/18 text-success-bright",
    warning: "bg-warning/14 text-warning",
    destructive: "bg-destructive/10 text-destructive",
  }[tone];
  return (
    <Card size="sm">
      <CardContent className="flex items-center gap-3">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", tile)}>
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="truncate font-semibold">{value}</p>
          {children}
        </div>
      </CardContent>
    </Card>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

const HOW_TO_STEPS: Array<{ title: string; detail: string }> = [
  {
    title: "Callback URL ต้องตรงทุกตัวอักษร",
    detail: `ในหน้า "ระบบย่อย (SSO)" ของ ${CENTRAL_NAME} ช่อง Callback URL ต้องมีค่าด้านบนตรงทั้งโปรโตคอล พอร์ต และ path เพิ่มได้หลายรายการด้วยปุ่ม "+ เพิ่ม callback" อย่าลบ callback ที่ระบบอื่นยังใช้อยู่`,
  },
  {
    title: "ย้ายที่อยู่ของแอป",
    detail:
      "เพิ่ม callback ใหม่ในระบบกลางก่อน แล้วจึงแก้ CORE_OIDC_REDIRECT_URI, CORS_ORIGIN และ NEXT_PUBLIC_API_URL ใน .env ของเซิร์ฟเวอร์ แล้วรีสตาร์ท (เว็บต้อง build ใหม่) ลบ callback เก่าหลังตรวจผ่าน ผู้ใช้จะได้ไม่หลุดระหว่างเปลี่ยน",
  },
  {
    title: "client secret รั่ว",
    detail:
      "สร้าง secret ใหม่ในหน้าระบบย่อย (ค่าเดิมใช้ไม่ได้ทันที) แล้วแก้ CORE_OIDC_CLIENT_SECRET ใน .env และรีสตาร์ท API ทันที ระหว่างนั้นผู้ใช้จะเข้าสู่ระบบไม่ได้",
  },
  { title: "บทบาทและสิทธิ์", detail: "บทบาทที่เข้าแอปได้และสิทธิ์ของระบบงานที่ส่งมา ตั้งในหน้าระบบย่อยเดียวกัน มีผลเมื่อผู้ใช้เข้าสู่ระบบใหม่" },
  { title: "ตรวจอีกครั้ง", detail: 'แก้แล้วกด "ตรวจการเชื่อมต่อ" อีกครั้ง' },
];

/** สาเหตุของแต่ละรหัสสำหรับผู้ดูแล (ข้อความที่ผู้ใช้เห็นบนหน้า login อยู่ที่ SSO_ERROR_MESSAGES ใน @pcshs/shared) */
const FAILURE_CAUSES: Record<SsoErrorCode, string> = {
  sso_unavailable: "ต่อระบบกลางไม่ได้ (อ่านค่าตั้งหรือแลก token ไม่สำเร็จ) ตรวจ CORE_OIDC_ISSUER และเครือข่ายของเซิร์ฟเวอร์",
  sso_expired: "คำขอหมดอายุหรือถูกใช้ไปแล้ว มักเกิดจากผู้ใช้กดย้อนกลับหรือเปิดลิงก์เดิมซ้ำ",
  sso_browser_mismatch: "กลับมาจากระบบกลางด้วยเบราว์เซอร์อื่น หรือกดเข้าสู่ระบบซ้อนหลายแท็บ",
  sso_access_denied: "ระบบกลางไม่อนุญาตบัญชีนั้น (บทบาทไม่อยู่ในรายการที่ให้เข้า) หรือผู้ใช้กดไม่อนุญาต",
  sso_rate_limited: "ระบบกลางจำกัดจำนวนครั้งชั่วคราว เพราะเข้าสู่ระบบถี่เกินไป",
  sso_failed: "สาเหตุอื่น ดูรายละเอียดใน log ของ API",
};

export function SsoSettingsPage() {
  const router = useRouter();
  const { can } = useAccess();
  const allowed = can("system_admin", "read");
  const [settings, set_settings] = useState<SsoSettings | null>(null);
  const [error, set_error] = useState<string | null>(null);
  const [check, set_check] = useState<SsoCheckResult | null>(null);
  const [check_error, set_check_error] = useState<string | null>(null);
  const [checking, set_checking] = useState(false);

  /** เซสชันหมด: พาไปหน้า login แล้วกลับมาหน้านี้ คืน true เมื่อจัดการแล้ว */
  const handleUnauthenticated = useCallback(
    (result: ApiResult<unknown>) => {
      if (result.ok || !result.unauthenticated) return false;
      router.replace(loginPagePath(currentPath()));
      return true;
    },
    [router],
  );

  const load = useCallback(async () => {
    const result = await fetchSsoSettings();
    if (handleUnauthenticated(result)) return;
    if (result.ok) {
      set_settings(result.data);
      set_error(null);
    } else {
      set_error(problemMessage(result.problem));
    }
  }, [handleUnauthenticated]);

  useEffect(() => {
    if (allowed) void load();
  }, [allowed, load]);

  async function runCheck() {
    set_checking(true);
    set_check_error(null);
    const result = await checkSsoConnection();
    set_checking(false);
    if (handleUnauthenticated(result)) return;
    if (result.ok) {
      set_check(result.data);
      void load(); // สถิติการเข้าสู่ระบบอาจเปลี่ยนแล้ว
    } else {
      set_check_error(problemMessage(result.problem));
    }
  }

  if (!allowed) {
    return (
      <Alert variant="warning">
        <CircleAlert aria-hidden="true" />
        <AlertTitle>ไม่มีสิทธิ์ดูหน้านี้</AlertTitle>
        <AlertDescription>หน้าตั้งค่า Callback เปิดให้เฉพาะผู้จัดการระบบ ถ้าต้องใช้ ให้ติดต่อเจ้าของระบบ</AlertDescription>
      </Alert>
    );
  }
  if (error) {
    return (
      <Alert variant="destructive">
        <CircleAlert aria-hidden="true" />
        <AlertTitle>โหลดค่าตั้งไม่ได้</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }
  if (!settings) {
    return (
      <Loading message="กำลังโหลดค่าตั้ง" detail="อ่านค่าการเชื่อมต่อจากเซิร์ฟเวอร์" />
    );
  }

  const failures_total = settings.logins.failures.reduce((sum, row) => sum + row.count, 0);
  const secret_ready = settings.client_secret === "configured";

  return (
    <div className={cn("flex w-full flex-col gap-4", FADE_IN)}>
      <PageHeader icon={KeyRound} title="ตั้งค่า Callback (SSO)" description={<>ค่าที่ใช้เชื่อมแอปนี้กับระบบกลาง {CENTRAL_NAME} และผลการเชื่อมต่อ</>}>
        <Button type="button" size="lg" animate className="cursor-pointer px-4" onClick={runCheck} disabled={checking}>
          {checking ? <Spinner /> : <RefreshCw data-icon="inline-start" />}
          {checking ? "กำลังตรวจ…" : "ตรวจการเชื่อมต่อ"}
        </Button>
      </PageHeader>

      {settings.uses_mock ? (
        <Alert variant="warning">
          <FlaskConical aria-hidden="true" />
          <AlertTitle>ตอนนี้ไม่ได้ต่อกับ PCSHS-Core จริง</AlertTitle>
          <AlertDescription>
            CORE_OIDC_ISSUER ชี้ไปที่เครื่องนี้เอง ใช้ได้เฉพาะตอนพัฒนา
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard icon={Server} label="ระบบกลาง" value={hostOf(settings.issuer)} tone={settings.uses_mock ? "warning" : "primary"} />
        <SummaryCard icon={KeyRound} label="Client secret" value={secret_ready ? "ตั้งค่าแล้ว" : "ค่าตัวอย่าง"} tone={secret_ready ? "success" : "warning"} />
        <SummaryCard
          icon={LogIn}
          label="เข้าสู่ระบบสำเร็จล่าสุด"
          value={settings.logins.last_success_at ? formatDateTime(settings.logins.last_success_at) : "ยังไม่มี"}
          tone={settings.logins.last_success_at ? "success" : "primary"}
        />
        <SummaryCard
          icon={ShieldAlert}
          label={`ล้มเหลวใน ${settings.logins.window_hours} ชั่วโมง`}
          value={failures_total === 0 ? "ไม่มี" : `${failures_total} ครั้ง`}
          tone={failures_total === 0 ? "success" : "destructive"}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">ค่าที่ลงทะเบียนในระบบกลาง</CardTitle>
          <CardDescription>
            ใส่ค่าเหล่านี้ในหน้า &quot;ระบบย่อย (SSO)&quot; ของ {CENTRAL_NAME} ให้ตรงทุกตัวอักษร ค่ามาจากไฟล์ .env ของเซิร์ฟเวอร์ แก้จากหน้านี้ไม่ได้
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {/* Callback URL เป็นค่าที่ผิดบ่อยที่สุด จึงแยกเป็นกล่องเด่น */}
          <div className="rounded-xl border border-primary/25 bg-primary/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Link2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <p className="text-sm font-medium">
                  Callback URL (redirect_uri)
                  <span className="block font-mono text-[0.6875rem] font-normal text-muted-foreground">CORE_OIDC_REDIRECT_URI</span>
                </p>
              </div>
              <CopyButton value={settings.redirect_uri} label="Callback URL" />
            </div>
            <code className="mt-2 block font-mono text-[0.8125rem] font-semibold break-all sm:text-[0.9375rem] text-primary">{settings.redirect_uri}</code>
            {settings.redirect_uri.startsWith("http://") ? (
              <p className="mt-1.5 text-xs text-muted-foreground">ใช้ http ได้เฉพาะ localhost ตอนพัฒนา ระบบจริงต้องเป็น https</p>
            ) : null}
          </div>
          <dl className="divide-y">
            <SettingRow icon={IdCard} label="Client ID" env_name="CORE_OIDC_CLIENT_ID">
              <CopyableValue value={settings.client_id} label="Client ID" />
            </SettingRow>
            <SettingRow icon={KeyRound} label="Client secret" env_name="CORE_OIDC_CLIENT_SECRET">
              {secret_ready ? (
                <Badge variant="success">
                  <CircleCheck />
                  ตั้งค่าแล้ว (ไม่แสดงค่า)
                </Badge>
              ) : (
                <Badge variant="warning" className="h-auto py-0.5 text-left whitespace-normal">
                  <TriangleAlert />
                  ยังเป็นค่าตัวอย่าง ต้องใส่ค่าจริงจากระบบกลาง
                </Badge>
              )}
            </SettingRow>
            <SettingRow icon={Server} label="ระบบกลาง (issuer)" env_name="CORE_OIDC_ISSUER">
              <code className="font-mono text-xs break-all">{settings.issuer}</code>
            </SettingRow>
            <SettingRow icon={Globe} label="เว็บที่พากลับหลังเข้าสู่ระบบ" env_name="CORS_ORIGIN">
              <code className="font-mono text-xs break-all">{settings.web_origin}</code>
            </SettingRow>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">ข้อมูลที่ขอจากระบบกลาง (scope)</CardTitle>
          <CardDescription>
            แต่ละ scope คือกลุ่มข้อมูลที่ {CENTRAL_NAME} ส่งให้แอปนี้ตอนผู้ใช้เข้าสู่ระบบ และสิ่งที่ระบบงานนำไปใช้ต่อได้ ระบบงานที่พัฒนาต่อต้องใช้ข้อมูลชุดนี้เป็นฐาน
            ห้ามสร้างตารางหรือฟอร์มที่เก็บข้อมูลซ้ำกับรายการนี้
          </CardDescription>
          <CardAction className="self-center">
            <Badge variant="secondary" className="tabular-nums">
              {settings.scopes.length} scope
            </Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          {/* จอโทรศัพท์: แต่ละ scope เป็นการ์ด (โหมดการ์ดของ Table) */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-36">Scope</TableHead>
                <TableHead className="w-[30%]">ข้อมูลที่ได้</TableHead>
                <TableHead>นำไปใช้ต่อได้</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {settings.scopes.map((scope) => {
                const info = SCOPE_INFO[scope];
                const Icon = info?.icon ?? ListChecks;
                return (
                  <TableRow key={scope}>
                    <TableCell className="align-top">
                      <span className="flex items-center gap-2.5">
                        <span className={cn(ICON_TILE, "size-8 rounded-lg")}>
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <code className="font-mono text-xs font-semibold">{scope}</code>
                      </span>
                    </TableCell>
                    <TableCell label="ข้อมูลที่ได้" className="align-top whitespace-normal max-sm:col-span-2">
                      {info ? (
                        <>
                          <p className="font-medium">{info.data}</p>
                          <p className="font-mono text-[0.6875rem] break-words text-muted-foreground">{info.fields}</p>
                        </>
                      ) : (
                        <span className="text-muted-foreground">ไม่มีคำอธิบาย</span>
                      )}
                    </TableCell>
                    <TableCell label="นำไปใช้ต่อได้" className="align-top whitespace-normal max-sm:col-span-2">
                      {info ? (
                        <ul className="flex list-disc flex-col gap-0.5 pl-4 text-muted-foreground marker:text-primary/60">
                          {info.uses.map((use) => (
                            <li key={use}>{use}</li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">ผลการตรวจการเชื่อมต่อ</CardTitle>
            <CardDescription>ถามระบบกลางว่ายังรับ client และ callback นี้อยู่ไหม (ไม่ได้เข้าสู่ระบบจริง)</CardDescription>
            {check ? (
              <CardAction className="self-center text-xs text-muted-foreground">ตรวจเมื่อ {formatDateTime(check.checked_at)}</CardAction>
            ) : null}
          </CardHeader>
          <CardContent>
            {check_error ? (
              <Alert variant="destructive">
                <CircleAlert aria-hidden="true" />
                <AlertTitle>ตรวจไม่สำเร็จ</AlertTitle>
                <AlertDescription>{check_error}</AlertDescription>
              </Alert>
            ) : null}
            {!check && !check_error ? (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-4 py-8 text-center">
                <span className={cn(ICON_TILE, "size-11")}>
                  <RefreshCw className="size-5" aria-hidden="true" />
                </span>
                <p className="text-sm text-muted-foreground">ยังไม่ได้ตรวจ กดปุ่ม &quot;ตรวจการเชื่อมต่อ&quot; ด้านบน</p>
              </div>
            ) : null}
            {check ? (
              <ul className="flex flex-col gap-2">
                {check.items.map((item) => {
                  const style = STATUS_STYLE[item.status];
                  const Icon = style.icon;
                  return (
                    <li key={item.key} className="flex items-start gap-3 rounded-xl border p-3">
                      <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", style.tile)}>
                        <Icon className="size-[18px]" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{item.title}</p>
                        <p className="text-sm break-words text-muted-foreground">{item.detail}</p>
                      </div>
                      <Badge variant={style.badge}>{style.label}</Badge>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">การเข้าสู่ระบบผ่านระบบกลาง</CardTitle>
            <CardDescription>จำนวนรวมของทุกคนในแอปนี้ ไม่แสดงรายบุคคล</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 text-sm">
            <div className="flex items-start gap-3">
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", settings.logins.last_success_at ? "bg-success-bright/18 text-success-bright" : "bg-muted text-muted-foreground")}>
                <CircleCheck className="size-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">สำเร็จครั้งล่าสุด</p>
                <p className="font-medium">{settings.logins.last_success_at ? formatDateTime(settings.logins.last_success_at) : "ยังไม่มี"}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  สำเร็จ = แลก code กับระบบกลางด้วย client secret ผ่าน แปลว่า client secret ถูกต้อง ณ เวลานั้น
                </p>
              </div>
            </div>
            <div className="border-t pt-4">
              <p className="text-xs text-muted-foreground">
                ล้มเหลวใน {settings.logins.window_hours} ชั่วโมงที่ผ่านมา
              </p>
              {failures_total === 0 ? (
                <p className="font-medium">ไม่มี</p>
              ) : (
                <ul className="mt-2 flex flex-col gap-2">
                  {settings.logins.failures.map((row) => (
                    <li key={row.code} className="flex items-start justify-between gap-3 rounded-xl border p-3">
                      <span className="min-w-0">
                        <span className="font-mono text-xs font-medium">{row.code}</span>
                        {isSsoErrorCode(row.code) ? <span className="block text-xs text-muted-foreground">{FAILURE_CAUSES[row.code]}</span> : null}
                      </span>
                      <Badge variant="destructive" className="shrink-0 tabular-nums">
                        {row.count} ครั้ง
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">วิธีแก้ค่า</CardTitle>
          <CardDescription>ทำร่วมกับผู้ดูแลเซิร์ฟเวอร์ของแอปนี้ และผู้ดูแลระบบกลาง</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="flex flex-col gap-3 text-sm">
            {HOW_TO_STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground tabular-nums">
                  {index + 1}
                </span>
                <div className="min-w-0 pt-0.5">
                  <p className="font-medium">{step.title}</p>
                  <p className="text-muted-foreground">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
