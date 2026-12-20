"use client";

import { useRef, useState } from "react";
import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete";
import { cn } from "@/lib/utils";

/**
 * ช่องพิมพ์อิสระที่มีรายการแนะนำ (ต่างจาก Combobox ที่ต้องเลือกจากรายการ): พิมพ์อะไรก็ได้ ค่าในช่องคือข้อความที่พิมพ์
 * เลือกรายการแนะนำแล้วเรียก onPick ให้ผู้เรียกเติมช่องนี้และช่องอื่นเอง (เช่น ค้นชื่อคนแล้วเติมตำแหน่งและสังกัดให้)
 *
 *   <Autocomplete id="name" value={name} onChange={set_name} items={suggestions} onPick={(item) => fill(item.value)} onOpenChange={(open) => open && load(name)} />
 *
 * items คือรายการที่จะแสดงตามนั้น (ไม่กรองซ้ำในเครื่อง) ค้นจาก Server หรือกรองเองก่อนส่งเข้ามา
 * เปิดรายการเมื่อโฟกัส คลิก หรือพิมพ์ · ลูกศรขึ้นลงเลือก Enter ใช้รายการที่เลือก Esc ปิดรายการโดยไม่ล้างข้อความ
 * ไม่มีรายการและไม่มี status = ไม่เปิดแผ่นรายการ (เช่น ค้นไม่สำเร็จ) · status แสดงแทนรายการเมื่อว่าง (เช่น “กำลังค้นหา…”)
 */
export type AutocompleteItem = {
  /** key ของรายการ (ไม่แสดง ไม่ซ้ำกันในชุด) */
  value: string;
  label: string;
  /** บรรทัดรองใต้ชื่อ */
  description?: string;
  /** ของนำหน้าชื่อ เช่น ตราหรือรูปเล็ก */
  icon?: React.ReactNode;
};

type AutocompleteProps = {
  id?: string;
  /** ข้อความในช่อง */
  value: string;
  /** ผู้ใช้พิมพ์ (ไม่เรียกตอนเลือกรายการ) */
  onChange: (text: string) => void;
  items: readonly AutocompleteItem[];
  /** ผู้ใช้เลือกรายการ (คลิก แตะ หรือ Enter) ผู้เรียกต้องตั้ง value เอง */
  onPick: (item: AutocompleteItem) => void;
  /** แผ่นรายการเปิดหรือปิด (ใช้เริ่มโหลดรายการตอนเปิด) */
  onOpenChange?: (open: boolean) => void;
  /** ข้อความแทนรายการเมื่อ items ว่าง null = ไม่เปิดแผ่นรายการ */
  status?: React.ReactNode;
  /** ชื่อของรายการสำหรับโปรแกรมอ่านหน้าจอ */
  list_label?: string;
  placeholder?: string;
  maxLength?: number;
  disabled?: boolean;
  "aria-invalid"?: boolean;
  "aria-label"?: string;
  className?: string;
};

/** หน้าตาเดียวกับ Input ของชุดกลาง (text-base บนจอสัมผัส กัน iOS ซูมหน้า) */
const INPUT_CLASS =
  "h-8 w-full min-w-0 rounded-lg border border-input bg-card px-2.5 py-1 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm";

const itemKey = (item: AutocompleteItem) => item.value;

function Autocomplete({
  id,
  value,
  onChange,
  items,
  onPick,
  onOpenChange,
  status = null,
  list_label = "รายการแนะนำ",
  placeholder,
  maxLength,
  disabled = false,
  "aria-invalid": invalid,
  "aria-label": aria_label,
  className,
}: AutocompleteProps) {
  const [open, set_open] = useState(false);
  // ค่าล่าสุดแบบไม่รอ render (โฟกัสกับ Base UI อาจขอเปิดซ้ำในจังหวะเดียวกัน ให้แจ้ง onOpenChange ครั้งเดียว)
  const open_ref = useRef(false);
  const change_open = (next: boolean) => {
    if (next === open_ref.current) return;
    open_ref.current = next;
    set_open(next);
    onOpenChange?.(next);
  };
  const has_content = items.length > 0 || status !== null;

  return (
    <AutocompletePrimitive.Root<AutocompleteItem>
      items={items as AutocompleteItem[]}
      filter={null}
      value={value}
      onValueChange={(text, details) => {
        // เลือกรายการ: Base UI ส่ง key ของรายการมา ให้ผู้เรียกเติมเอง · พิมพ์: ส่งข้อความต่อ
        // เหตุอื่น (Esc ตอนปิดรายการ ฯลฯ) Base UI จะล้างข้อความ ไม่รับ ให้ข้อความที่พิมพ์ไว้อยู่ต่อ
        if (details.reason === "item-press") {
          const picked = items.find((item) => item.value === text);
          if (picked) onPick(picked);
          return;
        }
        if (details.reason === "input-change") onChange(text);
      }}
      itemToStringValue={itemKey}
      open={open && has_content}
      onOpenChange={(next) => change_open(next)}
      openOnInputClick
      disabled={disabled}
    >
      <AutocompletePrimitive.Input
        id={id}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-invalid={invalid}
        aria-label={aria_label}
        autoComplete="off"
        onFocus={() => change_open(true)}
        // ออกจากช่องแล้วปิดเสมอ (รวมตอนที่แผ่นรายการยังไม่แสดงเพราะยังไม่มีรายการ) ผลที่มาทีหลังจะได้ไม่เปิดรายการค้างไว้
        onBlur={() => change_open(false)}
        className={cn(INPUT_CLASS, className)}
      />
      <AutocompletePrimitive.Portal>
        <AutocompletePrimitive.Positioner side="bottom" align="start" sideOffset={4} className="isolate z-50 outline-none">
          <AutocompletePrimitive.Popup
            data-slot="autocomplete-content"
            aria-label={list_label}
            className="flex max-h-[min(22rem,var(--available-height))] w-(--anchor-width) max-w-(--available-width) min-w-[min(20rem,var(--available-width))] origin-(--transform-origin) flex-col overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
          >
            {items.length === 0 && status !== null ? (
              <div role="status" className="px-3 py-4 text-center text-sm text-muted-foreground">
                {status}
              </div>
            ) : null}
            <AutocompletePrimitive.List className="min-h-0 flex-1 scroll-py-1.5 overflow-y-auto overscroll-contain p-1.5 outline-none data-empty:hidden">
              {(item: AutocompleteItem) => (
                <AutocompletePrimitive.Item
                  key={item.value}
                  value={item}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50"
                >
                  {item.icon}
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{item.label}</span>
                    {item.description ? <span className="truncate text-xs text-muted-foreground">{item.description}</span> : null}
                  </span>
                </AutocompletePrimitive.Item>
              )}
            </AutocompletePrimitive.List>
          </AutocompletePrimitive.Popup>
        </AutocompletePrimitive.Positioner>
      </AutocompletePrimitive.Portal>
    </AutocompletePrimitive.Root>
  );
}

export { Autocomplete };
