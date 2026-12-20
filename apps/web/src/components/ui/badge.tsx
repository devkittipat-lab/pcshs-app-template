import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        secondary:
          "bg-foreground/[0.06] text-foreground/75 [a]:hover:bg-foreground/10",
        // ชิปพื้นสีอ่อน ตัวหนังสือสีเข้มโทนเดียวกัน (ผู้ใช้เลือกแบบ B 2026-12-08 แทนจุดสีกับข้อความ) ไม่มีเส้นขอบ
        destructive: "bg-tint-destructive text-destructive [a]:hover:bg-tint-destructive-strong",
        success: "bg-tint-success text-success [a]:hover:bg-tint-success-strong",
        warning: "bg-tint-warning text-warning [a]:hover:bg-tint-warning-strong",
        caution: "bg-tint-caution text-caution [a]:hover:bg-tint-caution-strong",
        info: "bg-tint-info text-info [a]:hover:bg-tint-info-strong",
        // ชิปข้อมูล (คาบ ห้อง ชั้น): soft = ฟ้าอ่อนของสีหลัก · neutral = เทา
        soft: "bg-primary/10 text-primary [a]:hover:bg-primary/15",
        neutral: "bg-foreground/[0.06] text-foreground/75 [a]:hover:bg-foreground/10",
        // ของระดับกลุ่ม จภ. (สีม่วงเดียวกับหัวส่วนกลุ่ม จภ. ใน sidebar)
        group: "bg-group/12 text-group [a]:hover:bg-group/20",
        outline:
          "border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground",
        ghost:
          "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
