import type { ReactNode } from "react";
import type { AppIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/**
 * หัวหน้าแบบมาตรฐานของหน้าในระบบงาน: ไทล์ไอคอน ชื่อหน้า คำอธิบาย และปุ่มหลักด้านขวา
 * จอแคบ: ปุ่มลงมาอยู่ใต้หัวข้อและกว้างเต็มแถว (ใส่ w-full sm:w-auto ที่ปุ่ม) หน้าที่ต้องการหัวเด่นเต็มแถบใช้ PageHero แทน
 */
export function PageHeader({
  icon: Icon,
  title,
  description,
  children,
  className,
}: {
  icon: AppIcon;
  title: ReactNode;
  description?: ReactNode;
  /** ปุ่มหรือของด้านขวา */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-3", className)}>
      <div className="flex min-w-0 items-center gap-3.5">
        <span data-active="" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-[0_8px_20px_-10px_var(--primary)]">
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-2xl leading-tight font-semibold tracking-tight">{title}</h1>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      {children ? <div className="flex w-full gap-2 *:flex-1 sm:w-auto sm:*:flex-none">{children}</div> : null}
    </div>
  );
}
