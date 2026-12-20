"use client";

import { useMemo, useState } from "react";
import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { cn } from "@/lib/utils";
import { CheckIcon, ChevronsUpDownIcon, SearchIcon, XIcon } from "@/components/ui/icons";

/**
 * Dropdown แบบพิมพ์ค้นหาได้: หน้าตาเหมือน Select แต่เปิดแล้วมีช่องค้นหาอยู่บนรายการ
 * ใช้เมื่อรายการยาวจนเลื่อนหาไม่สะดวก (ประมาณ 8 รายการขึ้นไป เช่น โรงเรียน จังหวัด บุคลากร) รายการสั้นใช้ Select
 *
 *   เลือกค่าเดียว:  <Combobox id="school" items={SCHOOLS} value={school} onChange={set_school} placeholder="เลือกโรงเรียน" clearable />
 *   เลือกหลายค่า:  <MultiCombobox id="schools" items={SCHOOLS} value={schools} onChange={set_schools} placeholder="เลือกโรงเรียน" />
 *
 * items เป็น { value, label } ค้นจาก label, description, group และ keywords (คำค้นเพิ่มที่ไม่แสดง เช่น ชื่อย่อหรือรหัส)
 * จัดกลุ่ม: ใส่ group ในแต่ละรายการ รายการที่ group เดียวกันอยู่ใต้หัวข้อเดียวกัน (ลำดับกลุ่มตามที่พบครั้งแรกใน items) ไม่ต้องตั้งค่าอื่น
 */
export type ComboboxItem = {
  value: string;
  label: string;
  /** บรรทัดรองใต้ชื่อ (ค้นหาได้) */
  description?: string;
  /** คำค้นเพิ่มที่ไม่แสดงบนจอ */
  keywords?: string;
  /** ของนำหน้าชื่อในรายการ (เช่น ตราหรือรูปเล็ก) */
  icon?: React.ReactNode;
  /** ป้ายท้ายแถวในรายการ (เช่น Badge บอกสถานะของตัวเลือก) ไม่แสดงในช่องที่เลือกแล้ว */
  badge?: React.ReactNode;
  /** ชื่อกลุ่ม (หัวข้อในรายการ ค้นหาได้) รายการที่ไม่ใส่จะอยู่บนสุดโดยไม่มีหัวข้อ */
  group?: string;
  disabled?: boolean;
};

type CommonProps = {
  items: readonly ComboboxItem[];
  id?: string;
  /** ชื่อช่องเมื่อส่งฟอร์มแบบ HTML (ค่าที่ส่งคือ value ของรายการ) */
  name?: string;
  placeholder?: string;
  search_placeholder?: string;
  empty_text?: string;
  disabled?: boolean;
  required?: boolean;
  "aria-invalid"?: boolean;
  className?: string;
};

type ComboboxProps = CommonProps & {
  /** value ของรายการที่เลือก หรือ null เมื่อยังไม่เลือก */
  value: string | null;
  onChange: (value: string | null) => void;
  /** แสดงปุ่มล้างค่าเมื่อเลือกแล้ว */
  clearable?: boolean;
  /** ของนำหน้าข้อความในช่อง เช่น ไอคอนค้นหา */
  leading?: React.ReactNode;
  /** lg = สูง h-10 เท่ารางแท็บ ใช้กับช่องเลือกที่วางบนหน้า (แถวตัวกรอง ข้างแท็บ) */
  size?: "sm" | "default" | "lg";
  /** ให้พิมพ์ค่าที่ไม่อยู่ในรายการได้: ขึ้นรายการ “ใช้ …” ใต้ช่องค้นหา (items เป็นแค่ค่าแนะนำ) ค่าที่เคยใส่ไว้แต่ไม่อยู่ในรายการยังแสดงในช่อง */
  allow_custom?: boolean;
  /** ใช้คู่กับ allow_custom: คำที่พิมพ์ยาวเกินนี้ไม่ขึ้นรายการ “ใช้ …” (ให้ช่องเก็บค่าที่ยาวเกินกำหนดไม่ได้) */
  custom_max_length?: number;
  /**
   * ค้นฝั่ง Server: ส่งข้อความในช่องค้นหาออกมาทุกครั้งที่พิมพ์ (ผู้ใช้เรียกหน่วงเวลาเอง) และไม่กรองรายการซ้ำในเครื่อง
   * items ต้องเป็นผลที่ Server ตอบแล้ว · ปล่อย `value` เป็น null ได้ (ใช้เป็นช่องค้นหาแล้วเติมช่องอื่นเมื่อเลือก)
   */
  on_search?: (text: string) => void;
};

type MultiComboboxProps = CommonProps & {
  /** value ของรายการที่เลือก เรียงตามลำดับที่เลือก ([] = ยังไม่เลือก) */
  value: readonly string[];
  onChange: (value: string[]) => void;
  /** เลือกได้ไม่เกินกี่รายการ (ไม่กำหนด = ไม่จำกัด) ครบแล้วรายการที่เหลือกดไม่ได้ */
  max_selected?: number;
  /** lg = สูง h-10 เท่ารางแท็บ ใช้กับช่องเลือกที่วางบนหน้า (แถวตัวกรอง ข้างแท็บ) */
  size?: "default" | "lg";
};

function matches(item: ComboboxItem, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return true;
  return `${item.label} ${item.description ?? ""} ${item.group ?? ""} ${item.keywords ?? ""}`.toLocaleLowerCase().includes(needle);
}

type ItemGroup = { value: string; items: ComboboxItem[] };

/** รวมรายการเป็นกลุ่มตาม group (คืน null เมื่อไม่มีรายการไหนใส่ group = แสดงเป็นรายการเรียบ) */
function groupItems(items: readonly ComboboxItem[]): ItemGroup[] | null {
  if (!items.some((item) => item.group)) return null;
  const groups = new Map<string, ComboboxItem[]>();
  // รายการที่ไม่มีกลุ่มอยู่บนสุด
  if (items.some((item) => !item.group)) groups.set("", []);
  for (const item of items) {
    const key = item.group ?? "";
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return [...groups].map(([value, list]) => ({ value, items: list }));
}

const isSameItem = (a: ComboboxItem, b: ComboboxItem) => a.value === b.value;
const itemLabel = (item: ComboboxItem) => item.label;
const itemValue = (item: ComboboxItem) => item.value;

const TRIGGER_CLASS =
  "flex w-full cursor-pointer items-center justify-between gap-1.5 rounded-lg border border-input bg-card pr-2 pl-2.5 text-left text-sm transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-popup-open:border-ring data-popup-open:ring-3 data-popup-open:ring-ring/50";

const CLEAR_CLASS =
  "absolute top-1/2 right-8 flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

function TriggerIcon() {
  return <ComboboxPrimitive.Icon render={<ChevronsUpDownIcon className="pointer-events-none size-4 shrink-0 text-muted-foreground" />} />;
}

/** แผ่นรายการที่เปิดใต้ช่อง: ช่องค้นหา + รายการ (ใช้ร่วมกันทั้งแบบเลือกค่าเดียวและหลายค่า) */
function ComboboxPanel({
  label,
  grouped,
  search_placeholder,
  empty_text,
  isItemDisabled,
  footer,
}: {
  label: string;
  /** true = items ของ Root เป็นกลุ่ม ({ value, items }) */
  grouped: boolean;
  search_placeholder: string;
  empty_text: string;
  isItemDisabled?: (item: ComboboxItem) => boolean;
  footer?: React.ReactNode;
}) {
  const renderItem = (item: ComboboxItem) => (
    <ComboboxPrimitive.Item
      key={item.value}
      value={item}
      disabled={item.disabled || (isItemDisabled?.(item) ?? false)}
      className="relative flex w-full cursor-pointer items-center gap-2 rounded-md py-2 pr-9 pl-3 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-selected:font-medium data-disabled:pointer-events-none data-disabled:opacity-50"
    >
      {item.icon}
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{item.label}</span>
        {item.description ? <span className="truncate text-xs font-normal text-muted-foreground">{item.description}</span> : null}
      </span>
      {item.badge ? <span className="ml-auto shrink-0">{item.badge}</span> : null}
      <ComboboxPrimitive.ItemIndicator className="pointer-events-none absolute right-3 flex size-4 items-center justify-center text-primary">
        <CheckIcon className="size-4" />
      </ComboboxPrimitive.ItemIndicator>
    </ComboboxPrimitive.Item>
  );

  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner side="bottom" align="start" sideOffset={4} className="isolate z-50 outline-none">
        <ComboboxPrimitive.Popup
          data-slot="combobox-content"
          aria-label={label}
          className="flex max-h-[min(22rem,var(--available-height))] w-(--anchor-width) max-w-(--available-width) min-w-56 origin-(--transform-origin) flex-col overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
        >
          <div className="flex shrink-0 items-center gap-2 border-b border-border px-3">
            <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
            {/* text-base บนจอสัมผัส กัน iOS ซูมหน้าเมื่อโฟกัสช่องกรอก */}
            <ComboboxPrimitive.Input
              placeholder={search_placeholder}
              className="h-10 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
            />
          </div>
          <ComboboxPrimitive.Empty className="px-3 py-6 text-center text-sm text-muted-foreground empty:hidden">{empty_text}</ComboboxPrimitive.Empty>
          <ComboboxPrimitive.List className="min-h-0 flex-1 scroll-py-1.5 overflow-y-auto overscroll-contain p-1.5 outline-none data-empty:hidden">
            {grouped
              ? (group: ItemGroup) => (
                  <ComboboxPrimitive.Group key={group.value} items={group.items} className="block not-first:mt-1 not-first:border-t not-first:border-border not-first:pt-1">
                    {group.value ? (
                      <ComboboxPrimitive.GroupLabel className="px-3 pt-1.5 pb-1 text-xs font-medium text-muted-foreground select-none">{group.value}</ComboboxPrimitive.GroupLabel>
                    ) : null}
                    <ComboboxPrimitive.Collection>{renderItem}</ComboboxPrimitive.Collection>
                  </ComboboxPrimitive.Group>
                )
              : renderItem}
          </ComboboxPrimitive.List>
          {footer}
        </ComboboxPrimitive.Popup>
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  );
}

function Combobox({
  items,
  value,
  onChange,
  id,
  name,
  placeholder = "เลือกรายการ",
  search_placeholder = "พิมพ์เพื่อค้นหา",
  empty_text = "ไม่พบรายการที่ค้นหา",
  clearable = false,
  leading,
  disabled = false,
  required = false,
  "aria-invalid": invalid,
  size = "default",
  allow_custom = false,
  custom_max_length,
  on_search,
  className,
}: ComboboxProps) {
  const [query, set_query] = useState("");
  const typed = query.trim();
  // allow_custom: ค่าปัจจุบันที่ไม่อยู่ในรายการและคำที่กำลังพิมพ์ กลายเป็นรายการเพิ่ม
  const all_items = useMemo<readonly ComboboxItem[]>(() => {
    if (!allow_custom) return items;
    const current: ComboboxItem[] = [];
    const typed_items: ComboboxItem[] = [];
    if (value && !items.some((item) => item.value === value)) current.push({ value, label: value });
    // รายการ “ใช้ …” ต่อท้ายรายการจริง (กด Enter แล้วได้รายการที่ตรงก่อน) รายการแบบจัดกลุ่มใส่ไว้ในกลุ่มของตัวเอง
    if (typed && typed !== value && (custom_max_length === undefined || typed.length <= custom_max_length) && !items.some((item) => item.label === typed)) {
      typed_items.push({ value: typed, label: `ใช้ “${typed}”`, ...(items.some((item) => item.group) ? { group: "ค่าที่พิมพ์" } : {}) });
    }
    return current.length > 0 || typed_items.length > 0 ? [...current, ...items, ...typed_items] : items;
  }, [allow_custom, custom_max_length, items, value, typed]);
  const selected = all_items.find((item) => item.value === value) ?? null;
  const groups = useMemo(() => groupItems(all_items), [all_items]);

  return (
    <ComboboxPrimitive.Root<ComboboxItem>
      items={groups ?? (all_items as ComboboxItem[])}
      {...(allow_custom || on_search
        ? {
            onInputValueChange: (text: string) => {
              if (allow_custom) set_query(text);
              on_search?.(text);
            },
          }
        : {})}
      value={selected}
      onValueChange={(item) => onChange(item?.value ?? null)}
      isItemEqualToValue={isSameItem}
      itemToStringLabel={itemLabel}
      itemToStringValue={itemValue}
      filter={on_search ? null : matches}
      autoHighlight
      disabled={disabled}
      required={required}
      {...(name ? { name } : {})}
    >
      <div data-slot="combobox" className={cn("relative w-full", className)}>
        <ComboboxPrimitive.Trigger
          id={id}
          data-size={size}
          aria-invalid={invalid}
          className={cn(TRIGGER_CLASS, "py-2 whitespace-nowrap data-[size=default]:h-8 data-[size=lg]:h-10 data-[size=sm]:h-7", !selected && "text-muted-foreground")}
        >
          {leading}
          <span className={cn("min-w-0 flex-1 truncate", clearable && selected && "pr-6")}>
            <ComboboxPrimitive.Value placeholder={placeholder} />
          </span>
          <TriggerIcon />
        </ComboboxPrimitive.Trigger>
        {clearable && selected && !disabled ? (
          <ComboboxPrimitive.Clear aria-label="ล้างค่าที่เลือก" className={CLEAR_CLASS}>
            <XIcon className="size-3.5" />
          </ComboboxPrimitive.Clear>
        ) : null}
      </div>
      <ComboboxPanel label={placeholder} grouped={groups !== null} search_placeholder={search_placeholder} empty_text={empty_text} />
    </ComboboxPrimitive.Root>
  );
}

/** Dropdown แบบพิมพ์ค้นหาได้ เลือกได้หลายค่า: แผ่นรายการเปิดค้างให้ติ๊กต่อได้ ช่องบอกจำนวนที่เลือก ค่าที่เลือกแสดงเป็นป้ายครบทุกรายการใต้ช่อง เอาออกด้วย × บนป้ายหรือกดรายการซ้ำ */
function MultiCombobox({
  items,
  value,
  onChange,
  id,
  name,
  placeholder = "เลือกรายการ",
  search_placeholder = "พิมพ์เพื่อค้นหา",
  empty_text = "ไม่พบรายการที่ค้นหา",
  max_selected,
  disabled = false,
  required = false,
  "aria-invalid": invalid,
  size = "default",
  className,
}: MultiComboboxProps) {
  // เรียงตามลำดับที่เลือก และข้าม value ที่ไม่มีในรายการแล้ว
  const selected = value.flatMap((v) => items.find((item) => item.value === v) ?? []);
  const full = max_selected !== undefined && selected.length >= max_selected;
  const groups = useMemo(() => groupItems(items), [items]);

  return (
    <ComboboxPrimitive.Root<ComboboxItem, true>
      multiple
      items={groups ?? (items as ComboboxItem[])}
      value={selected}
      onValueChange={(next) => onChange(next.map(itemValue))}
      isItemEqualToValue={isSameItem}
      itemToStringLabel={itemLabel}
      itemToStringValue={itemValue}
      filter={matches}
      disabled={disabled}
      required={required}
      {...(name ? { name } : {})}
    >
      <div data-slot="combobox" className={cn("flex w-full flex-col gap-2", className)}>
        <div className="relative w-full">
          <ComboboxPrimitive.Trigger
            id={id}
            aria-invalid={invalid}
            className={cn(TRIGGER_CLASS, size === "lg" ? "h-10" : "h-8", "py-2 whitespace-nowrap", selected.length === 0 && "text-muted-foreground")}
          >
            <span className={cn("min-w-0 flex-1 truncate", selected.length > 0 && "pr-6")}>
              {selected.length === 0 ? placeholder : `เลือกแล้ว ${selected.length} รายการ`}
            </span>
            <TriggerIcon />
          </ComboboxPrimitive.Trigger>
          {selected.length > 0 && !disabled ? (
            <ComboboxPrimitive.Clear aria-label="ล้างค่าที่เลือกทั้งหมด" className={CLEAR_CLASS}>
              <XIcon className="size-3.5" />
            </ComboboxPrimitive.Clear>
          ) : null}
        </div>
        {/* รายการที่เลือกอยู่นอกช่อง แสดงครบทุกรายการ แต่ละป้ายมีปุ่มเอาออก */}
        {selected.length > 0 ? (
          <ul data-slot="combobox-selected" aria-label="รายการที่เลือก" className="flex flex-wrap gap-1.5">
            {selected.map((item) => (
              <li key={item.value} className="flex max-w-full items-center rounded-md bg-primary/10 py-1 pl-2 text-xs font-medium text-primary">
                <span className="truncate">{item.label}</span>
                {disabled ? (
                  <span className="w-2" />
                ) : (
                  <button
                    type="button"
                    aria-label={`เอา ${item.label} ออก`}
                    className="mx-1 flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm text-primary/70 transition-colors outline-none hover:bg-primary/20 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60"
                    onClick={() => onChange(value.filter((v) => v !== item.value))}
                  >
                    <XIcon className="size-3" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <ComboboxPanel
        label={placeholder}
        grouped={groups !== null}
        search_placeholder={search_placeholder}
        empty_text={empty_text}
        isItemDisabled={(item) => full && !value.includes(item.value)}
        footer={
          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground">
            <span>
              เลือกแล้ว {selected.length}
              {max_selected !== undefined ? ` / ${max_selected}` : ""} รายการ
            </span>
            {full ? <span>ครบจำนวนแล้ว</span> : null}
          </div>
        }
      />
    </ComboboxPrimitive.Root>
  );
}

export { Combobox, MultiCombobox };
