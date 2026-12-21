> ส่วนหนึ่งของกติกาการเขียนโค้ด สารบัญและวิธีอ่านอยู่ที่ [CONVENTIONS.md](../../CONVENTIONS.md) เลขหัวข้อคงเดิม

## 4. การข้ามโมดูล

### 4.1 การอ่าน: join ใน query เดียวได้

repository ของโมดูลที่เรียก import ตารางของโมดูลอื่นจาก `@pcshs/db` มา join ได้ ตามเงื่อนไขนี้

- ใช้เพื่อ **อ่านอย่างเดียว** (`select ... join`) เท่านั้น
- ตารางของ **โมดูลตัวเอง** เลือกทั้งแถวได้ แต่ตารางของ **โมดูลอื่น** ให้เลือกเฉพาะคอลัมน์ที่ต้องใช้ ไม่ใช้ `select *` และไม่ส่งแถวของตารางอื่นออก API ตรงๆ ให้ประกอบเป็นข้อมูลของโมดูลตัวเองใน Service
- เขียน join ได้เฉพาะใน `*.repository.ts` ของโมดูลที่เรียก ห้ามเขียน query ใน Routes หรือ Service
- join ซ้ำหลายที่ให้รวมเป็นชุดคอลัมน์หรือเมธอดเดียวใน repository (เช่น `EXAMPLE_COLUMNS` ใน `examples.repository.ts`)
- **อย่า join ตารางลูกที่ 1 แถวหลักมีหลายแถว (เช่น บทบาทของผู้ใช้) ในรายการที่แบ่งหน้า** เพราะ `limit`/`offset` และ `total` จะนับแถวที่ซ้ำจากการ join ให้แบ่งหน้าที่แถวหลักก่อน แล้วดึงตารางลูกของแถวในหน้านั้นด้วย query เดียว (`where ... in (...)`)
- ใช้ `leftJoin` เมื่อต้องการให้แถวหลักยังอยู่แม้ไม่มีข้อมูลฝั่งที่ join (เช่น รายการที่ผู้รับผิดชอบยังว่าง) และตรวจ `null` ใน Service

### 4.2 การตั้งชื่อ alias ของคอลัมน์ที่ join

ตารางต่างกันมักมีคอลัมน์ชื่อซ้ำ (`id`, `name`, `created_at`) จึงต้องตั้ง alias แยก ใช้รูปแบบ `snake_case` แบบ `<บทบาท>_<ชื่อคอลัมน์>`

ตัวอย่างจากโค้ดจริง (`examples.repository.ts`)

```ts
const EXAMPLE_COLUMNS = {
  id: examples.id,                 // ตารางของโมดูลตัวเอง
  school_id: examples.school_id,
  title: examples.title,
  // ...
  created_by: examples.created_by,
  creator_name: users.name,        // ตารางของโมดูลอื่น เลือกเฉพาะที่ต้องใช้ ตั้ง alias ตามบทบาท (ผู้สร้าง)
};

db.select(EXAMPLE_COLUMNS)
  .from(examples)
  .innerJoin(users, eq(users.id, examples.created_by))
  .where(and(eq(examples.id, id), eq(examples.school_id, school_id)));
```

- alias ทั้งหมดอยู่ในชั้น Repository ค่าที่ส่งออก API ให้ประกอบใหม่ใน Service ด้วยชื่อฟิลด์ของ type ใน `packages/shared` (เช่น `Example` มี `creator_name` แต่ไม่ส่ง `school_id` ออกไป)

### 4.3 การเขียน: ผ่าน Service เท่านั้น

การเขียนข้ามโมดูล (insert/update/delete) **ห้ามทำตรงๆ** ต้องเรียกผ่าน Service ของโมดูลเจ้าของตารางเสมอ เพราะ business logic อยู่ที่นั่น (เช่น `auth` บันทึกผู้ใช้ผ่าน `users_service.syncFromCentral` ไม่เขียนตาราง `users` เอง) ถ้าต้องอยู่ใน transaction เดียวกัน ให้ส่ง `executor` (tx) ต่อไปให้ Service นั้น (ดูหัวข้อ 9.1)

### 4.4 ทิศทางการพึ่งพาที่อนุญาตตอนนี้

| โมดูล | เรียก service ของ | อ่านตาราง (join) ของ |
|---|---|---|
| `auth` | `users` (บันทึกข้อมูลจากระบบกลางตอนเข้าสู่ระบบ, อ่านบทบาท/สิทธิ์ทุกคำขอ) | ไม่มี |
| `users` | ไม่มี | ไม่มี |
| `examples` | ไม่มี | `users` (ชื่อผู้สร้าง `creator_name`) |
| `settings` | `auth` (สถิติการเข้าสู่ระบบ, ตรวจการเชื่อมต่อระบบกลาง) และ `lib/core-data` (ตรวจ API ข้อมูล) | ไม่มี |
| `status` | `auth` (`isCentralReachable`: ระบบกลางต่อได้หรือไม่) | ไม่มี |

- `users` ห้ามรู้จัก `auth` (ชนิดข้อมูล `CentralProfile` จึงอยู่ใน `users.service.ts` และ `auth` เป็นฝ่าย import)
- โมดูลงานใหม่อ่านผู้ใช้ปัจจุบันจาก `currentUser(req)` / `currentSchoolId(req)` ของ `auth.middleware.ts` ไม่เรียก service ของ `auth`
- ถ้าจะเพิ่มความสัมพันธ์ใหม่ ให้อัปเดตตารางนี้ด้วย

### 4.5 Shared code

- `packages/shared` ใช้กับ type, schema และค่าคงที่ที่ **จำเป็นต้องใช้ร่วมกัน** เท่านั้น
- ห้ามใช้ shared เป็นทางลัดข้ามกฎการพึ่งพาระหว่างโมดูล
- utility ที่ใช้เฉพาะโมดูลเดียวให้เก็บไว้ในโมดูลนั้น

### 4.6 การแจ้งเตือนถึงผู้ใช้ (กระดิ่ง)

- ระบบงานส่งการแจ้งเตือนด้วย `notify()` หรือ `tryNotify()` จาก `apps/api/src/modules/notifications/notifications.service.ts` เท่านั้น ห้ามเขียนตาราง `auth.notifications` เอง ทุกโมดูลพึ่งโมดูลนี้ได้
- เรียกหลัง transaction ของงานหลักสำเร็จ ใช้ `tryNotify()` เมื่อคำขอหลักห้ามล้มเพราะแจ้งเตือนไม่สำเร็จ
- `title` และ `body` ถูกเก็บลงฐานข้อมูล ห้ามมีข้อมูลอ่อนไหวจาก Data Center (6.6.5) ให้บอกแค่ว่ามีรายการรอ แล้วชี้ `url` (path ในเว็บนี้) ไปหน้าที่ดึงข้อมูลสดเอง
- ไม่มี endpoint ให้ผู้ใช้ส่งข้อความถึงคนอื่น ผู้ใช้อ่านและทำเครื่องหมายได้เฉพาะของตัวเอง สัญญาอยู่ที่ `packages/shared/src/notifications.ts`
- สถานะปัจจุบัน (2026-12-21): มีกล่องในกระดิ่งและปุ่มส่งทดสอบถึงตัวเอง ยังไม่มีระบบงานใดเรียก `notify()` และไม่มี Web Push ทางลัดเมนู (ดาว) เก็บต่อบัญชีที่ `auth.menu_pins` สัญญาอยู่ที่ `packages/shared/src/menu.ts`
