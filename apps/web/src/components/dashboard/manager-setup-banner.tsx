"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UserCog } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { alert } from "@/lib/alert";
import { currentPath, loginPagePath } from "@/lib/login-links";
import { claimFirstManager, fetchManagerSetup } from "@/lib/system-managers-client";
import { Spinner } from "@/components/spinner";
import { useAccess } from "./access-provider";

/**
 * แบนเนอร์ตั้งผู้จัดการระบบคนแรก (หน้าแรก): แสดงเฉพาะเมื่อยังไม่มีผู้จัดการระบบเลย และบัญชีนี้ตั้งตัวเองได้ (can_claim)
 * ผู้ใช้ทั่วไปไม่เห็นอะไรเลย (โหลดสถานะไม่ได้ก็ไม่แสดง ไม่รบกวนหน้าแรก)
 * ตั้งสำเร็จ: โหลดสิทธิ์ใหม่ให้เมนูของผู้จัดการขึ้นทันที
 */
export function ManagerSetupBanner() {
  const router = useRouter();
  const { refresh } = useAccess();
  const [visible, set_visible] = useState(false);
  const [claiming, set_claiming] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const result = await fetchManagerSetup();
      if (cancelled) return;
      if (result.ok) return set_visible(result.data.can_claim);
      if (result.unauthenticated) router.replace(loginPagePath(currentPath()));
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function claim() {
    const confirmed = await alert.confirm({
      title: "ตั้งตัวเองเป็นผู้จัดการระบบ?",
      text: "คุณจะเป็นเจ้าของระบบ มีได้เพียงคนเดียว และเพิ่มหรือถอนผู้จัดการคนอื่นได้ในภายหลัง",
      confirm_text: "ตั้งฉันเป็นผู้จัดการระบบ",
    });
    if (!confirmed) return;
    set_claiming(true);
    const result = await claimFirstManager();
    set_claiming(false);
    if (!result.ok && result.unauthenticated) return router.replace(loginPagePath(currentPath()));
    if (result.ok) {
      set_visible(false);
      alert.success("ตั้งเป็นผู้จัดการระบบแล้ว", "เมนูของผู้จัดการระบบขึ้นทางซ้ายมือแล้ว");
      return void (await refresh());
    }
    if (result.problem?.code === "manager_setup_done") {
      set_visible(false);
      return void (await alert.message({ icon: "info", title: "มีคนตั้งผู้จัดการระบบไปแล้ว", text: "ถ้าต้องการสิทธิ์นี้ ให้แจ้งเจ้าของระบบเพิ่มคุณเป็นผู้จัดการ" }));
    }
    if (result.problem?.code === "forbidden") {
      return void alert.error("ตั้งไม่ได้", "บัญชีนี้ไม่อยู่ในรายชื่อที่ตั้งผู้จัดการระบบคนแรกได้ ให้ผู้ติดตั้งระบบเพิ่มอีเมลของคุณใน FIRST_MANAGER_EMAILS");
    }
    alert.error("ตั้งเป็นผู้จัดการระบบไม่สำเร็จ", result.problem?.detail ?? result.problem?.title ?? "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่");
  }

  if (!visible) return null;
  return (
    <section
      aria-labelledby="manager-setup-title"
      className="flex flex-col gap-4 rounded-2xl border border-warning/35 bg-warning/10 p-5 sm:flex-row sm:items-center sm:p-6"
    >
      <div className="flex min-w-0 flex-1 items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-warning/18 text-warning">
          <UserCog className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 text-sm">
          <h2 id="manager-setup-title" className="text-base font-semibold text-warning">
            ระบบนี้ยังไม่มีผู้จัดการระบบ
          </h2>
          <p className="mt-1 text-foreground/80">
            ผู้จัดการระบบดูสถานะเซิร์ฟเวอร์ ตรวจจับการโจมตี และตั้งค่าการเชื่อมต่อของระบบได้ คนแรกที่ตั้งจะเป็นเจ้าของ และเพิ่มผู้จัดการคนอื่นได้ในภายหลัง
          </p>
        </div>
      </div>
      <Button type="button" size="lg" animate disabled={claiming} className="w-full cursor-pointer px-4 sm:w-auto" onClick={() => void claim()}>
        {claiming ? <Spinner /> : <UserCog data-icon="inline-start" />}
        {claiming ? "กำลังตั้ง…" : "ตั้งฉันเป็นผู้จัดการระบบ"}
      </Button>
    </section>
  );
}
