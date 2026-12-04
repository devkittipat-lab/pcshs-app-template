"use client";

import { useEffect, useRef, useState } from "react";
import { CENTRAL_NAME } from "@/lib/app-info";
import { fetchCentralStatus, type CentralProbe } from "@/lib/status-client";
import { cn } from "@/lib/utils";

/** ตรวจสถานะระบบกลางซ้ำทุก 1 นาทีระหว่างที่เปิดหน้า login ค้างไว้ */
const RECHECK_MS = 60_000;

type State = CentralProbe | "checking";

const LABEL: Record<State, string> = {
  checking: "กำลังตรวจการเชื่อมต่อ",
  ok: "เชื่อมต่อปกติ",
  down: "เชื่อมต่อไม่ได้ ตอนนี้อาจเข้าสู่ระบบไม่ได้",
  unreachable: "ตรวจไม่ได้ (ต่อเซิร์ฟเวอร์ของระบบนี้ไม่ได้)",
};

/** สีบนพื้นเข้มของแผงแบรนด์ */
const TONE: Record<State, { dot: string; text: string }> = {
  checking: { dot: "bg-white/50", text: "text-white/80" },
  ok: { dot: "bg-green-400", text: "text-white" },
  down: { dot: "bg-red-400", text: "text-red-200" },
  unreachable: { dot: "bg-amber-300", text: "text-amber-100" },
};

/**
 * สถานะการเชื่อมต่อกับระบบกลางบนหน้า login (GET /status/central ไม่ต้องเข้าสู่ระบบ): บอกผู้ใช้ก่อนกดว่าระบบกลางพร้อมหรือไม่
 * แผงแบรนด์วางไว้สองที่: ข้างป้ายเวอร์ชันที่มุมล่าง (จอกว้าง) และใต้หัวแผง (มือถือ) ตัวที่ถูกซ่อนด้วย CSS จะไม่เรียก API
 */
export function CentralStatus() {
  const ref = useRef<HTMLParagraphElement>(null);
  const [state, set_state] = useState<State>("checking");

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      if (!ref.current?.offsetParent) return; // ซ่อนอยู่ที่ขนาดจอนี้
      const next = await fetchCentralStatus();
      if (!cancelled) set_state(next);
    };
    void check();
    const interval = window.setInterval(() => void check(), RECHECK_MS);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  const tone = TONE[state];
  return (
    <p
      ref={ref}
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-2 rounded-full border border-gold-soft/45 bg-black/18 px-3.5 py-[5px] text-[0.8125rem]"
    >
      <span className={cn("size-2 shrink-0 rounded-full", tone.dot)} aria-hidden="true" />
      <span className="text-white/75">{CENTRAL_NAME}</span>
      <span className={cn("font-medium", tone.text)}>{LABEL[state]}</span>
    </p>
  );
}
