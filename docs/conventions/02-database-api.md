> ส่วนหนึ่งของกติกาการเขียนโค้ด สารบัญและวิธีอ่านอยู่ที่ [CONVENTIONS.md](../../CONVENTIONS.md) เลขหัวข้อคงเดิม

## 2. ฐานข้อมูลกับ API

ชื่อคอลัมน์ในฐานข้อมูลและชื่อฟิลด์ JSON ของ API เป็น `snake_case` เหมือนกัน แต่ยังต้องแปลงข้อมูลที่ขอบเขตระหว่างชั้น เพราะชนิดข้อมูลต่างกัน (เช่น `Date` ใน DB เป็น ISO string ใน JSON) และเพื่อไม่ให้คอลัมน์ที่ไม่ควรเปิดเผยหลุดออกไป

| ชั้น | หน้าที่ | ข้อกำหนดเรื่องชื่อ |
|---|---|---|
| Drizzle schema (`packages/db/src/schema/<schema>/` โฟลเดอร์ต่อ Postgres schema: `public/`, `auth/`) | นิยามตาราง | ชื่อ property = ชื่อคอลัมน์ |
| Repository (`*.repository.ts`) | ติดต่อฐานข้อมูล | ใช้ชื่อคอลัมน์ `snake_case` ใน query ได้ |
| Service (`*.service.ts`) | business logic และแปลงข้อมูล | ใช้ `camelCase` สำหรับ object ภายในและ mapper |
| Routes (`*.routes.ts`) | รับ request, validate, ตอบกลับ | JSON เป็น `snake_case` |

### 2.1 Drizzle schema

ชื่อ property ใน schema ต้องตรงกับชื่อคอลัมน์ ไม่ต้องระบุชื่อคอลัมน์ซ้ำ

```ts
export const users = pgTable("users", {
  id: uuid().primaryKey().$defaultFn(newId), // uuid v7 สร้างในแอป (ดูหัวข้อ 2.6)
  email: text().notNull().unique(),
  created_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
});
```

**โครงสร้างโฟลเดอร์ตามหมวด (Postgres schema)**

- ตารางแบ่งเป็นหมวดตาม Postgres schema และโฟลเดอร์ใน `packages/db/src/schema/` ตรงกับหมวดนั้นหนึ่งต่อหนึ่ง (ตอนนี้ `public/` และ `auth/`) แต่ละโฟลเดอร์มี `index.ts` ของตัวเอง แล้ว export ต่อใน `schema/index.ts`
- ตารางในหมวดที่ไม่ใช่ `public` ประกาศด้วย `pgSchema("<ชื่อ>").table(...)` (ดู `auth/schema.ts`) และต้องเพิ่มชื่อหมวดใน `schemaFilter` ของ `packages/db/drizzle.config.ts`
- raw SQL (เช่น trigger) ต้องใส่ชื่อ schema หน้าชื่อตาราง เช่น `auth.refresh_tokens`
- **ก่อนสร้างตารางใหม่ ต้องถามเจ้าของโปรเจกต์ก่อนเสมอว่าจะจัดอยู่หมวดไหน** (หมวดที่มีอยู่ หรือสร้างหมวดใหม่) ห้ามเลือกเอง

### 2.2 Repository

Repository เป็นชั้นเดียวที่ query ฐานข้อมูลได้

- ใช้ชื่อคอลัมน์ `snake_case` ใน query ได้ เช่น `.set({ updated_at: new Date() })`
- object ที่รับจากข้างนอกให้ใช้ `camelCase` แล้วแปลงเป็นชื่อคอลัมน์ข้างใน

```ts
async saveRefreshToken(token: { id: string; userId: string; expiresAt: Date }) {
  await db
    .insert(refresh_tokens)
    .values({ id: token.id, user_id: token.userId, expires_at: token.expiresAt });
},
```

- ห้าม Repository import `HttpError` หรือรู้จัก HTTP request/response/status
- Repository คืนผล query (หรือ `undefined` เมื่อไม่พบ) ส่วนการตัดสินใจว่า "ไม่พบ" เป็น error หรือไม่เป็นหน้าที่ของ Service
- รับ `executor` (ดูหัวข้อ 9.1) แทนการอ้าง `db` ตรงๆ ในเมธอดที่ต้องรองรับ transaction

### 2.3 Service

- แปลงแถวจาก DB เป็นข้อมูล API ด้วย mapper เช่น `toUser` เลือกเฉพาะฟิลด์ที่เปิดเผยได้ และ **ห้ามส่งแถวจาก DB ออก API ตรงๆ**
- ตัดสินใจว่าข้อมูลที่ไม่พบเป็น error (`throw new HttpError("user_not_found")`)
- ห้ามเขียน query Drizzle ใน Service ให้เรียก Repository
- แปลง error ของ DB (เช่น unique violation) เป็น `HttpError` ที่เหมาะสม (ดูหัวข้อ 9.3.3)

### 2.4 Routes

- body, params และ query ต้องผ่าน Zod schema ก่อนใช้งาน
- schema ที่ใช้ร่วมกับ Web อยู่ใน `packages/shared`
- ตอบด้วย `sendOk` / `sendNoContent` และโยนข้อผิดพลาดด้วย `HttpError` (ดูหัวข้อ 5.4)
- ห้ามเขียน SQL หรือ Drizzle query ใน Routes และห้ามเขียน business logic ซับซ้อนใน Routes

### 2.5 Type และ schema ที่ใช้ร่วมกัน (`packages/shared`)

- Web และ API ใช้ type เดียวกันสำหรับ API contract ฝั่ง Web **ห้าม import `@pcshs/db`**
- ห้ามนำ Drizzle schema หรือโค้ดที่ใช้ได้เฉพาะฝั่งเซิร์ฟเวอร์ไปไว้ใน shared
- ห้ามนำ business logic ของโมดูลไปไว้ใน shared เพียงเพื่อข้ามกฎการพึ่งพา (ดูหัวข้อ 4.5)
- input schema และ output type แยกกันได้เมื่อข้อกำหนดต่างกัน
- ห้ามใช้ type assertion (`as`) เพื่อข้ามการตรวจสอบข้อมูลโดยไม่มีเหตุผล ถ้าข้อมูลภายในไม่ตรงกับรูปแบบที่คาด ให้ถือเป็น internal error

### 2.6 ชนิดข้อมูลของคอลัมน์

- **เวลา**: เก็บเป็น UTC ด้วย `timestamp({ withTimezone: true })` (`timestamptz`) ไม่ใช้ `timestamp` แบบไม่มี timezone ใน API ส่งเป็น ISO 8601 UTC (ลงท้าย `Z`) ผ่านการแปลงใน mapper
- **ข้อความ**: ใช้ `text()` ความยาวสูงสุดตรวจด้วย zod ไม่ใช้ `varchar(n)` เว้นแต่มีเหตุผลด้านโครงสร้างข้อมูล
- **รหัสประจำตัว (ID)**: ID ที่ปรากฏใน URL ต้องไม่ถูกใช้เป็นหลักฐานสิทธิ์ ทุก endpoint ต้องตรวจสิทธิ์ระดับ resource เสมอ (ดูหัวข้อ 6.6) uuid ไม่ใช่ความลับ (v7 เผยเวลาที่สร้าง) แค่เดาและไล่นับไม่ได้ง่ายๆ
  - **ตารางหลักที่ ID ปรากฏใน URL/API** (`users`, `examples` และตารางระบบงานในอนาคต เช่น ใบลา ครุภัณฑ์ โครงการ) ใช้ **uuid v7** `uuid().primaryKey().$defaultFn(newId)` โดย `newId` อยู่ที่ `packages/db/src/uuid.ts` (PostgreSQL 17 ไม่มี `uuidv7()` ในตัว จึงสร้างค่าในแอป)
  - **ตารางภายในที่ ID ไม่โผล่ใน API** (เช่น `auth.login_events`) ใช้ `integer().generatedAlwaysAsIdentity()` ไม่ใช้ `serial` สำหรับตารางใหม่
  - **ค่าที่ต้องเดาไม่ได้** (jti ของ refresh token, id ของคำขอ SSO) ใช้ uuid v4 สุ่ม (`randomUUID`) ไม่ใช้ v7 เพราะ v7 มีส่วนเวลานำหน้า
  - ฟิลด์ id ใน `packages/shared` เป็น `string` และ id จาก URL ต้องผ่านการตรวจรูปแบบ uuid (ดูหัวข้อ 6.11)
- **ค่าชุดคงที่** (เช่น บทบาท): ใช้ enum ของฐานข้อมูล และใช้ค่าเดียวกันจาก `packages/shared` เป็นแหล่งเดียว

**สถานะปัจจุบัน**

- คอลัมน์เวลาทั้งหมดเป็น `timestamptz` ตรงกฎแล้ว
- ID ตรงกฎแล้ว: `users` และ `examples` เป็น uuid v7, `login_events` เป็น identity, jti ของ refresh token และ id ของคำขอ SSO เป็น uuid v4 สุ่ม ไม่มี `serial`
- `users.school_id` เป็น `text` (รหัสโรงเรียนจากระบบกลาง ไม่ใช่ FK เพราะตารางโรงเรียนอยู่ที่ส่วนกลาง) และ `roles` / `permissions` เป็นค่าจากส่วนกลางที่ไม่ตรวจกับ enum ของแอป (ส่วนกลางเพิ่มบทบาทได้เอง)
