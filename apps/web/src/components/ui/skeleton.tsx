import { cn } from "@/lib/utils"

/**
 * แท่งโครงร่างระหว่างโหลด สีเทาอมฟ้า (--bone) เต้นจาง 1.6 วินาที แบบเดียวกับเว็บหลัก (animate-bone ใน globals.css)
 * เว็บหลักมีตัวห่อ LoadingRegion กับนาฬิกากลางให้ทุกแท่งเต้นพร้อมกัน เทมเพลตใช้แบบเรียบ: ใส่ขนาดด้วย className
 */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("animate-bone rounded-md bg-bone motion-reduce:animate-none", className)}
      {...props}
    />
  )
}

export { Skeleton }
