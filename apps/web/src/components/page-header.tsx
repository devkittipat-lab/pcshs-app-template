import type { ReactNode } from "react";
import { PageStar } from "@/components/dashboard/pin-star";
import type { AppIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/**
 * หัวหน้าแบบมาตรฐานของหน้าในระบบงาน (ตรงกับเว็บหลัก):
 * แถบการ์ดขาวมุม 18 ซ้ายเป็นกล่องไอคอน 52px มุม 14 พื้นฟ้าอ่อนมีเส้นในจางๆ ไอคอน Bold Duotone 28px (มีมิติกว่าไอคอนเส้น)
 * ชื่อหน้าตัวหนา และคำอธิบายบรรทัดเดียว ขวาเป็นปุ่มของหน้า (size="lg" สูง 40 เท่าช่องเลือก)
 * ข้างชื่อหน้ามีปุ่มดาว "ทางลัด" (PageStar) ขึ้นเองเมื่อหน้านั้นเป็นเมนูที่ผู้ใช้เห็น
 * meta = ของเล็กท้ายคำอธิบาย เช่น จำนวนรายการ (แสดงเป็นป้ายพื้นเทาอ่อน)
 * ไอคอนต้องเป็นแบบสองสไตล์ (withActive ใน components/ui/icons.tsx) กล่องไอคอนมี data-active จึงแสดง Bold Duotone เอง
 * ไอคอนเส้นเดี่ยวจะยังเป็นเส้น: ไอคอนใหม่ที่จะใช้ที่หัวหน้าต้องเพิ่มคู่ Bold Duotone ในไฟล์นั้นก่อน
 * จอแคบ: กล่องไอคอนเล็กลงเป็น 44px ปุ่มลงมาอยู่ใต้หัวข้อและกว้างเต็มแถว (ใส่ w-full sm:w-auto ที่ปุ่ม) หน้าที่ต้องการหัวเด่นเต็มแถบใช้ PageHero แทน
 */
export function PageHeader({
  icon: Icon,
  title,
  description,
  meta,
  children,
  className,
}: {
  icon: AppIcon;
  title: ReactNode;
  description?: ReactNode;
  /** ของเล็กท้ายคำอธิบาย (เช่น "ทั้งหมด 12 รายการ") แสดงเป็นป้ายพื้นเทาอ่อน */
  meta?: ReactNode;
  /** ปุ่มหรือของด้านขวา */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-2xl bg-card p-4 shadow-sm ring-1 ring-foreground/[0.04] sm:px-5", className)}>
      {/* basis-80 + grow: จอกว้างคำอธิบายยาวตัดบรรทัดเองก่อน ปุ่มของหน้าจึงอยู่ขวาแถวเดียวกัน ไม่ตกลงไปบรรทัดใหม่ (มือถือที่ว่างไม่พอ ปุ่มลงไปบรรทัดล่างเต็มแถว) */}
      <div className="flex min-w-0 grow basis-80 items-start gap-3 sm:items-center sm:gap-4">
        {/* data-active: ไอคอนสองสไตล์ (ลูกตรงของกล่องนี้) แสดงเป็น Bold Duotone ด้วยกลไกเดียวกับเมนูที่เลือกอยู่ (globals.css .app-icon-active) */}
        <span data-active="" className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/[0.09] text-primary ring-1 ring-primary/[0.08] ring-inset sm:size-13" aria-hidden="true">
          <Icon className="size-6 sm:size-7" />
        </span>
        <div className="grid min-w-0 gap-0.5">
          <div className="flex min-w-0 items-center gap-1">
            <h1 className="min-w-0 font-display text-lg/[1.625rem] font-semibold tracking-tight sm:text-xl/7">{title}</h1>
            <PageStar className="-my-2" />
          </div>
          {description || meta ? (
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
              {description ? <span className="min-w-0">{description}</span> : null}
              {meta ? <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground/70 tabular-nums">{meta}</span> : null}
            </p>
          ) : null}
        </div>
      </div>
      {children ? <div className="flex w-full flex-wrap gap-2 *:flex-1 sm:w-auto sm:*:flex-none">{children}</div> : null}
    </div>
  );
}
