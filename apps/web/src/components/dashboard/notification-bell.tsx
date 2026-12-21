"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { NOTIFICATION_POLL_MS, notificationBadgeText, type NotificationItem } from "@pcshs/shared";
import { Bell, BellOff, Check } from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Spinner } from "@/components/spinner";
import { alert } from "@/lib/alert";
import { formatRelativeTime } from "@/lib/format";
import { currentPath, loginPagePath } from "@/lib/login-links";
import {
  fetchNotifications,
  fetchUnreadCount,
  knownNotificationKind,
  markAllNotificationsRead,
  markNotificationRead,
  sendTestNotification,
} from "@/lib/notifications-client";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 20;

/** ไปได้เฉพาะเส้นทางในเว็บนี้ (ขึ้นต้น / ตัวเดียว) กันลิงก์ภายนอกจากข้อมูลที่ผิดรูป */
function isInAppPath(url: string): boolean {
  return /^\/(?![/\\])/.test(url);
}

function NotificationRow({ item, onOpen }: { item: NotificationItem; onOpen: (item: NotificationItem) => void }) {
  const unread = item.read_at === null;
  // kind ที่ไม่รู้จักแสดงแบบ system (ไม่มีป้ายพิเศษ)
  const is_test = knownNotificationKind(item.kind) === "test";
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className={cn(
        "flex w-full cursor-pointer items-start gap-2.5 px-3 py-2.5 text-left transition-colors outline-none hover:bg-muted focus-visible:bg-muted",
        unread && "bg-primary/[0.06]",
      )}
    >
      <span className="flex h-5 shrink-0 items-center" aria-hidden="true">
        <span className={cn("size-2 rounded-full", unread ? "bg-primary" : "bg-transparent")} />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="sr-only">{unread ? "ยังไม่อ่าน" : "อ่านแล้ว"}</span>
        <span className={cn("flex items-start gap-1.5 text-sm leading-5", unread ? "font-semibold" : "font-medium")}>
          <span className="min-w-0 wrap-break-word">{item.title}</span>
          {is_test ? (
            <Badge variant="secondary" className="shrink-0">
              ทดสอบ
            </Badge>
          ) : null}
        </span>
        {item.body ? <span className="line-clamp-2 text-sm-minus leading-snug wrap-break-word text-muted-foreground">{item.body}</span> : null}
        <span className="text-xs text-muted-foreground/80">{formatRelativeTime(item.created_at)}</span>
      </span>
    </button>
  );
}

/**
 * กระดิ่งแจ้งเตือนบนแถบบน (ตรงกับเว็บหลัก ไม่มี Web Push): ป้ายจำนวนที่ยังไม่อ่าน
 * ถามทุก NOTIFICATION_POLL_MS ขณะแท็บมองเห็นอยู่และทันทีที่กลับมาที่แท็บ (ถามไม่สำเร็จ = เงียบ ใช้ตัวเลขเดิม)
 * กดแล้วเปิดรายการล่าสุด (โหลดเพิ่มได้) กดแถวเพื่ออ่านและไปหน้าที่ลิงก์ไว้ อ่านทั้งหมด และส่งทดสอบถึงตัวเอง
 * ระบบงานส่งแจ้งเตือนด้วย notify() ฝั่ง API เท่านั้น กระดิ่งไม่ต้องแก้เมื่อเพิ่มระบบงานใหม่
 */
export function NotificationBell({ buttonClassName }: { buttonClassName?: string }) {
  const router = useRouter();
  const [open, set_open] = useState(false);
  const [unread, set_unread] = useState(0);
  const [items, set_items] = useState<NotificationItem[] | null>(null);
  const [next_cursor, set_next_cursor] = useState<string | null>(null);
  const [failed, set_failed] = useState(false);
  const [loading_more, set_loading_more] = useState(false);
  const [marking_all, set_marking_all] = useState(false);
  const [testing, set_testing] = useState(false);
  const loading = useRef(false);

  // ป้ายจำนวน: ถามทุก NOTIFICATION_POLL_MS ขณะแท็บมองเห็นอยู่ และทันทีที่กลับมาที่แท็บ
  useEffect(() => {
    let alive = true;
    async function refresh() {
      if (document.visibilityState !== "visible") return;
      const result = await fetchUnreadCount();
      if (alive && result.ok) set_unread(result.data.unread_count);
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), NOTIFICATION_POLL_MS);
    const on_visible = () => void refresh();
    document.addEventListener("visibilitychange", on_visible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", on_visible);
    };
  }, []);

  const loadFirst = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    const result = await fetchNotifications({ limit: PAGE_SIZE });
    loading.current = false;
    if (result.ok) {
      set_items(result.data.items);
      set_next_cursor(result.data.next_cursor);
      set_unread(result.data.unread_count);
      set_failed(false);
    } else if (result.unauthenticated) {
      router.replace(loginPagePath(currentPath()));
    } else {
      set_failed(true);
    }
  }, [router]);

  async function loadMore() {
    if (!next_cursor || loading_more) return;
    set_loading_more(true);
    const result = await fetchNotifications({ cursor: next_cursor, limit: PAGE_SIZE });
    set_loading_more(false);
    if (!result.ok) return void alert.error("โหลดเพิ่มไม่สำเร็จ", "ลองใหม่อีกครั้ง");
    const known = new Set((items ?? []).map((item) => item.id));
    set_items([...(items ?? []), ...result.data.items.filter((item) => !known.has(item.id))]);
    set_next_cursor(result.data.next_cursor);
    set_unread(result.data.unread_count);
  }

  function handleOpenChange(next: boolean) {
    set_open(next);
    if (next) {
      set_failed(false);
      void loadFirst();
    }
  }

  function openItem(item: NotificationItem) {
    if (item.read_at === null) {
      set_items((current) => current?.map((row) => (row.id === item.id ? { ...row, read_at: new Date().toISOString() } : row)) ?? current);
      set_unread((count) => Math.max(0, count - 1));
      // ทำเป็นอ่านแล้วทันที ถ้าบันทึกไม่ผ่านให้ถามตัวเลขจริงกลับมา
      void markNotificationRead(item.id).then((result) => {
        if (!result.ok) void fetchUnreadCount().then((count) => count.ok && set_unread(count.data.unread_count));
      });
    }
    set_open(false);
    if (item.url && isInAppPath(item.url)) router.push(item.url);
  }

  async function readAll() {
    set_marking_all(true);
    const result = await markAllNotificationsRead();
    set_marking_all(false);
    if (!result.ok) return void alert.error("ทำเป็นอ่านแล้วไม่สำเร็จ", "ลองใหม่อีกครั้ง");
    const now = new Date().toISOString();
    set_items((current) => current?.map((row) => (row.read_at === null ? { ...row, read_at: now } : row)) ?? current);
    set_unread(0);
  }

  async function sendTest() {
    set_testing(true);
    const result = await sendTestNotification();
    set_testing(false);
    if (result.ok) {
      alert.success("ส่งการแจ้งเตือนทดสอบแล้ว");
      void loadFirst();
    } else if (result.problem?.code === "test_too_soon") {
      alert.error("ส่งทดสอบถี่เกินไป", result.problem.detail ?? "รอสักครู่แล้วกดใหม่");
    } else {
      alert.error("ส่งทดสอบไม่สำเร็จ", "ลองใหม่อีกครั้ง");
    }
  }

  const badge = notificationBadgeText(unread);
  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      {/* ซ่อนคำอธิบายตอนแผงเปิด ไม่ให้บังแผง */}
      <Tooltip disabled={open}>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  data-nav="ctl"
                  className={cn("relative", buttonClassName)}
                  aria-label={badge ? `การแจ้งเตือน ยังไม่อ่าน ${unread > 99 ? "มากกว่า 99" : unread} รายการ` : "การแจ้งเตือน"}
                />
              }
            />
          }
        >
          <Bell />
          {badge ? (
            <span
              className="pointer-events-none absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-2xs leading-none font-semibold text-white ring-2 ring-white"
              aria-hidden="true"
            >
              {badge}
            </span>
          ) : null}
        </TooltipTrigger>
        <TooltipContent side="bottom">{badge ? `การแจ้งเตือน (ยังไม่อ่าน ${badge})` : "การแจ้งเตือน"}</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" sideOffset={8} className="w-[min(24rem,calc(100vw-1.5rem))] gap-0 overflow-hidden p-0">
        <div className="flex min-h-11 items-center justify-between gap-2 px-3 py-1.5">
          <p className="text-sm font-semibold">การแจ้งเตือน</p>
          {unread > 0 ? (
            <Button type="button" variant="ghost" size="sm" disabled={marking_all} onClick={() => void readAll()}>
              {marking_all ? <Spinner /> : <Check />}
              อ่านทั้งหมด
            </Button>
          ) : null}
        </div>
        <div className="max-h-[min(22rem,50svh)] overflow-y-auto overscroll-contain border-t border-foreground/[0.07]">
          {items === null && failed ? (
            <div className="flex flex-col items-center gap-2 px-3 py-6 text-center">
              <p className="text-sm text-muted-foreground">โหลดการแจ้งเตือนไม่สำเร็จ</p>
              <Button type="button" variant="outline" size="sm" onClick={() => handleOpenChange(true)}>
                ลองใหม่
              </Button>
            </div>
          ) : items === null ? (
            <div role="status" aria-label="กำลังโหลดการแจ้งเตือน" className="flex flex-col gap-3 p-3">
              {[0, 1, 2].map((row) => (
                <div key={row} className="grid gap-1.5">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3.5 w-full" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <span className="grid size-10 place-items-center rounded-xl bg-muted text-muted-foreground">
                <BellOff className="size-5" aria-hidden="true" />
              </span>
              <p className="text-sm text-muted-foreground">ยังไม่มีการแจ้งเตือน</p>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-foreground/[0.07]">
              {items.map((item) => (
                <NotificationRow key={item.id} item={item} onOpen={openItem} />
              ))}
              {next_cursor ? (
                <div className="p-2">
                  <Button type="button" variant="ghost" className="w-full" disabled={loading_more} onClick={() => void loadMore()}>
                    {loading_more ? <Spinner /> : null}
                    โหลดเพิ่ม
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-foreground/[0.07] px-3 py-1.5">
          <p className="text-xs text-muted-foreground">แสดงเฉพาะของบัญชีนี้</p>
          <Button type="button" variant="ghost" size="sm" disabled={testing} onClick={() => void sendTest()}>
            {testing ? <Spinner /> : null}
            ส่งทดสอบ
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
