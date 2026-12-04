"use client"

import * as React from "react"
import { cn } from "cn"

/**
 * ตารางข้อมูล บนจอโทรศัพท์ (แคบกว่า sm) แต่ละแถวแสดงเป็นการ์ดโดยอัตโนมัติ ไม่ต้องเลื่อนตารางไปด้านข้าง
 * - ใส่ `label` ที่ TableCell ทุกช่อง (ชื่อเดียวกับหัวคอลัมน์) จะขึ้นเป็นป้ายกำกับเหนือค่าในการ์ด
 * - ช่องที่ไม่ใส่ `label` (เช่น ชื่อเรื่องของแถว) กินเต็มความกว้างการ์ด ใช้เป็นหัวการ์ด
 * - ช่องปุ่มจัดการใส่ `actions` ปุ่มจะไปอยู่แถวล่างสุดของการ์ด ชิดขวา
 * - ตารางที่ตั้งใจให้คงเป็นตารางบนโทรศัพท์ (คอลัมน์น้อย พอดีจอ) ใส่ `cards={false}`
 * สไตล์ของโหมดการ์ดอยู่ที่ src/app/globals.css (หัวข้อ "ตารางบนโทรศัพท์")
 */
function Table({ className, cards = true, ...props }: React.ComponentProps<"table"> & { cards?: boolean }) {
  return (
    <div
      data-slot="table-container"
      data-cards={cards ? "" : undefined}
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
      className={cn("[&_tr]:border-b", className)}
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
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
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
        "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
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
        "h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0",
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
        "p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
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
