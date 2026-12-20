import { createCn } from "cn/config";

/**
 * รวม className แบบ Tailwind (ตัวเดียวกับ cn ของ shadcn) สอนให้รู้จักขนาดตัวอักษรที่โปรเจกต์เพิ่มเองใน globals.css
 * ถ้าไม่บอก cn จะถือว่า text-2xs, text-base-minus ฯลฯ เป็น "สี" แล้วตัดสีหรือขนาดอีกตัวทิ้ง
 * (เช่น ปุ่มหลักที่ใส่ text-base-minus จะเสียสีขาวของปุ่ม ตัวหนังสือกลายเป็นสีดำ)
 * เพิ่มขนาดใหม่ใน globals.css (--text-*) ต้องเพิ่มชื่อที่ TEXT_SIZES ด้วย และทุกไฟล์ต้อง import cn จากที่นี่ ห้าม import จาก "cn" ตรงๆ
 */
export const TEXT_SIZES = ["3xs", "2xs", "2xs-plus", "xs-plus", "sm-minus", "sm-half", "sm-plus", "base-minus"] as const;

export const cn = createCn({
  extend: { classGroups: { "font-size": [{ text: [...TEXT_SIZES] }] } },
});
