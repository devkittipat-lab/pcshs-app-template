import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * แผงตัวกรองของรายการ (ช่องเลือกหลายช่อง + ช่องค้นหา) ในการ์ดขาว ตามแบบร่างส่วนเนื้อหา 2026-12-10:
 * แผ่นพื้นอ่อน มุม 14 (rounded-xl) ช่องใน 14/16 (มือถือ 12) ช่องห่างกัน 12 ไม่มีเส้นขอบ
 * วางในการ์ดเท่านั้น (บนพื้นหน้าเทาจะกลืน) จำนวนคอลัมน์ใส่ที่ className เช่น "sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_minmax(0,1.6fr)]"
 * ช่องเลือกข้างในใช้ size="lg" (สูง 40) ช่องค้นหาใส่ h-10 ให้เท่ากัน · แถวแนวนอนแบบอื่นส่ง "flex flex-col sm:flex-row sm:items-end" แทน grid ได้
 */
export function FilterPanel({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="filter-panel" className={cn("grid gap-3 rounded-xl bg-muted/70 p-3 sm:px-4 sm:pt-3.5 sm:pb-4", className)} {...props} />;
}
