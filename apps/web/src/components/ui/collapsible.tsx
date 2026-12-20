"use client"

import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible"
import { cn } from "@/lib/utils"

function Collapsible({ ...props }: CollapsiblePrimitive.Root.Props) {
  return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />
}

function CollapsibleTrigger({ ...props }: CollapsiblePrimitive.Trigger.Props) {
  return (
    <CollapsiblePrimitive.Trigger data-slot="collapsible-trigger" {...props} />
  )
}

const SLIDE =
  "h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none"

// กาง/พับแบบเลื่อนขึ้นลง (ผู้ใช้ขอ 2026-12-08): ความสูงไล่จาก 0 ถึงความสูงจริงของเนื้อหา (--collapsible-panel-height ของ Base UI)
function CollapsibleContent({ className, ...props }: CollapsiblePrimitive.Panel.Props) {
  return (
    <CollapsiblePrimitive.Panel
      data-slot="collapsible-content"
      className={
        typeof className === "function"
          ? (state) => cn(SLIDE, className(state))
          : cn(SLIDE, className)
      }
      {...props}
    />
  )
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent }
