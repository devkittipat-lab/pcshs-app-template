"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { logout } from "@/lib/auth-client";

/** ไม่มีการใช้งานกี่นาทีให้ออกจากระบบ (0 = ปิด) ตั้งที่ NEXT_PUBLIC_IDLE_TIMEOUT_MINUTES */
const IDLE_MINUTES = Number(process.env.NEXT_PUBLIC_IDLE_TIMEOUT_MINUTES ?? 30);
const WARNING_SECONDS = 60;
const CHECK_INTERVAL_MS = 1000;
/** บันทึกเวลาใช้งานล่าสุดลง localStorage ไม่ถี่กว่านี้ (แชร์ระหว่างแท็บ) */
const STORAGE_WRITE_INTERVAL_MS = 5000;
const STORAGE_KEY = "app:last_activity";
const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "scroll", "touchstart"] as const;

function readStoredActivity(): number {
  try {
    return Number(window.localStorage.getItem(STORAGE_KEY)) || 0;
  } catch {
    return 0; // เบราว์เซอร์บล็อก localStorage: ใช้เวลาของแท็บนี้อย่างเดียว
  }
}

/**
 * ออกจากระบบอัตโนมัติเมื่อไม่มีการใช้งาน (ไม่ขยับเมาส์/พิมพ์/เลื่อน) กันกรณีครูลืมออกจากระบบที่เครื่องส่วนกลาง
 * เวลาใช้งานล่าสุดแชร์ข้ามแท็บผ่าน localStorage (ใช้งานแท็บเดียวถือว่าใช้งานอยู่ ไม่ให้แท็บอื่นที่เปิดทิ้งไว้ตัด session ทั้งบัญชี)
 * 1 นาทีสุดท้ายมีกล่องเตือนให้กดอยู่ต่อ ฝั่งเซิร์ฟเวอร์ยังมีเพดานอายุ session ของมันเอง (SESSION_MAX_HOURS) ตัวนี้ช่วยเฉพาะตอนแท็บยังเปิดอยู่
 * ออกจากแอปนี้เท่านั้น ไม่ได้ออกจากระบบกลาง (ส่วนกลางยังไม่รองรับ)
 */
export function IdleLogout() {
  const router = useRouter();
  const last_activity = useRef(Date.now());
  const last_write = useRef(0);
  const [remaining, set_remaining] = useState<number | null>(null);

  useEffect(() => {
    if (!(IDLE_MINUTES > 0)) return;
    const limit_ms = IDLE_MINUTES * 60_000;
    let leaving = false;

    function markActive() {
      const now = Date.now();
      last_activity.current = now;
      if (now - last_write.current > STORAGE_WRITE_INTERVAL_MS) {
        last_write.current = now;
        try {
          window.localStorage.setItem(STORAGE_KEY, String(now));
        } catch {
          /* ใช้เวลาของแท็บนี้อย่างเดียว */
        }
      }
    }

    async function leave() {
      if (leaving) return;
      leaving = true;
      await logout();
      // หน้า login แสดงเหตุผล และเตือนว่ายังค้างอยู่ในระบบกลาง
      router.replace("/login?logged_out=idle");
    }

    function check() {
      const idle_ms = Date.now() - Math.max(last_activity.current, readStoredActivity());
      if (idle_ms >= limit_ms) {
        void leave();
        return;
      }
      const left = Math.ceil((limit_ms - idle_ms) / 1000);
      set_remaining(left <= WARNING_SECONDS ? left : null);
    }

    markActive();
    for (const name of ACTIVITY_EVENTS) window.addEventListener(name, markActive, { passive: true });
    // ตัวจับเวลาของแท็บที่ซ่อนอยู่ถูกหน่วงโดยเบราว์เซอร์ ตรวจซ้ำทันทีที่กลับมาที่แท็บ
    document.addEventListener("visibilitychange", check);
    const timer = window.setInterval(check, CHECK_INTERVAL_MS);
    return () => {
      for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, markActive);
      document.removeEventListener("visibilitychange", check);
      window.clearInterval(timer);
    };
  }, [router]);

  if (remaining === null) return null;
  return (
    <Dialog open onOpenChange={() => {}} disablePointerDismissal>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="size-5 text-gold" aria-hidden="true" />
            ยังอยู่ไหม?
          </DialogTitle>
          <DialogDescription>
            ไม่มีการใช้งานมาสักพัก ระบบจะออกจากระบบอัตโนมัติใน {remaining} วินาที เพื่อความปลอดภัยของบัญชี
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            className="cursor-pointer"
            onClick={() => {
              last_activity.current = Date.now();
              try {
                window.localStorage.setItem(STORAGE_KEY, String(last_activity.current));
              } catch {
                /* ใช้เวลาของแท็บนี้อย่างเดียว */
              }
              set_remaining(null);
            }}
          >
            อยู่ต่อ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
