/**
 * จุดต่อของระบบงาน (ไฟล์ของกลุ่มงาน): export schema ของตารางในระบบงานที่กลุ่มงานสร้างเอง
 * เทมเพลตไม่แก้ไฟล์นี้หลังรุ่น 1.0.0 การอัปเดตตามเทมเพลตจึงไม่ชนกับที่เพิ่มไว้ (docs/template-update.md)
 * ระบบงานใหม่ = เปิดโฟลเดอร์ใน packages/db/src/schema/<ระบบ>/ (ชื่อตรงกับ pgSchema) แล้ว export ต่อที่นี่ เช่น
 *   export * from "./<ระบบ>";
 * และลงทะเบียน schema + ตัวย่อตารางที่ tools/check/table-names.app.json (drizzle.config.ts อ่านไฟล์เดียวกัน ไม่ต้องแก้ schemaFilter)
 *
 * ตาราง examples ของระบบตัวอย่างอยู่ที่ public/examples.ts (ลบได้พร้อมระบบตัวอย่าง) ไม่ต้องย้ายมาที่นี่
 */
export {};
