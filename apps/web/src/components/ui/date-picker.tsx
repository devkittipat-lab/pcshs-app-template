"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

/**
 * ช่องเลือกวันที่ด้วย Flatpickr (โหลดจาก CDN ครั้งแรกที่มีช่องนี้บนหน้า ไม่ได้ติดตั้งเป็น dependency)
 * - value / onChange เป็นข้อความ "YYYY-MM-DD" (ว่าง = ยังไม่เลือก) ส่งให้ API ได้ตรงๆ
 * - ช่องแสดงผลเป็นวันที่ไทยแบบเต็มและปี พ.ศ. หัวปฏิทินเลือกปีเป็น พ.ศ.
 * - ใช้ในหน้าต่าง Dialog ได้ (ปฏิทินกางใต้ช่องภายในหน้าต่าง)
 * - ใช้ปฏิทินเดียวกันทั้ง desktop และมือถือ (ไม่สลับไปใช้ตัวเลือกวันที่ของระบบ)
 * - โหลด CDN ไม่ได้: กลับไปใช้ช่อง <input type="date"> ของเบราว์เซอร์ ยังกรอกได้
 * เปลี่ยนเวอร์ชัน: แก้ FLATPICKR_VERSION และค่า integrity ทั้งสามไฟล์ และโดเมน CDN ต้องอยู่ใน CSP ที่ next.config.ts
 */
const FLATPICKR_VERSION = "4.6.13";
const CDN = `https://cdn.jsdelivr.net/npm/flatpickr@${FLATPICKR_VERSION}/dist`;
const ASSETS = {
  css: { url: `${CDN}/flatpickr.min.css`, integrity: "sha384-RkASv+6KfBMW9eknReJIJ6b3UnjKOKC5bOUaNgIY778NFbQ8MtWq9Lr/khUgqtTt" },
  js: { url: `${CDN}/flatpickr.min.js`, integrity: "sha384-5JqMv4L/Xa0hfvtF06qboNdhvuYXUku9ZrhZh3bSk8VXF0A/RuSLHpLsSV9Zqhl6" },
  locale: { url: `${CDN}/l10n/th.js`, integrity: "sha384-E6OVFg1zUc/pckGxry0YZ6VeZ1E17l7Jl8ZQx58jbEfxxkz9LqknQhiIrA9zg/8b" },
} as const;

const VALUE_FORMAT = "Y-m-d";
const BUDDHIST_OFFSET = 543;
/** ช่วงปีในตัวเลือกปีของหัวปฏิทิน (นับจากปีปัจจุบัน) */
const YEARS_BACK = 100;
const YEARS_AHEAD = 10;

/** เฉพาะส่วนของ Flatpickr ที่ใช้ (ไม่มี type เพราะโหลดจาก CDN) */
type FlatpickrInstance = {
  currentYear: number;
  isOpen: boolean;
  config: { static?: boolean };
  calendarContainer: HTMLElement;
  open: () => void;
  close: () => void;
  setDate: (date: string | null, trigger_change?: boolean) => void;
  set: (option: string, value: unknown) => void;
  changeYear: (year: number) => void;
  redraw: () => void;
  destroy: () => void;
};
type FlatpickrOptions = Record<string, unknown>;
type FlatpickrFn = (element: HTMLElement, options: FlatpickrOptions) => FlatpickrInstance;
declare global {
  interface Window {
    flatpickr?: FlatpickrFn;
  }
}

function loadScript(asset: { url: string; integrity: string }): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = asset.url;
    script.integrity = asset.integrity;
    script.crossOrigin = "anonymous";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`โหลดไม่ได้: ${asset.url}`));
    document.head.appendChild(script);
  });
}

let loading: Promise<FlatpickrFn> | null = null;
/** โหลด Flatpickr (css + js + ภาษาไทย) จาก CDN ครั้งเดียวต่อหน้า ล้มเหลวแล้วลองใหม่ได้เมื่อมีช่องใหม่ */
function loadFlatpickr(): Promise<FlatpickrFn> {
  loading ??= (async () => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = ASSETS.css.url;
    link.integrity = ASSETS.css.integrity;
    link.crossOrigin = "anonymous";
    // ใส่ก่อน stylesheet ของแอป เพื่อให้สไตล์ธีมใน globals.css ทับค่าเริ่มต้นของ Flatpickr ได้
    document.head.prepend(link);
    await loadScript(ASSETS.js);
    await loadScript(ASSETS.locale);
    if (!window.flatpickr) throw new Error("ไม่พบ flatpickr หลังโหลด");
    return window.flatpickr;
  })().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** แทนช่องพิมพ์ปี (ค.ศ.) ในหัวปฏิทินด้วยตัวเลือกปีแบบ พ.ศ. */
function showBuddhistYear(instance: FlatpickrInstance) {
  const wrapper = instance.calendarContainer.querySelector<HTMLElement>(".flatpickr-current-month .numInputWrapper");
  if (!wrapper) return;
  let select = instance.calendarContainer.querySelector<HTMLSelectElement>("select.flatpickr-year-be");
  if (!select) {
    wrapper.style.display = "none";
    select = document.createElement("select");
    select.className = "flatpickr-year-be";
    select.setAttribute("aria-label", "ปี พ.ศ.");
    const this_year = new Date().getFullYear();
    for (let year = this_year + YEARS_AHEAD; year >= this_year - YEARS_BACK; year--) {
      const option = document.createElement("option");
      option.value = String(year);
      option.textContent = String(year + BUDDHIST_OFFSET);
      select.appendChild(option);
    }
    select.addEventListener("change", (event) => instance.changeYear(Number((event.target as HTMLSelectElement).value)));
    wrapper.after(select);
  }
  select.value = String(instance.currentYear);
}

type DatePickerProps = {
  /** วันที่ที่เลือก "YYYY-MM-DD" หรือ "" */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  placeholder?: string;
  /** วันแรก/วันสุดท้ายที่เลือกได้ "YYYY-MM-DD" */
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
  /** lg = สูง h-10 เท่าช่องเลือกและรางแท็บ ใช้เมื่อวางบนหน้าในแถวเดียวกับช่องเลือก (แถวตัวกรอง) */
  size?: "default" | "lg";
  "aria-invalid"?: boolean;
};

/** "YYYY-MM-DD" → วันที่ไทยแบบเต็ม ปี พ.ศ. (รูปแบบผิด = แสดงตามที่ได้มา) */
function displayDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).toLocaleDateString("th-TH", { dateStyle: "long" });
}

export function DatePicker({ value, onChange, id, placeholder = "เลือกวันที่", min, max, disabled, className, size = "default", ...rest }: DatePickerProps) {
  // Flatpickr ผูกกับช่องซ่อน (เก็บค่า YYYY-MM-DD) ส่วนช่องที่ผู้ใช้เห็นเป็นของ React ทั้งหมด (id, disabled, aria-invalid ทำงานตามปกติ)
  const store_ref = useRef<HTMLInputElement>(null);
  const display_ref = useRef<HTMLInputElement>(null);
  const instance_ref = useRef<FlatpickrInstance | null>(null);
  const on_change_ref = useRef(onChange);
  const [fallback, set_fallback] = useState(false);

  useEffect(() => {
    on_change_ref.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (fallback) return;
    let cancelled = false;
    // ปฏิทินวางตำแหน่งครั้งเดียวตอนเปิด: เมื่อเนื้อหาด้านหลังถูกเลื่อน (แผ่นเนื้อหาเลื่อนในตัวเอง) ให้ปิด ไม่ปล่อยให้ลอยค้างผิดที่ การเลื่อนในปฏิทินเองไม่นับ
    const closeOnScroll = (event: Event) => {
      const instance = instance_ref.current;
      if (!instance?.isOpen || instance.config.static) return;
      if (event.target instanceof Node && instance.calendarContainer.contains(event.target)) return;
      instance.close();
    };
    document.addEventListener("scroll", closeOnScroll, true);
    loadFlatpickr()
      .then((flatpickr) => {
        const store = store_ref.current;
        const display = display_ref.current;
        if (cancelled || !store || !display) return;
        // ในหน้าต่าง Dialog: วางปฏิทินไว้ใต้ช่องในหน้าต่างนั้นเอง (ของนอกหน้าต่างกดไม่ได้ขณะหน้าต่างเปิด)
        const in_dialog = display.closest('[role="dialog"]') !== null;
        const sync = (_dates: unknown, _text: unknown, instance: FlatpickrInstance) => showBuddhistYear(instance);
        // ในหน้าต่าง: ปฏิทินกว้างกว่าคอลัมน์ของช่องได้ ให้เลื่อนไปทางซ้ายพอดีขอบในของหน้าต่าง แล้วเลื่อนหน้าต่างให้เห็นปฏิทินทั้งอัน
        const fitInDialog = (instance: FlatpickrInstance) => {
          const dialog = display.closest('[role="dialog"]');
          if (!dialog) return;
          requestAnimationFrame(() => {
            const calendar = instance.calendarContainer;
            calendar.style.left = "0px";
            const overflow = calendar.getBoundingClientRect().right - (dialog.getBoundingClientRect().right - 16);
            if (overflow > 0) calendar.style.left = `${-overflow}px`;
            calendar.scrollIntoView({ block: "nearest" });
          });
        };
        instance_ref.current = flatpickr(store, {
          locale: "th",
          dateFormat: VALUE_FORMAT,
          defaultDate: store.value || null,
          minDate: min ?? null,
          maxDate: max ?? null,
          disableMobile: true,
          clickOpens: false,
          positionElement: display,
          static: in_dialog,
          monthSelectorType: "static",
          prevArrow: "‹",
          nextArrow: "›",
          onReady: sync,
          onOpen: (dates: unknown, text: unknown, instance: FlatpickrInstance) => {
            sync(dates, text, instance);
            fitInDialog(instance);
          },
          onMonthChange: sync,
          onYearChange: sync,
          onChange: (_dates: unknown, text: string) => on_change_ref.current(text),
        });
      })
      .catch(() => {
        if (!cancelled) set_fallback(true);
      });
    return () => {
      cancelled = true;
      document.removeEventListener("scroll", closeOnScroll, true);
      instance_ref.current?.destroy();
      instance_ref.current = null;
    };
    // สร้างครั้งเดียวต่อช่อง ค่าที่เปลี่ยนภายหลังส่งให้ instance ใน effect ด้านล่าง
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fallback]);

  useEffect(() => {
    instance_ref.current?.setDate(value || null, false);
  }, [value]);
  useEffect(() => {
    instance_ref.current?.set("minDate", min ?? null);
    instance_ref.current?.set("maxDate", max ?? null);
  }, [min, max]);

  const icon = <CalendarDays className="pointer-events-none absolute top-1/2 left-2.5 z-10 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />;

  if (fallback) {
    return (
      <div className={cn("relative w-full", className)}>
        {icon}
        <Input id={id} type="date" value={value} onChange={(event) => onChange(event.target.value)} min={min} max={max} disabled={disabled} className={cn("pl-8", size === "lg" && "h-10")} {...rest} />
      </div>
    );
  }

  return (
    <div className={cn("relative w-full", className)}>
      {icon}
      <Input
        ref={display_ref}
        id={id}
        type="text"
        readOnly
        value={displayDate(value)}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        aria-haspopup="dialog"
        className={cn("cursor-pointer pl-8", size === "lg" && "h-10")}
        onClick={() => instance_ref.current?.open()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
            event.preventDefault();
            instance_ref.current?.open();
          } else if (event.key === "Escape") {
            instance_ref.current?.close();
          }
        }}
        {...rest}
      />
      {/* ช่องเก็บค่าของ Flatpickr (Flatpickr เปลี่ยน type เป็น text เอง จึงซ่อนด้วย CSS) */}
      <input ref={store_ref} type="hidden" defaultValue={value} tabIndex={-1} aria-hidden="true" className="hidden" />
    </div>
  );
}
