import type { ReactNode } from "react";
import "./globals.css";
import { FONT_VARIABLE_CLASSES } from "@/lib/fonts";
import { APP_NAME } from "@/lib/app-info";
import { cn } from "@/lib/utils";

// ไอคอนแท็บ = ตรากลุ่มโรงเรียน (ไฟล์ favicon.ico, icon.png, apple-icon.png ในโฟลเดอร์นี้ สร้างจาก public/logo/pcshs.png)
export const metadata = { title: APP_NAME };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // ธีมคงที่ (น้ำเงิน · IBM Plex Sans Thai · ไม่มีโหมดมืด) ตั้งใน globals.css
    <html lang="th" className={cn("font-sans", FONT_VARIABLE_CLASSES)}>
      <body>
        {children}
      </body>
    </html>
  );
}
