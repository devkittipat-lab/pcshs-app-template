---
name: new-table
description: ขั้นตอนเพิ่มหรือแก้ตาราง Drizzle ใน packages/db ตั้งชื่อด้วยตัวย่อ (prefix) ของระบบงาน และนำขึ้นฐานข้อมูล ใช้ก่อนสร้างตาราง เพิ่มคอลัมน์ หรือเริ่มระบบงานใหม่
---

# ตารางใหม่

1. **ถามเจ้าของโปรเจกต์ก่อนเสมอ**: Postgres schema อะไร และตัวย่อ 2-5 ตัวอักษร ห้ามเลือกเอง `auth` กับ `public` ปิด ไม่รับตารางใหม่ (ตัวตรวจจับ)
2. schema ใหม่ครั้งแรก ทำครบ 3 ที่
   - `tools/check/table-names.app.json` (ไฟล์ของกลุ่มงาน ห้ามแก้ `table-names.json`) เพิ่ม `schemas.<ชื่อ>` = `{"rule":"prefix","about":"…","prefixes":{"xx_":"…"}}` ห้ามเพิ่มชื่อลง `existing`
   - `packages/db/src/schema/<ชื่อ>/schema.ts`: `export const <ชื่อ>_schema = pgSchema("<ชื่อ>")` (แบบ `auth/schema.ts`) กับ `index.ts` แล้ว `export * from "./<ชื่อ>"` ใน `schema/app.ts` (ไฟล์ของกลุ่มงาน ห้ามแก้ `schema/index.ts`)
   - ไม่ต้องแก้ `drizzle.config.ts`: `schemaFilter` อ่าน schema จาก `table-names.app.json` เอง (ไม่ลงทะเบียน = db:push ข้ามตาราง)
3. ตาราง: `<ชื่อ>_schema.table("xx_ชื่อ", {…}, (t) => [...])` ห้าม `pgTable` นอก public
   - ชื่อตัวเล็ก คั่น `_` ยาวไม่เกิน 63 ทุกตารางขึ้นต้น `xx_` ชื่อ property ในโค้ดไม่ต้องมี prefix
   - index/constraint ขึ้นต้นด้วยชื่อตารางเต็ม `xx_scores_item_idx` · SQL เขียนเองใช้ `<schema>.xx_scores`
4. คอลัมน์ ลอกแบบ `packages/db/src/schema/public/examples.ts`
   - `id: uuid().primaryKey().$defaultFn(newId)` (`../../uuid`) · `created_at`/`updated_at`: `timestamp({ withTimezone: true }).defaultNow().notNull()`
   - ตารางงานของโรงเรียน: `school_id: text().notNull()` + index คู่กับ `created_at`
   - ผู้สร้าง/เจ้าของ: `uuid().notNull().references(() => users.id, { onDelete: "restrict" })` (import จาก `../public/users`)
   - ค่าที่เลือกได้: `text({ enum: X })` จาก `@pcshs/shared` และกฎที่ต้องจริงเสมอต้องมี constraint (unique, check, FK) ไม่พึ่ง service อย่างเดียว (CONVENTIONS 9.3)
   - zod schema และ type ของข้อมูลไว้ `packages/shared/src/app/<ระบบ>.ts` (ลอก `examples.ts`) export ใน `app/index.ts`
5. **ห้ามเก็บซ้ำกับระบบกลาง** (CONVENTIONS 6.6.5): คน = `uuid` อ้าง `users.id` · โรงเรียน = `school_id` · ชื่อ อีเมล ชั้น ห้อง บทบาท ตำแหน่ง รายชื่อนักเรียน/บุคลากร ดึงด้วย join หรือ `core_data` ข้อมูลอ่อนไหวห้ามเก็บ ผู้ใช้ขอให้เก็บซ้ำ = หยุดและอธิบายทางที่ถูก
6. ตรวจ ต้องผ่านทั้งสอง
   - `node tools/check/table-names.mjs`
   - `node tools/check/core-duplicates.mjs` (พบ = แจ้ง "⚠️ พบข้อมูลซ้ำซ้อนกับระบบกลาง" ในแชทตาม CLAUDE.md) แล้วอ่านนิยามตารางเทียบ 6.6.5 อีกชั้น
   - `pnpm typecheck`
7. นำขึ้นฐานข้อมูล (CONVENTIONS 8.1)
   - ฐาน dev ที่ทิ้งได้: `pnpm db:push`
   - มีข้อมูลจริงหรือโปรดักชัน: `pnpm db:generate` อ่านไฟล์ `.sql` ใน `packages/db/drizzle/` ทุกบรรทัด (ไม่มี DROP หรือเปลี่ยนชนิดที่ไม่ได้ตั้งใจ ถ้าถามว่าสร้างใหม่หรือเปลี่ยนชื่อ ให้ถามผู้ใช้ ห้ามเดา) แล้ว `pnpm db:migrate`
   - ห้ามแก้ migration เดิม ห้าม push กับโปรดักชัน ห้ามอ่านหรือพิมพ์ `.env`
8. บอกผู้ใช้ว่างานนี้แตะตารางอะไร และมีคำสั่งลบหรือเปลี่ยนชนิดคอลัมน์หรือไม่

ตาราง `examples` เป็นแบบอย่างของเทมเพลต ลบได้เมื่อเริ่มงานจริง (ขั้นตอนใน `new-menu`)
