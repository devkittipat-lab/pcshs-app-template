"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Building2, CircleCheck, ExternalLink, GitCommitHorizontal, History, Link2, Mail, MessageCircle, Pencil, Phone, RotateCcw, Tag, UserRound, Users } from "@/components/ui/icons";
import type { AboutInfo, AboutResponse } from "@pcshs/shared";
import { useAccess } from "@/components/dashboard/access-provider";
import { PageHero } from "@/components/page-hero";
import { Loading } from "@/components/spinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DEFAULT_ABOUT } from "@/lib/about";
import { fetchAbout, resetAbout, saveAbout } from "@/lib/about-client";
import { alert } from "@/lib/alert";
import { APP_NAME, APP_VERSION, CENTRAL_NAME, COMMIT_SHA } from "@/lib/app-info";
import { formatDate, formatDateTime } from "@/lib/format";
import { currentPath, loginPagePath } from "@/lib/login-links";
import { AboutEditor } from "./about-editor";

/**
 * หน้า "เกี่ยวกับ": รายละเอียดของระบบงานนี้ ทุกคนที่เข้าสู่ระบบเปิดได้
 * เนื้อหามาจาก GET /about (ตาราง public.app_about) ยังไม่เคยบันทึก = ค่าเริ่มต้นจาก src/lib/about.ts ช่องที่เว้นว่างไม่แสดง
 * ผู้มีสิทธิ์ app_settings: update เห็นปุ่ม "แก้ไข" และ "คืนค่าเริ่มต้น" (API ตรวจสิทธิ์ซ้ำเสมอ)
 */
export function AboutPage() {
  const router = useRouter();
  const { can } = useAccess();
  const [data, set_data] = useState<AboutResponse | null>(null);
  const [error, set_error] = useState<string | null>(null);
  const [editing, set_editing] = useState(false);

  const toLogin = useCallback(() => router.replace(loginPagePath(currentPath())), [router]);

  const load = useCallback(async () => {
    const result = await fetchAbout();
    if (!result.ok && result.unauthenticated) return toLogin();
    if (result.ok) {
      set_data(result.data);
      set_error(null);
    } else {
      set_error(result.problem?.detail ?? result.problem?.title ?? "โหลดข้อมูลไม่สำเร็จ");
    }
  }, [toLogin]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(content: AboutInfo): Promise<string | null> {
    const result = await saveAbout(content);
    if (!result.ok && result.unauthenticated) {
      toLogin();
      return "เซสชันหมดอายุ";
    }
    if (!result.ok) return result.problem?.detail ?? result.problem?.title ?? "บันทึกไม่สำเร็จ";
    set_data(result.data);
    set_editing(false);
    alert.success("บันทึกหน้าเกี่ยวกับแล้ว");
    return null;
  }

  async function reset() {
    const ok = await alert.confirm({
      title: "คืนค่าเริ่มต้น?",
      text: "เนื้อหาที่บันทึกไว้จะถูกลบ หน้านี้จะกลับไปแสดงข้อความตั้งต้นของเทมเพลต",
      confirm_text: "คืนค่าเริ่มต้น",
      danger: true,
    });
    if (!ok) return;
    const result = await resetAbout();
    if (!result.ok && result.unauthenticated) return toLogin();
    if (!result.ok) return void alert.error("คืนค่าไม่สำเร็จ", result.problem?.detail ?? result.problem?.title);
    alert.success("คืนค่าเริ่มต้นแล้ว");
    void load();
  }

  if (error && !data) {
    return (
      <Alert variant="destructive">
        <AlertTitle>โหลดหน้าเกี่ยวกับไม่สำเร็จ</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }
  if (!data) return <Loading message="กำลังโหลดข้อมูล" />;

  const ABOUT = data.content ?? DEFAULT_ABOUT;
  const can_edit = can("app_settings", "update");
  const facts = [
    { icon: Users, label: "เจ้าของระบบ", value: ABOUT.owner },
    { icon: Building2, label: "หน่วยงาน", value: ABOUT.organization },
    { icon: Tag, label: "เวอร์ชัน", value: APP_VERSION },
    { icon: GitCommitHorizontal, label: "รหัสชุดโค้ด", value: COMMIT_SHA ?? "" },
  ].filter((fact) => fact.value);

  return (
    <div className="flex w-full flex-col gap-4">
      <PageHero
        eyebrow="เกี่ยวกับ"
        title={APP_NAME}
        description={ABOUT.description}
        aside={
          <Image
            src="/logo/pcshs.png"
            alt=""
            width={253}
            height={384}
            className="h-28 w-auto drop-shadow-[0_8px_16px_rgba(3,10,35,0.45)]"
          />
        }
      />

      {can_edit ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border px-4 py-3">
          <p className="text-sm text-muted-foreground">
            {data.content && data.updated_at
              ? `แก้ไขล่าสุด ${formatDateTime(data.updated_at)}${data.updated_by_name ? ` โดย ${data.updated_by_name}` : ""}`
              : "ยังไม่เคยแก้ไข กำลังแสดงข้อความตั้งต้นของเทมเพลต"}
          </p>
          <div className="flex w-full gap-2 *:flex-1 sm:w-auto sm:*:flex-none">
            {data.content ? (
              <Button type="button" variant="outline" onClick={() => void reset()}>
                <RotateCcw data-icon="inline-start" />
                คืนค่าเริ่มต้น
              </Button>
            ) : null}
            <Button type="button" onClick={() => set_editing(true)}>
              <Pencil data-icon="inline-start" />
              แก้ไข
            </Button>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-4">
        {facts.map((fact) => (
          <Card key={fact.label} size="sm">
            <CardContent className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <fact.icon className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{fact.label}</p>
                <p className="truncate font-medium">{fact.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {ABOUT.features.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>ระบบนี้ทำอะไรได้</CardTitle>
              {ABOUT.audience.length > 0 ? <CardDescription>สำหรับ {ABOUT.audience.join(" · ")}</CardDescription> : null}
            </CardHeader>
            <CardContent>
              <ul className="grid gap-2.5">
                {ABOUT.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5 text-sm">
                    <CircleCheck className="mt-0.5 size-4 shrink-0 text-success-bright" aria-hidden="true" />
                    {feature}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}

        {ABOUT.contacts.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>ติดต่อผู้ดูแล</CardTitle>
              <CardDescription>ใช้งานไม่ได้หรือข้อมูลผิด แจ้งผู้ดูแลระบบนี้ ส่วนบัญชีและสิทธิ์ แจ้งผู้ดูแล {CENTRAL_NAME}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {ABOUT.contacts.map((contact) => (
                <div key={`${contact.role}-${contact.name}`} className="flex items-start gap-3 rounded-xl border border-border p-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                    <UserRound className="size-[18px]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 text-sm">
                    <p className="font-medium">{contact.name}</p>
                    <p className="text-xs text-muted-foreground">{contact.role}</p>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                      {contact.email ? (
                        <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-1.5 hover:text-primary">
                          <Mail className="size-3.5" aria-hidden="true" />
                          {contact.email}
                        </a>
                      ) : null}
                      {contact.phone ? (
                        <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5 hover:text-primary">
                          <Phone className="size-3.5" aria-hidden="true" />
                          {contact.phone}
                        </a>
                      ) : null}
                      {contact.line ? (
                        <span className="inline-flex items-center gap-1.5">
                          <MessageCircle className="size-3.5" aria-hidden="true" />
                          LINE: {contact.line}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}

        {ABOUT.links.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>คู่มือและลิงก์ที่เกี่ยวข้อง</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              {ABOUT.links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-xl border border-border p-3 text-sm transition-colors hover:border-primary/40 hover:bg-primary/5"
                >
                  <Link2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{link.title}</span>
                    {link.description ? <span className="block text-xs text-muted-foreground">{link.description}</span> : null}
                  </span>
                  <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </a>
              ))}
            </CardContent>
          </Card>
        ) : null}

        {ABOUT.releases.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="size-4 text-muted-foreground" aria-hidden="true" />
                ประวัติการปรับปรุง
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="grid gap-4">
                {ABOUT.releases.map((release, index) => (
                  <li key={release.version} className="relative pl-6">
                    <span aria-hidden="true" className="absolute top-1.5 left-0 size-2.5 rounded-full bg-primary ring-4 ring-primary/15" />
                    {index < ABOUT.releases.length - 1 ? <span aria-hidden="true" className="absolute top-5 -bottom-4 left-[4.5px] w-px bg-border" /> : null}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">เวอร์ชัน {release.version}</span>
                      {index === 0 ? <Badge variant="info">ล่าสุด</Badge> : null}
                      <span className="text-xs text-muted-foreground">{formatDate(release.date)}</span>
                    </div>
                    <ul className="mt-1 list-disc pl-4 text-sm text-muted-foreground">
                      {release.changes.map((change) => (
                        <li key={change}>{change}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        ) : null}
      </div>

      {editing ? <AboutEditor about={ABOUT} onClose={() => set_editing(false)} onSave={save} /> : null}
    </div>
  );
}
