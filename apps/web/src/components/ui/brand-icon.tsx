import { cn } from "@/lib/utils";
import { BRAND_ICONS } from "./brand-icons.data";

/**
 * โลโก้แบรนด์ภายนอก (LINE, Gmail, Google Drive, Social ต่างๆ) สำหรับปุ่มหรือลิงก์ที่พาไปบริการนั้น
 * ไอคอนของระบบเราเองใช้ Solar ผ่าน @/components/ui/icons เท่านั้น BrandIcon ใช้เฉพาะเมื่อต้องอ้างถึงแบรนด์ภายนอก
 *
 *   <BrandIcon name="line" />                     สีของแบรนด์ ขนาด 20px
 *   <BrandIcon name="googledrive" className="size-6" />
 *   <BrandIcon name="x" mono />                    สีตามตัวอักษรรอบข้าง (currentColor) เช่น ในปุ่มสีเข้ม
 *
 * รูปมาจาก Simple Icons (สีเดียวต่อแบรนด์) ฝังไว้ใน brand-icons.data.ts เพิ่มแบรนด์ด้วย scripts/gen-brand-icons.mjs
 * รูปเป็นเครื่องหมายการค้าของเจ้าของแบรนด์: ไม่บิด ไม่เปลี่ยนสีเป็นสีอื่น (นอกจาก mono) และไม่ใช้เป็นไอคอนของฟังก์ชันในระบบเรา
 */
export type BrandName = keyof typeof BRAND_ICONS;

export const BRAND_NAMES = Object.keys(BRAND_ICONS) as BrandName[];

/** ชื่อแบรนด์ตามที่เจ้าของเขียน เช่น "Google Drive" */
export function brandTitle(name: BrandName): string {
  return BRAND_ICONS[name].title;
}

type BrandIconProps = {
  name: BrandName;
  /** true = ใช้สีตัวอักษรรอบข้างแทนสีแบรนด์ */
  mono?: boolean;
  /** ใส่เมื่อไอคอนอยู่ลำพังไม่มีข้อความกำกับ (ให้โปรแกรมอ่านจออ่านชื่อ) ไม่ใส่ = ไอคอนประดับ */
  label?: string;
  className?: string;
};

export function BrandIcon({ name, mono = false, label, className }: BrandIconProps) {
  const icon = BRAND_ICONS[name];
  return (
    <svg
      data-slot="brand-icon"
      viewBox="0 0 24 24"
      fill={mono ? "currentColor" : icon.hex}
      className={cn("size-5 shrink-0", className)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <path d={icon.path} />
    </svg>
  );
}
