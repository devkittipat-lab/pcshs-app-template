"use client";

import { ChevronDown, KeyRound, MousePointerClick, Undo2 } from "@/components/ui/icons";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { CENTRAL_NAME } from "@/lib/app-info";

const STEPS = [
  { icon: MousePointerClick, title: "กดปุ่มเข้าสู่ระบบ", detail: `ไปหน้าของ ${CENTRAL_NAME}` },
  { icon: KeyRound, title: "ยืนยันตัวตน", detail: "ที่ระบบกลางเท่านั้น แอปนี้ไม่เห็นรหัสผ่าน" },
  { icon: Undo2, title: "กลับมาอัตโนมัติ", detail: "พร้อมสิทธิ์ที่ผู้ดูแลกำหนด" },
] as const;

/** ขั้นตอนการเข้าสู่ระบบ: อยู่ใต้การ์ดเข้าสู่ระบบ (นอกการ์ด ไม่มีกรอบ) ย่อไว้ก่อน กดเพื่อขยายดู timeline 3 ขั้น */
export function LoginSteps() {
  return (
    <Collapsible className="flex flex-col items-center">
      <CollapsibleTrigger className="group inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 data-panel-open:text-primary">
        ขั้นตอนการเข้าสู่ระบบ
        <ChevronDown className="size-4 transition-transform duration-200 group-data-panel-open:rotate-180" aria-hidden="true" />
      </CollapsibleTrigger>
      <CollapsibleContent className="h-(--collapsible-panel-height) w-full overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0">
        <ol className="grid grid-cols-3 pt-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="relative flex flex-col items-center px-1 text-center">
              {/* เส้นเชื่อมไปขั้นถัดไป (จากกลางจุดนี้ถึงกลางจุดถัดไป) */}
              {index < STEPS.length - 1 ? <span aria-hidden="true" className="absolute top-4 left-1/2 h-px w-full bg-primary/20" /> : null}
              <span className="relative grid size-8 place-items-center rounded-full bg-card text-primary shadow-sm ring-1 ring-foreground/8">
                <step.icon className="size-4" aria-hidden="true" />
              </span>
              <p className="mt-2 text-xs font-medium">
                {index + 1}. {step.title}
              </p>
              <p className="mt-0.5 text-[0.6875rem] leading-snug text-muted-foreground">{step.detail}</p>
            </li>
          ))}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  );
}
