"use client";

import { useEffect, useRef, useState } from "react";
import { Clock } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * ช่องเลือกเวลา (เขียนเอง ไม่ใช้ไลบรารี) แบบ 24 ชั่วโมง
 * - value / onChange เป็นข้อความ "HH:mm" (ว่าง = ยังไม่เลือก)
 * - desktop: กล่องลอยใต้ช่อง มีคอลัมน์ชั่วโมงกับนาทีให้กด เลือกนาทีแล้วปิดเอง
 * - มือถือ: แผ่นเลื่อนขึ้นจากขอบล่าง ปุ่มใหญ่กดง่าย เลือกแล้วกด "ตกลง"
 * - แป้นพิมพ์: ลูกศรขึ้น/ลงในคอลัมน์เลื่อนค่า Enter เลือก
 */
type TimePickerProps = {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  placeholder?: string;
  /** ช่วงของนาทีที่ให้เลือก (ค่าเริ่มต้น 5 นาที) */
  minute_step?: number;
  disabled?: boolean;
  className?: string;
  "aria-invalid"?: boolean;
};

const HOURS = Array.from({ length: 24 }, (_unused, hour) => hour);

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function parseTime(value: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? { hour, minute } : null;
}

/** คอลัมน์ตัวเลขเลื่อนได้: ค่าที่เลือกเป็นแผ่นสีหลัก เปิดมาเลื่อนให้ค่าที่เลือกอยู่กลางคอลัมน์ */
function Column({
  label,
  values,
  selected,
  onSelect,
  large,
}: {
  label: string;
  values: number[];
  selected: number | null;
  onSelect: (value: number) => void;
  large: boolean;
}) {
  const list_ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = list_ref.current;
    const target = list?.querySelector<HTMLElement>('[aria-selected="true"]') ?? null;
    if (list && target) list.scrollTop = target.offsetTop - list.clientHeight / 2 + target.clientHeight / 2;
    // เลื่อนเฉพาะตอนเปิด ไม่เลื่อนตามทุกครั้งที่กดเลือก (ผู้ใช้กำลังเลื่อนเองอยู่)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const index = selected === null ? -1 : values.indexOf(selected);
    const next = values[(index + (event.key === "ArrowDown" ? 1 : -1) + values.length) % values.length];
    if (next === undefined) return;
    onSelect(next);
    list_ref.current?.querySelector<HTMLElement>(`[data-value="${next}"]`)?.focus();
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <p className="text-center text-xs font-medium text-muted-foreground">{label}</p>
      <div
        ref={list_ref}
        role="listbox"
        aria-label={label}
        onKeyDown={onKeyDown}
        className={cn(
          "no-scrollbar relative flex snap-y flex-col gap-0.5 overflow-y-auto overscroll-contain rounded-xl bg-muted/60 p-1",
          large ? "h-60" : "h-48",
        )}
      >
        {values.map((value) => (
          <button
            key={value}
            type="button"
            role="option"
            data-value={value}
            aria-selected={value === selected}
            tabIndex={value === selected || (selected === null && value === values[0]) ? 0 : -1}
            onClick={() => onSelect(value)}
            className={cn(
              "shrink-0 cursor-pointer snap-center rounded-lg font-mono tabular-nums outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 aria-selected:bg-primary aria-selected:font-semibold aria-selected:text-primary-foreground",
              large ? "h-11 text-lg" : "h-8 text-sm",
            )}
          >
            {pad(value)}
          </button>
        ))}
      </div>
    </div>
  );
}

function Columns({
  hour,
  minute,
  minutes,
  onHour,
  onMinute,
  large,
}: {
  hour: number | null;
  minute: number | null;
  minutes: number[];
  onHour: (hour: number) => void;
  onMinute: (minute: number) => void;
  large: boolean;
}) {
  return (
    <div className="flex items-start gap-2">
      <Column label="ชั่วโมง" values={HOURS} selected={hour} onSelect={onHour} large={large} />
      <span aria-hidden className={cn("font-mono font-semibold text-muted-foreground", large ? "pt-[8.25rem] text-xl" : "pt-[6.75rem]")}>
        :
      </span>
      <Column label="นาที" values={minutes} selected={minute} onSelect={onMinute} large={large} />
    </div>
  );
}

export function TimePicker({ value, onChange, id, placeholder = "เลือกเวลา", minute_step = 5, disabled, className, ...rest }: TimePickerProps) {
  const is_mobile = useIsMobile();
  const [open, set_open] = useState(false);
  // ค่าที่กำลังเลือกในแผ่นของมือถือ (ยังไม่ส่งออกจนกด "ตกลง")
  const [draft, set_draft] = useState<{ hour: number | null; minute: number | null }>({ hour: null, minute: null });

  const parsed = parseTime(value);
  const step = Math.min(30, Math.max(1, Math.floor(minute_step)));
  const minutes = Array.from({ length: Math.ceil(60 / step) }, (_unused, index) => index * step);
  // ค่าเดิมที่ไม่ลงช่วงนาที (เช่น 08:47 ตอน step = 5) ยังต้องเห็นและเลือกได้
  if (parsed && !minutes.includes(parsed.minute)) minutes.push(parsed.minute);
  minutes.sort((a, b) => a - b);

  function openChange(next: boolean) {
    if (next) set_draft({ hour: parsed?.hour ?? null, minute: parsed?.minute ?? null });
    set_open(next);
  }

  function useNow() {
    const now = new Date();
    onChange(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
    set_open(false);
  }

  function clear() {
    onChange("");
    set_open(false);
  }

  const trigger_class = cn(
    "flex h-8 w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-input bg-card px-2.5 text-left text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm",
    className,
  );
  const trigger_content = (
    <>
      <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      {parsed ? (
        <span className="font-mono tabular-nums">
          {pad(parsed.hour)}:{pad(parsed.minute)} <span className="font-sans text-muted-foreground">น.</span>
        </span>
      ) : (
        <span className="text-muted-foreground">{placeholder}</span>
      )}
    </>
  );
  const shortcuts = (
    <>
      <Button type="button" variant="ghost" size="sm" className="cursor-pointer" onClick={useNow}>
        ตอนนี้
      </Button>
      <Button type="button" variant="ghost" size="sm" className="cursor-pointer" onClick={clear} disabled={!parsed}>
        ล้าง
      </Button>
    </>
  );

  if (is_mobile) {
    const ready = draft.hour !== null && draft.minute !== null;
    return (
      <>
        <button type="button" id={id} disabled={disabled} className={trigger_class} onClick={() => openChange(true)} aria-haspopup="dialog" {...rest}>
          {trigger_content}
        </button>
        <Sheet open={open} onOpenChange={openChange}>
          <SheetContent side="bottom" className="gap-3 rounded-t-3xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <SheetHeader className="px-0 pb-0">
              <SheetTitle>เลือกเวลา</SheetTitle>
              <SheetDescription>
                {ready ? `${pad(draft.hour ?? 0)}:${pad(draft.minute ?? 0)} น.` : "เลือกชั่วโมงและนาที"}
              </SheetDescription>
            </SheetHeader>
            <Columns
              hour={draft.hour}
              minute={draft.minute}
              minutes={minutes}
              onHour={(hour) => set_draft((current) => ({ hour, minute: current.minute ?? 0 }))}
              onMinute={(minute) => set_draft((current) => ({ hour: current.hour ?? 0, minute }))}
              large
            />
            <div className="flex items-center gap-1">
              {shortcuts}
              <Button
                type="button"
                size="lg"
                className="ml-auto cursor-pointer px-6"
                disabled={!ready}
                onClick={() => {
                  onChange(`${pad(draft.hour ?? 0)}:${pad(draft.minute ?? 0)}`);
                  set_open(false);
                }}
              >
                ตกลง
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </>
    );
  }

  return (
    <Popover open={open} onOpenChange={openChange}>
      <PopoverTrigger render={<button type="button" id={id} disabled={disabled} className={trigger_class} {...rest} />}>{trigger_content}</PopoverTrigger>
      <PopoverContent align="start" className="w-56 gap-2 p-3">
        <Columns
          hour={parsed?.hour ?? null}
          minute={parsed?.minute ?? null}
          minutes={minutes}
          onHour={(hour) => onChange(`${pad(hour)}:${pad(parsed?.minute ?? 0)}`)}
          onMinute={(minute) => {
            onChange(`${pad(parsed?.hour ?? 0)}:${pad(minute)}`);
            set_open(false);
          }}
          large={false}
        />
        <div className="flex items-center justify-between border-t pt-2">{shortcuts}</div>
      </PopoverContent>
    </Popover>
  );
}
