"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * ตารางข้อมูล บนจอโทรศัพท์ (แคบกว่า sm) แต่ละแถวแสดงเป็นการ์ดโดยอัตโนมัติ ไม่ต้องเลื่อนตารางไปด้านข้าง
 * - ใส่ `label` ที่ TableCell ทุกช่อง (ชื่อเดียวกับหัวคอลัมน์) จะขึ้นเป็นป้ายกำกับเหนือค่าในการ์ด
 * - ช่องที่ไม่ใส่ `label` (เช่น ชื่อเรื่องของแถว) กินเต็มความกว้างการ์ด ใช้เป็นหัวการ์ด
 * - ช่องปุ่มจัดการใส่ `actions` ปุ่มจะไปอยู่แถวล่างสุดของการ์ด ชิดขวา
 * - ตารางที่ตั้งใจให้คงเป็นตารางบนโทรศัพท์ (คอลัมน์น้อย พอดีจอ) ใส่ `cards={false}`
 * - `bleed` = ตารางที่วางในช่องในของการ์ดโดยตรง (เช่น ใน CardContent): จอ sm ขึ้นไปตารางกว้างเต็มการ์ด เส้นระหว่างแถวชนขอบการ์ด
 *   ช่องแรกและช่องสุดท้ายเว้นระยะเท่าช่องในของการ์ด ข้อความคอลัมน์แรกจึงตรงแนวกับหัวการ์ด (ระยะ = --card-spacing ของ Card
 *   ถ้าการ์ดเขียนเองที่ช่องในไม่ใช่ 16px ให้ตั้ง [--table-bleed:…] ที่การ์ด) ห้ามใช้กับตารางที่ไม่ได้อยู่ในช่องในของการ์ด จะล้นออกนอกกล่อง
 * สไตล์ของโหมดการ์ดและ bleed อยู่ที่ src/globals.css (หัวข้อ "ตารางเต็มการ์ด" และ "ตารางบนโทรศัพท์")
 */
function Table({ className, cards = true, bleed = false, ...props }: React.ComponentProps<"table"> & { cards?: boolean; bleed?: boolean }) {
  return (
    <div
      data-slot="table-container"
      data-cards={cards ? "" : undefined}
      data-bleed={bleed ? "" : undefined}
      className="relative w-full overflow-x-auto"
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-sm", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b [&_tr]:border-foreground/[0.08] [&_tr]:hover:bg-transparent", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t border-foreground/10 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b border-foreground/[0.06] transition-colors hover:bg-foreground/[0.025] has-aria-expanded:bg-foreground/[0.025] data-[state=selected]:bg-muted",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-9 px-3 text-left align-middle text-xs font-medium whitespace-nowrap text-muted-foreground [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, label, actions = false, ...props }: React.ComponentProps<"td"> & { label?: string; actions?: boolean }) {
  return (
    <td
      data-slot="table-cell"
      data-label={label}
      data-actions={actions ? "" : undefined}
      className={cn(
        "px-3 py-2.5 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
