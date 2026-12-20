import type { ReactNode } from "react";
import { Database } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/**
 * spinner วงแหวน SVG หมุน (ใช้ในปุ่มหรือข้างข้อความ): ขนาดตาม font-size (1em) สีตามตัวอักษร (currentColor)
 * ต้องมีข้อความกำกับเสมอ เช่น "กำลังบันทึก…" (ตัว spinner เป็น aria-hidden)
 */
export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("size-[1em] shrink-0 animate-spin [animation-duration:0.8s] motion-reduce:[animation-duration:2.4s]", className)}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.22" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** คลาสให้เนื้อหาค่อยๆ ปรากฏหลังโหลดเสร็จ (ไม่โผล่ขึ้นมาทันที) ใช้กับกล่องนอกสุดของเนื้อหาที่มาแทนตัวโหลด */
export const FADE_IN = "animate-[fade-in_0.6s_ease-out_both] motion-reduce:animate-none";

/** ห่อเนื้อหาที่มาแทนตัวโหลด ให้ค่อยๆ ปรากฏ */
export function FadeIn({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(FADE_IN, className)}>{children}</div>;
}

/**
 * ตัวโหลดแบบเต็มพื้นที่: วงแหวนสองชั้นหมุนสวนกัน ตรงกลางเป็นไอคอน (ค่าเริ่มต้น = ฐานข้อมูล) พร้อมข้อความ
 * ใช้ระหว่างรอข้อมูลจาก API ทั้งหน้าหรือทั้งการ์ด
 * - message: ข้อความหลัก (ค่าเริ่มต้น "กำลังเชื่อมต่อฐานข้อมูล")
 * - detail: ข้อความรองใต้ข้อความหลัก
 * - icon: ไอคอนตรงกลาง เช่น <ShieldCheck /> ตอนตรวจสิทธิ์
 * - full: เต็มความสูงจอ (ใช้ก่อนโครงหน้าขึ้น)
 */
export function Loading({
  message = "กำลังเชื่อมต่อฐานข้อมูล",
  detail,
  icon,
  full = false,
  className,
}: {
  message?: string;
  detail?: ReactNode;
  icon?: ReactNode;
  full?: boolean;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("flex animate-[fade-in_0.3s_ease-out_both] flex-col items-center justify-center gap-4 text-center motion-reduce:animate-none", full ? "min-h-dvh bg-cream px-6" : "py-12", className)}
    >
      <span className="relative grid size-16 place-items-center text-primary">
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className="absolute inset-0 size-full">
          <circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="4" opacity="0.12" />
          <g className="origin-center animate-spin [animation-duration:1.1s] motion-reduce:[animation-duration:3s]">
            <path d="M60 32a28 28 0 0 0-28-28" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          </g>
          <g className="origin-center animate-spin [animation-direction:reverse] [animation-duration:1.7s] motion-reduce:animate-none">
            <path d="M12 32a20 20 0 0 0 20 20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
          </g>
        </svg>
        <span className="grid size-8 place-items-center [&>svg]:size-5">{icon ?? <Database aria-hidden="true" />}</span>
      </span>
      <div>
        <p className="font-medium text-foreground">
          {message}
          <span aria-hidden="true" className="inline-flex w-[1.2em] justify-start">
            <span className="inline-block animate-[loading-dots_1.2s_steps(4,end)_infinite] overflow-hidden align-bottom whitespace-nowrap motion-reduce:animate-none">...</span>
          </span>
        </p>
        {detail ? <p className="mt-0.5 text-sm text-muted-foreground">{detail}</p> : null}
      </div>
    </div>
  );
}
