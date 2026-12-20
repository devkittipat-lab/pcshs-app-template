"use client";

import { ChevronDown } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/** วันนี้ตามเวลาไทย (YYYY-MM-DD) */
const bangkokToday = (now: Date = new Date()): string => new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
/** บวกจำนวนวันให้วันที่รูปแบบ YYYY-MM-DD */
const addDays = (date: string, days: number): string => {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

const WEEKDAYS = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."] as const;

const utc = (date: string): Date => new Date(`${date}T00:00:00Z`);
/** วันจันทร์ของสัปดาห์ที่วันนั้นอยู่ */
const mondayOf = (date: string): string => addDays(date, -((utc(date).getUTCDay() + 6) % 7));
const fullDate = (date: string): string => utc(date).toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** จุดใต้วัน: done = เขียว (ทำครบแล้ว) · pending = ส้ม (มีงานค้าง) · has = เทา (มีรายการ) */
export type WeekStripDot = "done" | "pending" | "has";

const DOT_TONE: Record<WeekStripDot, string> = { done: "bg-success-bright", pending: "bg-warning-bright", has: "bg-foreground/25" };

/**
 * แถบเลือกวันแบบสัปดาห์ (แนวออกแบบแบบ B ที่ผู้ใช้เลือก 2026-12-08): การ์ดขาว หัวเป็นวันที่เต็มกับลูกศรเลื่อนทีละสัปดาห์และปุ่ม "วันนี้"
 * แถวเจ็ดวัน จันทร์ถึงอาทิตย์ วันที่เลือกเป็นพื้นสีหลัก วันนี้ตัวเลขสีหลัก มีจุดใต้วันบอกสถานะ (ส่ง dots มาเมื่อรู้)
 * วันที่เป็นข้อความ YYYY-MM-DD ตามเวลาไทย คำนวณด้วย UTC ไม่ขึ้นกับเขตเวลาของเครื่อง · min / max = เลือกนอกช่วงไม่ได้
 * ใช้กับหน้าที่ดูข้อมูลทีละวัน (บันทึกคาบสอน เช็คชื่อโฮมรูม ฯลฯ) ทั้งจอกว้างและมือถือ
 */
export function WeekStrip({
  value,
  onChange,
  dots,
  min,
  max,
  disabled = false,
  className,
}: {
  value: string;
  onChange: (date: string) => void;
  /** สถานะของแต่ละวัน (คีย์ YYYY-MM-DD) */
  dots?: Readonly<Record<string, WeekStripDot | undefined>>;
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
}) {
  const today = bangkokToday();
  const monday = mondayOf(value);
  const days = Array.from({ length: 7 }, (_unused, index) => addDays(monday, index));
  const allowed = (date: string) => (!min || date >= min) && (!max || date <= max);
  const shift = (weeks: number) => {
    const next = addDays(value, weeks * 7);
    onChange(min && next < min ? min : max && next > max ? max : next);
  };
  const arrow = "grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-foreground/[0.05] hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40";

  return (
    <div className={cn("grid gap-2.5 rounded-2xl bg-card p-3 shadow-sm ring-1 ring-foreground/[0.04]", className)}>
      <div className="flex items-center gap-1">
        <button type="button" className={arrow} aria-label="สัปดาห์ก่อน" disabled={disabled || (min !== undefined && monday <= min)} onClick={() => shift(-1)}>
          <ChevronDown className="size-4 rotate-90" aria-hidden="true" />
        </button>
        <p aria-live="polite" className="min-w-0 flex-1 text-center">
          <span className="block truncate text-sm font-semibold">{fullDate(value)}</span>
          {value === today ? <span className="block text-xs text-muted-foreground">วันนี้</span> : null}
        </p>
        {value !== today && allowed(today) ? (
          <button type="button" className="h-9 shrink-0 cursor-pointer rounded-lg px-2.5 text-sm font-medium text-primary outline-none hover:bg-primary/[0.07] focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40" disabled={disabled} onClick={() => onChange(today)}>
            วันนี้
          </button>
        ) : null}
        <button type="button" className={arrow} aria-label="สัปดาห์ถัดไป" disabled={disabled || (max !== undefined && addDays(monday, 6) >= max)} onClick={() => shift(1)}>
          <ChevronDown className="size-4 -rotate-90" aria-hidden="true" />
        </button>
      </div>
      {/* ช่องวันสูง 64 มุม 14 เว้นห่าง 8 (แบบร่างส่วนเนื้อหา 2026-12-10) */}
      <div role="group" aria-label="เลือกวัน" className="grid grid-cols-7 gap-2">
        {days.map((day, index) => {
          const picked = day === value;
          const dot = dots?.[day];
          return (
            <button
              key={day}
              type="button"
              aria-pressed={picked}
              aria-label={fullDate(day)}
              disabled={disabled || !allowed(day)}
              onClick={() => onChange(day)}
              className={cn(
                "grid min-h-16 cursor-pointer content-center justify-items-center gap-px rounded-xl py-1.5 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40",
                picked ? "bg-primary text-primary-foreground" : "hover:bg-foreground/[0.05]",
              )}
            >
              <span className={cn("text-2xs leading-tight", picked ? "text-primary-foreground/80" : index >= 5 ? "text-muted-foreground/70" : "text-muted-foreground")}>{WEEKDAYS[index]}</span>
              <span className={cn("text-lg leading-tight font-semibold tabular-nums", !picked && day === today && "text-primary")}>{Number(day.slice(8))}</span>
              <span aria-hidden="true" className={cn("mt-0.5 size-1.5 rounded-full", dot ? (picked && dot === "has" ? "bg-primary-foreground/70" : DOT_TONE[dot]) : "bg-transparent")} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
