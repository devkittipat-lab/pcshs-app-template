"use client";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Download, X } from "@/components/ui/icons";
import { Spinner } from "@/components/spinner";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * ดูภาพขนาดเต็ม (เช่น ภาพหน้าจอที่แนบในกล่องข้อความ) เต็มจอบนพื้นมืด ภาพย่อให้พอดีจอโดยไม่ตัด
 * แถบบน: ชื่อไฟล์ ปุ่มดาวน์โหลด (ส่ง download_name) และปุ่มปิด เป็นแผ่นขาวทึบ อ่านชัดบนพื้นมืด · กด Esc หรือกดพื้นมืดรอบภาพก็ปิดได้
 * src = blob URL หรือที่อยู่ภาพที่โหลดแล้ว (null = ยังโหลดอยู่ แสดงวงหมุน) ผู้เรียกเป็นเจ้าของ blob URL (สร้างและคืนเอง)
 * ใช้แทนหน้าต่างทั่วไปเพราะภาพต้องการพื้นที่เต็มจอ ห้ามเปิดซ้อนหน้าต่างอื่น
 */
export function ImageViewer({
  src,
  title,
  download_name,
  onClose,
}: {
  src: string | null;
  title: string;
  /** มีค่า = แสดงปุ่มดาวน์โหลดด้วยชื่อไฟล์นี้ */
  download_name?: string;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent
        size="custom"
        showCloseButton={false}
        overlayClassName="bg-black/85"
        className="flex h-dvh w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none bg-transparent p-0 text-white ring-0 sm:max-w-none"
      >
        <div className="flex shrink-0 items-center gap-2 px-3 py-2 sm:px-4 sm:py-3">
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-sm font-medium text-white">{title}</DialogTitle>
            <DialogDescription className="sr-only">ภาพขนาดเต็ม กด Esc เพื่อปิด</DialogDescription>
          </div>
          {download_name && src ? (
            <a href={src} download={download_name} className={cn(buttonVariants({ size: "lg" }), "bg-white px-4 text-foreground hover:bg-white/90")}>
              <Download data-icon="inline-start" />
              <span className="max-sm:sr-only">ดาวน์โหลด</span>
            </a>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className={cn(buttonVariants({ size: "lg" }), "cursor-pointer bg-white px-4 text-foreground hover:bg-white/90")}
          >
            <X data-icon="inline-start" />
            ปิด
          </button>
        </div>
        {/* กดพื้นมืดรอบภาพ = ปิด กดที่ตัวภาพไม่ปิด */}
        <div className="flex min-h-0 flex-1 items-center justify-center p-3 pt-0 sm:p-6 sm:pt-0" onClick={(event) => event.target === event.currentTarget && onClose()}>
          {src ? (
            <img src={src} alt={title} className="max-h-full max-w-full rounded-lg object-contain shadow-2xl" />
          ) : (
            <span className="flex items-center gap-2 text-sm text-white/80" role="status">
              <Spinner />
              กำลังโหลดภาพ…
            </span>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
