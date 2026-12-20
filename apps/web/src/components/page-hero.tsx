import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * แถบหัวหน้าสีน้ำเงิน-ขาว (สีหลักล้วน ตัวอักษรขาว ไม่ไล่เฉดไปสีอื่น) ใช้กับหน้าที่ต้องการหัวเด่น เช่น หน้าแรก
 * eyebrow = ป้ายเล็กเหนือหัวข้อ, children = เนื้อหาใต้คำอธิบาย (เช่น ป้ายข้อมูล), aside = ของด้านขวา (ซ่อนบนจอเล็ก)
 */
export function PageHero({
  eyebrow,
  title,
  description,
  children,
  aside,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden rounded-2xl bg-primary p-6 text-primary-foreground shadow-sm sm:p-8", className)}>
      <div aria-hidden className="absolute -top-20 -right-12 size-64 rounded-full bg-white/10" />
      <div aria-hidden className="absolute -right-28 -bottom-28 size-80 rounded-full bg-white/8" />
      <div className="relative flex items-center gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {eyebrow ? <span className="w-fit rounded-full bg-white/18 px-2.5 py-0.5 text-xs font-medium">{eyebrow}</span> : null}
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
          {description ? <p className="max-w-2xl text-sm text-white/85">{description}</p> : null}
          {children}
        </div>
        {aside ? <div className="hidden shrink-0 md:block">{aside}</div> : null}
      </div>
    </div>
  );
}
