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
  Database,
  FlaskConical,
  Globe,
  IdCard,
  KeyRound,
  Link2,
  Fingerprint,
  Layers,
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
import {
  DATA_LEVEL_LABELS,
  EXT_ALWAYS_FIELDS,
  EXT_DATASET_LABELS,
  EXT_FIELD_TIER_LABELS,
  EXT_FIELD_TIERS,
  datasetHasFields,
  extFieldGroup,
  highestTier,
  isSsoErrorCode,
  type ExtFieldTier,
  type ProblemDetails,
  type SsoCheckResult,
  type SsoCheckStatus,
  type SsoDataApiCheck,
  type SsoErrorCode,
  type SsoGrant,
  type SsoSettings,
} from "@pcshs/shared";
import { useAccess } from "@/components/dashboard/access-provider";
import { FADE_IN, Loading, Spinner } from "@/components/spinner";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ApiResult } from "@/lib/api-client";
import { CENTRAL_NAME } from "@/lib/app-info";
import { formatDateTime } from "@/lib/format";
import { currentPath, loginPagePath } from "@/lib/login-links";
import { checkDataApiConnection, checkSsoConnection, fetchSsoSettings } from "@/lib/settings-client";

/**
 * หน้าตั้งค่า Callback (SSO): เห็นเฉพาะผู้จัดการระบบ (สิทธิ์ system_admin)
 * แสดงค่าที่ต้องตรงกับเมนู "SSO และ API Access" ของ PCSHS Data Center ตรวจการเชื่อมต่อ (เข้าสู่ระบบ และ API ข้อมูล) และบอกวิธีแก้
 * ค่ามาจาก .env ของเซิร์ฟเวอร์ แก้จากหน้านี้ไม่ได้ (ถ้าแก้ผิด จะไม่มีใครเข้าสู่ระบบได้ รวมถึงผู้ดูแลเอง)
 */

/** เมนูของ Data Center ที่ผู้พัฒนาระบบนี้ตั้ง callback และสร้าง secret เอง */
const ACCESS_MENU = "SSO และ API Access";

function problemMessage(problem: ProblemDetails | null): string {
  if (!problem) return "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่";
  if (problem.code === "too_many_attempts") return "ตรวจถี่เกินไป กรุณารอสักครู่แล้วลองใหม่ (ทุกครั้งที่ตรวจจะส่งคำขอไปที่ระบบกลางจริง ตรวจได้ 10 ครั้งใน 15 นาที)";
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
    data: "บทบาทจากทะเบียนของระบบกลาง (นักเรียน หรือบุคลากรพร้อมสายครูหรือเจ้าหน้าที่)",
    fields: "roles: student · personnel · teacher · staff",
    uses: ["ให้สิทธิ์เมนูตามบทบาทได้จากหน้า \"สิทธิ์การเข้าถึงเมนู\"", "แสดงป้ายบทบาท และปรับเนื้อหาหน้าให้เหมาะกับบทบาท คนที่ยังไม่อยู่ในทะเบียนได้รายการว่าง"],
  },
  permissions: {
    icon: LockKeyhole,
    data: "สิทธิ์รายระบบงาน (เผื่อไว้ ตอนนี้ระบบกลางส่งค่าว่าง)",
    fields: "permissions",
    uses: ["ตอนนี้สิทธิ์ในแอปนี้ตั้งที่หน้า \"สิทธิ์การเข้าถึงเมนู\" และ \"กำหนดผู้ดูแล\"", "API ตรวจสิทธิ์ทุกคำขอก่อนอ่านหรือแก้ข้อมูล"],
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

/**
 * หนึ่งแถวของค่าที่ตั้งไว้: ไอคอน ชื่อ ชื่อตัวแปรใน .env ที่ต้องแก้ และค่า
 * align_top: ค่าที่สูงหลายบรรทัด ให้ชื่อชิดบนตรงกับไอคอน (ไม่ลอยกลางแถว)
 */
function SettingRow({ icon: Icon, label, env_name, align_top = false, children }: { icon: LucideIcon; label: string; env_name?: string; align_top?: boolean; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-3.5">
      <span className={ICON_TILE}>
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <div className={cn("grid min-w-0 flex-1 gap-1.5 sm:grid-cols-[13rem_1fr] sm:gap-4", align_top ? "pt-2 sm:items-start" : "sm:items-center")}>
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
    detail: `ผู้พัฒนาระบบนี้ตั้ง callback เองที่เมนู "${ACCESS_MENU}" ของ ${CENTRAL_NAME} ต้องมีค่าด้านบนตรงทั้งโปรโตคอล พอร์ต และ path (ตั้งได้หลายรายการ) อย่าลบ callback ที่เครื่องอื่นยังใช้อยู่`,
  },
  {
    title: "ย้ายที่อยู่ของแอป",
    detail:
      `เพิ่ม callback ใหม่ในเมนู "${ACCESS_MENU}" ก่อน แล้วจึงแก้ CORE_OIDC_REDIRECT_URI, CORS_ORIGIN และ NEXT_PUBLIC_API_URL ใน .env ของเซิร์ฟเวอร์ แล้วรีสตาร์ท (เว็บต้อง build ใหม่) ลบ callback เก่าหลังตรวจผ่าน ผู้ใช้จะได้ไม่หลุดระหว่างเปลี่ยน`,
  },
  {
    title: "client secret รั่วหรือหาย",
    detail:
      `กด "สร้าง secret ใหม่" ที่เมนู "${ACCESS_MENU}" (ค่าเดิมใช้ไม่ได้ทันที ทั้งการเข้าสู่ระบบและ API ข้อมูล) ดาวน์โหลดไฟล์คู่มือจากหน้าต่างนั้น รัน node tools/setup/core-env.mjs "<ไฟล์>" --force บนเซิร์ฟเวอร์ แล้วรีสตาร์ท API ทันที ระหว่างนั้นผู้ใช้จะเข้าสู่ระบบไม่ได้`,
  },
  {
    title: "ชุดข้อมูล ช่องข้อมูล และโรงเรียนของข้อมูล",
    detail: `แอปนี้ดึงข้อมูลชุดไหน ช่องไหน ของโรงเรียนไหนได้ Dev ของ ${CENTRAL_NAME} เป็นผู้กำหนดใน Profile ของระบบนี้ ต้องการเพิ่มให้ติดต่อ Dev ของ ${CENTRAL_NAME} ส่วนสิทธิ์ของผู้ใช้ในแอปนี้ตั้งที่หน้า "กำหนดผู้ดูแล" และ "สิทธิ์การเข้าถึงเมนู"`,
  },
  { title: "ตรวจอีกครั้ง", detail: 'แก้แล้วกด "ตรวจการเชื่อมต่อ" และ "ตรวจการเชื่อมต่อ API ข้อมูล" อีกครั้ง' },
];

/** สาเหตุของแต่ละรหัสสำหรับผู้ดูแล (ข้อความที่ผู้ใช้เห็นบนหน้า login อยู่ที่ SSO_ERROR_MESSAGES ใน @pcshs/shared) */
const FAILURE_CAUSES: Record<SsoErrorCode, string> = {
  sso_unavailable: "ต่อบริการเข้าสู่ระบบไม่ได้ (อ่านค่าตั้งหรือแลก token ไม่สำเร็จ) ตรวจ CORE_OIDC_ISSUER และเครือข่ายของเซิร์ฟเวอร์",
  sso_expired: "คำขอหมดอายุหรือถูกใช้ไปแล้ว มักเกิดจากผู้ใช้กดย้อนกลับหรือเปิดลิงก์เดิมซ้ำ",
  sso_browser_mismatch: "กลับมาจากระบบกลางด้วยเบราว์เซอร์อื่น หรือกดเข้าสู่ระบบซ้อนหลายแท็บ",
  sso_access_denied: "ผู้ใช้กด \"ไม่อนุญาต\" ที่หน้าขออนุญาตของระบบกลาง (เห็นครั้งแรกที่เข้าระบบนี้)",
  sso_rate_limited: "บริการเข้าสู่ระบบจำกัดจำนวนครั้งชั่วคราว เพราะเข้าสู่ระบบถี่เกินไป",
  sso_failed: "สาเหตุอื่น เช่น secret ไม่ตรง (แลก token ได้ invalid_client) ดูรายละเอียดใน log ของ API และผลตรวจ API ข้อมูล",
};

/** สีป้ายของกลุ่มช่องตามความอ่อนไหว (มีชื่อระดับกำกับทุกแถว ไม่ใช้สีบอกความหมายอย่างเดียว) */
const TIER_BADGE: Record<ExtFieldTier, "secondary" | "info" | "destructive"> = { general: "secondary", contact: "info", sensitive: "destructive" };

/** กลุ่มช่องที่ได้รับของชุดข้อมูลหนึ่ง แยกแถวตามระดับความอ่อนไหว ข้อมูลอ่อนไหวเป็นสีแดงพร้อมไอคอน */
function GrantFields({ grant }: { grant: SsoGrant }) {
  if (!datasetHasFields(grant.dataset)) return <p className="text-xs text-muted-foreground">ได้ทุกช่อง</p>;
  const groups = grant.fields.flatMap((code) => {
    const group = extFieldGroup(grant.dataset, code);
    return group ? [{ code, group }] : [];
  });
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs text-muted-foreground">
        ได้เสมอ: <span className="font-mono">{EXT_ALWAYS_FIELDS.join(", ")}</span>
        {groups.length === 0 ? " (ยังไม่ได้รับกลุ่มช่องอื่น)" : null}
      </p>
      {EXT_FIELD_TIERS.map((tier) => {
        const in_tier = groups.filter((item) => item.group.tier === tier);
        if (in_tier.length === 0) return null;
        return (
          <div key={tier} className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-2">
            <span className={cn("shrink-0 text-xs sm:w-36 sm:pt-0.5", tier === "sensitive" ? "font-medium text-destructive" : "text-muted-foreground")}>
              {tier === "sensitive" ? <ShieldAlert className="mr-1 inline size-3.5 align-[-2px]" aria-hidden="true" /> : null}
              {EXT_FIELD_TIER_LABELS[tier]}
            </span>
            <ul className="flex flex-wrap gap-1.5" aria-label={`${EXT_DATASET_LABELS[grant.dataset]} ${EXT_FIELD_TIER_LABELS[tier]}`}>
              {in_tier.map(({ code, group }) => (
                <li key={code}>
                  <Badge variant={TIER_BADGE[tier]} className="h-auto py-0.5 whitespace-normal" title={group.keys.join(", ")}>
                    {group.name}
                  </Badge>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** ป้ายของการตรวจ API ข้อมูล: ผล ok แสดงชื่อระบบ โรงเรียนของข้อมูล ชุดข้อมูลและกลุ่มช่องที่ได้รับ */
function DataApiResult({ check }: { check: SsoDataApiCheck }) {
  if (check.status === "not_configured") {
    return (
      <Alert variant="warning">
        <TriangleAlert aria-hidden="true" />
        <AlertTitle>ยังไม่ได้ตั้งที่อยู่ API ข้อมูล</AlertTitle>
        <AlertDescription>
          ใส่ค่า DATA_API_URL จากไฟล์คู่มือเป็น CORE_API_URL ใน .env ของเซิร์ฟเวอร์ (หรือรัน node tools/setup/core-env.mjs กับไฟล์คู่มือ) แล้วรีสตาร์ท API
          ระหว่างนี้เข้าสู่ระบบได้ตามปกติ แต่ระบบงานที่ดึงข้อมูลจาก {CENTRAL_NAME} จะใช้ไม่ได้
        </AlertDescription>
      </Alert>
    );
  }
  if (check.status === "fail") {
    return (
      <Alert variant="destructive">
        <CircleX aria-hidden="true" />
        <AlertTitle>{check.title}</AlertTitle>
        <AlertDescription>
          <p className="mb-0! break-words">{check.detail}</p>
          <p className="mb-0! font-mono text-xs opacity-80">{check.code}</p>
        </AlertDescription>
      </Alert>
    );
  }
  const { client } = check;
  const has_sensitive = client.grants.some((grant) => highestTier(grant) === "sensitive");
  return (
    <div className="flex flex-col gap-3 rounded-xl border p-3">
      <div className="flex items-start gap-3">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", STATUS_STYLE.ok.tile)}>
          <CircleCheck className="size-[18px]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">เชื่อมต่อได้ และ secret ใช้ได้</p>
          <p className="text-sm text-muted-foreground">ตอบใน {check.elapsed_ms} ms</p>
        </div>
        <Badge variant="success">ผ่าน</Badge>
      </div>
      <dl className="divide-y border-t">
        <SettingRow icon={IdCard} label={`ชื่อระบบนี้ใน ${CENTRAL_NAME}`}>
          <span className="font-medium break-words">{client.name}</span>
        </SettingRow>
        <SettingRow icon={School} label="ข้อมูลของโรงเรียน">
          {client.school_id ? (
            <span>
              รหัสโรงเรียน <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs">{client.school_id}</code>
            </span>
          ) : (
            "ทุกโรงเรียนในกลุ่ม"
          )}
        </SettingRow>
        <SettingRow icon={Layers} label="ชุดข้อมูลและช่องที่ได้รับ" align_top>
          {client.grants.length === 0 ? (
            <span className="text-muted-foreground">ยังไม่ได้รับชุดข้อมูลใด ติดต่อ Dev ของ {CENTRAL_NAME}</span>
          ) : (
            <ul className="flex flex-col gap-3">
              {client.grants.map((grant) => (
                <li key={grant.dataset} className="flex flex-col gap-1.5">
                  <p className="font-medium">
                    {EXT_DATASET_LABELS[grant.dataset]} <span className="font-normal text-muted-foreground">· {DATA_LEVEL_LABELS[grant.level]}</span>
                  </p>
                  <GrantFields grant={grant} />
                </li>
              ))}
            </ul>
          )}
        </SettingRow>
      </dl>
      <p className="text-xs text-muted-foreground">
        ช่องที่ไม่ได้รับจะไม่มีในคำตอบเลย โค้ดของระบบงานต้องรับมือกับช่องที่ไม่มีเสมอ ต้องการช่องเพิ่มให้ขอ Dev ของ {CENTRAL_NAME}
      </p>
      {has_sensitive ? (
        <Alert variant="warning">
          <ShieldAlert aria-hidden="true" />
          <AlertTitle>ระบบนี้ได้รับข้อมูลอ่อนไหว</AlertTitle>
          <AlertDescription>
            ช่องระดับข้อมูลอ่อนไหว (เช่น เลขประจำตัวประชาชน วันเกิด สุขภาพ ครอบครัว) อยู่ภายใต้ พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล ห้ามเก็บลงฐานข้อมูลของแอปนี้ ห้าม log
            และส่งให้หน้าเว็บเฉพาะที่จำเป็นต้องแสดง ถ้าไม่ได้ใช้ ให้ขอ Dev ของ {CENTRAL_NAME} ถอนออก
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}

export function SsoSettingsPage() {
  const router = useRouter();
  const { can } = useAccess();
  const allowed = can("system_admin", "read");
  const [settings, set_settings] = useState<SsoSettings | null>(null);
  const [error, set_error] = useState<string | null>(null);
  const [check, set_check] = useState<SsoCheckResult | null>(null);
  const [check_error, set_check_error] = useState<string | null>(null);
  const [checking, set_checking] = useState(false);
  const [data_check, set_data_check] = useState<SsoDataApiCheck | null>(null);
  const [data_check_error, set_data_check_error] = useState<string | null>(null);
  const [data_checking, set_data_checking] = useState(false);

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

  async function runDataCheck() {
    set_data_checking(true);
    set_data_check_error(null);
    const result = await checkDataApiConnection();
    set_data_checking(false);
    if (handleUnauthenticated(result)) return;
    if (result.ok) set_data_check(result.data);
    else set_data_check_error(problemMessage(result.problem));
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
      <PageHeader icon={KeyRound} title="ตั้งค่า Callback (SSO)" description={<>ค่าที่ใช้เชื่อมแอปนี้กับระบบกลาง {CENTRAL_NAME} (เข้าสู่ระบบและ API ข้อมูล) และผลการเชื่อมต่อ</>}>
        <Button type="button" size="lg" animate className="cursor-pointer px-4" onClick={runCheck} disabled={checking}>
          {checking ? <Spinner /> : <RefreshCw data-icon="inline-start" />}
          {checking ? "กำลังตรวจ…" : "ตรวจการเชื่อมต่อ"}
        </Button>
      </PageHeader>

      {settings.uses_mock ? (
        <Alert variant="warning">
          <FlaskConical aria-hidden="true" />
          <AlertTitle>ตอนนี้ไม่ได้ต่อกับ {CENTRAL_NAME} ตัวจริง</AlertTitle>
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
          <CardTitle className="text-lg">ค่าที่ต้องตรงกับระบบกลาง</CardTitle>
          <CardDescription>
            Callback URL ด้านล่างต้องอยู่ในรายการ Callback ที่ตั้งไว้ในเมนู &quot;{ACCESS_MENU}&quot; ของ {CENTRAL_NAME} ทุกตัวอักษร ค่าในหน้านี้มาจากไฟล์ .env ของเซิร์ฟเวอร์ แก้จากหน้านี้ไม่ได้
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
                  ยังเป็นค่าตัวอย่าง ต้องกดสร้าง secret ที่เมนู {ACCESS_MENU}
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
            แต่ละ scope คือกลุ่มข้อมูลที่ {CENTRAL_NAME} ส่งให้แอปนี้ตอนผู้ใช้เข้าสู่ระบบ (ผู้ใช้เห็นหน้าขออนุญาตครั้งแรกที่เข้าระบบนี้) และสิ่งที่ระบบงานนำไปใช้ต่อได้
            ระบบงานที่พัฒนาต่อต้องใช้ข้อมูลชุดนี้เป็นฐาน ห้ามสร้างตารางหรือฟอร์มที่เก็บข้อมูลซ้ำกับรายการนี้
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
          <CardTitle className="text-lg">API ข้อมูลจาก {CENTRAL_NAME}</CardTitle>
          <CardDescription>
            เซิร์ฟเวอร์ของแอปนี้ดึงรายชื่อนักเรียน บุคลากร และโรงเรียน ด้วย client_id และ client secret ชุดเดียวกับการเข้าสู่ระบบ เฉพาะชุดข้อมูลและช่องข้อมูลที่ Dev ของ {CENTRAL_NAME} อนุญาต
            การตรวจนี้เรียกข้อมูลของระบบนี้ (ไม่ใช่ข้อมูลคน) จึงยืนยันได้ว่า client secret ใน .env ยังใช้ได้
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <dl className="divide-y">
            <SettingRow icon={Database} label="ที่อยู่ API ข้อมูล" env_name="CORE_API_URL">
              {settings.data_api_url ? (
                <code className="font-mono text-xs break-all">{settings.data_api_url}</code>
              ) : (
                <Badge variant="warning">
                  <TriangleAlert />
                  ยังไม่ได้ตั้ง
                </Badge>
              )}
            </SettingRow>
          </dl>
          {data_check_error ? (
            <Alert variant="destructive">
              <CircleAlert aria-hidden="true" />
              <AlertTitle>ตรวจไม่สำเร็จ</AlertTitle>
              <AlertDescription>{data_check_error}</AlertDescription>
            </Alert>
          ) : null}
          {data_check ? <DataApiResult check={data_check} /> : null}
        </CardContent>
        {/* วันเวลาที่ตรวจอยู่ท้ายการ์ด ไม่ใช้ CardAction เพราะหัวการ์ดจะแบ่งสองคอลัมน์จนชื่อการ์ดถูกบีบบนมือถือ */}
        <CardFooter className="flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-center text-xs text-muted-foreground sm:text-left">
            {data_check ? `ตรวจเมื่อ ${formatDateTime(data_check.checked_at)}` : "ยังไม่ได้ตรวจ ผลจะแสดงด้านบน"}
          </span>
          <Button type="button" variant="outline" animate className="w-full cursor-pointer sm:w-auto" onClick={runDataCheck} disabled={data_checking}>
            {data_checking ? <Spinner /> : <Database data-icon="inline-start" />}
            {data_checking ? "กำลังตรวจ…" : "ตรวจการเชื่อมต่อ API ข้อมูล"}
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">วิธีแก้ค่า</CardTitle>
          <CardDescription>ทำร่วมกับผู้ดูแลเซิร์ฟเวอร์ของแอปนี้ และ Dev ของระบบกลาง</CardDescription>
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
