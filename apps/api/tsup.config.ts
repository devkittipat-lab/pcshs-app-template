import { defineConfig } from "tsup";

// รวมแพ็กเกจใน workspace (@pcshs/db, @pcshs/shared เป็นไฟล์ .ts ไม่มี build ของตัวเอง) เข้าไปในไฟล์ผลลัพธ์
// แพ็กเกจจาก npm ยังโหลดจาก node_modules ตอนรัน (ตัวเลือกนี้ตั้งผ่านบรรทัดคำสั่งของ tsup 9 ไม่ได้ จึงต้องใช้ไฟล์ config)
export default defineConfig({
  entry: ["src/index.ts"],
  format: "esm",
  noExternal: ["@pcshs/db", "@pcshs/shared"],
  clean: true,
});
