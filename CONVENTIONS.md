# กติกาการเขียนโค้ดของโปรเจกต์

เอกสารนี้เป็นมาตรฐานกลางสำหรับเขียน รีวิว และปรับปรุงโค้ดของโปรเจกต์ ทุกคนต้องยึดแนวทางเดียวกันเพื่อให้โค้ดอ่านง่าย ดูแลรักษาได้ และปลอดภัย

ปัจจุบันยังไม่มีเครื่องมือตรวจรูปแบบโค้ดอัตโนมัติ (ไม่ได้ติดตั้ง ESLint) จึงต้องตรวจตามกติกานี้ด้วยตัวเองก่อน commit และ merge

**วิธีอ่านเอกสาร**: เอกสารนี้แยก "กติกา" (สิ่งที่ต้องทำ) ออกจาก **"สถานะปัจจุบัน"** (สิ่งที่โค้ดตอนนี้ยังไม่ตรงกติกา) ในแต่ละหัวข้อ เพื่อไม่ให้เข้าใจผิดว่ากติกาทุกข้อมีอยู่ในโค้ดแล้ว

| หัวข้อ |
|---|
| [1. การตั้งชื่อ](#1-การตั้งชื่อ) |
| [2. ฐานข้อมูลกับ API](#2-ฐานข้อมูลกับ-api) |
| [3. โครงสร้างโมดูล](#3-โครงสร้างโมดูลใน-api) |
| [4. การข้ามโมดูล](#4-การข้ามโมดูล) |
| [5. Response และข้อผิดพลาด](#5-response-และข้อผิดพลาด) (รวม Pagination) |
| [6. ความปลอดภัยและสภาพแวดล้อม](#6-ความปลอดภัยและสภาพแวดล้อม) (รวม Authorization) |
| [7. เครื่องมือและเวอร์ชัน](#7-เครื่องมือและเวอร์ชัน) (รวม Git และการรีวิว) |
| [8. คำสั่งที่ใช้บ่อย](#8-คำสั่งที่ใช้บ่อย) |
| [9. Transaction และการจัดการข้อมูล](#9-transaction-และการจัดการข้อมูล) (รวม Database Constraints) |
| [10. การทดสอบ](#10-การทดสอบ) |
| [11. Logging และ Monitoring](#11-logging-และ-monitoring) |
| [12. หน้าตาและชุด UI (ฝั่ง Web)](#12-หน้าตาและชุด-ui-ฝั่ง-web) |

---

## 1. การตั้งชื่อ

หลักคิด

- สิ่งที่เป็น **ตัวแปรและข้อมูล** (ตัวแปร, พารามิเตอร์, คอลัมน์ DB, ฟิลด์ JSON) ใช้ `snake_case`
- สิ่งที่เป็น **พฤติกรรม** (ฟังก์ชัน เมธอด) ใช้ `camelCase`
- สิ่งที่เป็น **ชนิด** (type, interface, class, component) ใช้ `PascalCase`
- **ค่าคงที่** ระดับโมดูลใช้ `UPPER_CASE`

| ชนิด | รูปแบบ | ตัวอย่าง |
|---|---|---|
| ตัวแปร | `snake_case` | `password_hash`, `refresh_expires_at`, `users_router` |
| พารามิเตอร์ของฟังก์ชัน | `snake_case` | `user_id`, `connection_string` |
| ค่าคงที่ระดับโมดูล | `UPPER_CASE` | `COOKIE_NAME`, `RATE_LIMIT_MAX`, `USER_ROLES` |
| ชื่อคอลัมน์ในฐานข้อมูล | `snake_case` | `created_at`, `user_id` |
| ฟิลด์ JSON ของ API (request/response) | `snake_case` | `created_at`, `access_token` |
| alias ของคอลัมน์ที่ join มา | `snake_case` แบบ `<บทบาท>_<คอลัมน์>` | `member_id`, `member_name` |
| ฟังก์ชัน และเมธอด | `camelCase` | `hashPassword`, `usersService.getById` |
| property ของ object ที่ใช้ภายในโค้ด (ไม่ใช่ข้อมูล DB/API) | `camelCase` | `refreshToken`, `refreshExpiresAt` |
| type, interface, class | `PascalCase` | `User`, `HttpError`, `AuthSession` |
| React component | `PascalCase` | `Home`, `RootLayout` |
| สมาชิกของ enum | `UPPER_CASE` | `ADMIN`, `STUDENT` |

### 1.1 ค่าคงที่กับตัวแปร

**ค่าคงที่** คือค่าที่กำหนดครั้งเดียวระดับโมดูลและไม่เปลี่ยน เช่น string, number, array หรือ config ตายตัว ส่วน instance และ resource ของระบบถือเป็นตัวแปรปกติ

```ts
const COOKIE_NAME = "refresh_token";            // ค่าคงที่
const RATE_LIMIT_MAX = 20;                      // ค่าคงที่

const db = createDb(env.DATABASE_URL);          // instance = ตัวแปร
const users_router = Router();                  // instance = ตัวแปร
const login_schema = z.object({ /* ... */ });   // zod schema = ตัวแปร
```

### 1.2 ฟังก์ชัน

ฟังก์ชันที่เราเขียนเองให้ประกาศด้วย `function` และตั้งชื่อ `camelCase` ไม่ประกาศด้วย `const x = () => ...` เพราะชื่อที่ประกาศด้วย `const` ถือเป็น "ตัวแปร" ที่ต้องใช้ `snake_case`

```ts
// แนะนำ
function hashPassword(password: string) { /* ... */ }

// ไม่แนะนำ
const hashPassword = (password: string) => { /* ... */ };
```

arrow function ที่ส่งเป็น callback หรือ handler แบบ inline ใช้ได้ตามปกติ

```ts
items.map((item) => item.id);
router.get("/", async (req, res) => { /* ... */ });
```

### 1.3 Boolean

- ตั้งชื่อให้สื่อว่าเป็นจริงหรือเท็จ เช่น `is_active`, `has_permission` (ตัวแปรเป็น `snake_case`) และ `isExpired()` (ฟังก์ชันที่คืน boolean เป็น `camelCase`)
- ไม่บังคับ prefix `is`/`has` ทุกกรณี ถ้าชื่ออย่าง `enabled` หรือ `deleted` ชัดเจนอยู่แล้ว

### 1.4 ข้อยกเว้นของชื่อ

- **ชื่อที่ไลบรารีหรือเฟรมเวิร์กกำหนด** ให้คงตามเดิม เช่น `httpOnly`, `sameSite`, `windowMs`, `onDelete`, `dbCredentials`, `dynamic`, `metadata`
- **ชื่อไฟล์ของ Next.js** คงตามมาตรฐาน (`page.tsx`, `layout.tsx`, `next.config.ts`)
- **โค้ดที่ shadcn สร้างให้** ใน `apps/web/src/components/ui/` และ `apps/web/src/lib/utils.ts` คงตามต้นฉบับ (camelCase ของไลบรารี) ไม่แก้ชื่อให้ตรงกติกา เพื่อให้อัปเดตด้วย CLI ได้ง่าย ส่วนโค้ดที่เราเขียนเองใน `apps/web` (เช่น `components/login/login-form.tsx`, `lib/auth-client.ts`) ใช้กติกาตามหัวข้อนี้ตามปกติ (class ใน CSS Module เช่น `login.module.css` เป็น camelCase เพราะใช้เป็น property ของ `styles`)
- **ชื่อไฟล์ทั่วไป** ใช้รูปแบบ `ชื่อ.บทบาท.ts` เช่น `users.routes.ts`, `users.service.ts`, `users.repository.ts`

### 1.5 โค้ดแบบ asynchronous

- ใช้ `async/await` เป็นหลัก หลีกเลี่ยงการต่อ `.then().catch()` เมื่อใช้ `async/await` ได้
- ห้ามกลืน exception ด้วย `catch` เปล่า **ยกเว้น** กรณีที่ตั้งใจจริงๆ และต้องมีคอมเมนต์อธิบายเหตุผล (ตัวอย่าง: `logout` ที่ token เสียหรือหมดอายุแล้วถือว่าออกจากระบบแล้ว)
- ห้ามทิ้ง Promise ที่อาจเกิด error โดยไม่รอ (floating promise) โดยไม่มีเหตุผลชัดเจน
- ใช้ `Promise.all` เมื่อมีงานหลายอย่างที่ไม่ขึ้นต่อกัน และห้ามใช้กับงานที่ต้องทำตามลำดับ

---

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

---

## 3. โครงสร้างโมดูลใน API

```
apps/api/src/modules/<ชื่อโมดูล>/
├─ <ชื่อ>.routes.ts       รับ request, validate ด้วย zod, เรียก service
├─ <ชื่อ>.service.ts      business logic และประสานงานระหว่างโมดูล
└─ <ชื่อ>.repository.ts   query Drizzle
```

ตัวเรียก API ข้อมูลของระบบกลาง (`core_data`) อยู่ที่ `apps/api/src/lib/core-data.ts` (ตัวส่งคำขอและฟังก์ชันของแต่ละชุดข้อมูล) กับ `apps/api/src/lib/core-data.schemas.ts` (zod ตรวจรูปคำตอบ) ไม่ใช่โมดูล (ไม่มีตารางและเส้นทางของตัวเอง) service ของระบบงานเรียกใช้ได้ตรงๆ หลังตรวจสิทธิ์ของผู้ใช้แล้ว ดู 6.6.5

โมดูลที่มีตอนนี้: `auth` (เข้าสู่ระบบผ่านระบบกลาง, refresh, สิทธิ์), `users` (สำเนาข้อมูลผู้ใช้จากระบบกลาง), `examples` (ระบบตัวอย่าง ใช้เป็นแบบของโมดูลใหม่), `settings` (หน้าตั้งค่าของแอป: ตั้งค่า Callback ของ SSO และตรวจ API ข้อมูล), `status` (สถานะการเชื่อมต่อระบบกลางและฐานข้อมูล สำหรับแถบสถานะบนหน้าเว็บ และหน้าสถานะเซิร์ฟเวอร์: การใช้ทรัพยากรกับประวัติรายวัน), `about` (รายละเอียดของระบบงานในหน้า "เกี่ยวกับ" แก้จากหน้าเว็บได้), `logs` (บันทึกการใช้งานของทุกคำขอ และสรุปคำขอที่น่าสงสัย)

### 3.1 กฎเพิ่มเติม

- Routes ห้ามเขียน business logic ที่ซับซ้อน
- Service ห้ามเขียน query ฐานข้อมูลโดยตรง
- Repository ห้ามตัดสินใจเรื่อง HTTP status และห้ามรู้จัก request/response
- ไม่สร้าง abstraction หรือแยกไฟล์โดยไม่มีเหตุผล เมื่อโมดูลซับซ้อนขึ้นจึงแยกไฟล์ตามหน้าที่

ตัวอย่างการแบ่งหน้าที่

```ts
// users.repository.ts  — คืนผล query เท่านั้น
async findById(id: string): Promise<UserRow | undefined> {
  const [row] = await db.select().from(users).where(eq(users.id, id));
  return row;
},

// users.service.ts  — ตัดสินใจว่าไม่พบ = error และแปลงเป็นข้อมูล API
async getById(id: string): Promise<User> {
  const row = await repo.findById(id);
  if (!row) throw new HttpError("user_not_found");
  return toUser(row);
},
```

---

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

---

## 5. Response และข้อผิดพลาด

API ทำตามหลัก **ผลสำเร็จหรือล้มเหลวดูจาก HTTP status** ไม่ห่อ response ด้วย envelope และข้อผิดพลาดใช้มาตรฐาน **RFC 9457 (Problem Details)** พร้อมข้อความภาษาไทย

### 5.1 สำเร็จ: ตอบข้อมูลตรงๆ

| กรณี | HTTP status | body |
|---|---|---|
| อ่าน/แก้ไขสำเร็จ | `200` | ข้อมูลตรงๆ เช่น `{ "id": "01a201c8-f499-7358-944e-4ddf7730b9a2", "name": "Phuket", ... }` (ถ้าเป็นรายการให้แบ่งหน้า ดูหัวข้อ 5.5) |
| สร้างสำเร็จ | `201` | ข้อมูลที่สร้าง |
| สำเร็จแต่ไม่มีเนื้อหา (เช่น logout) | `204` | ไม่มี body |

ไม่ใช้รูปแบบ `{ "success": true, "data": ... }`

### 5.2 ผิดพลาด: `application/problem+json`

```jsonc
// HTTP 404  (Content-Type: application/problem+json, Content-Language: th)
{
  "type": "https://api.example.com/errors/school_not_found",
  "title": "ไม่พบโรงเรียน",
  "status": 404,
  "detail": "ไม่พบโรงเรียนรหัส 999",
  "code": "school_not_found"
}

// HTTP 400 กรณี validate ไม่ผ่าน (มี errors บอกช่องที่ผิด)
{
  "type": "https://api.example.com/errors/validation_error",
  "title": "ข้อมูลที่ส่งมาไม่ถูกต้อง",
  "status": 400,
  "code": "validation_error",
  "errors": [{ "path": "email", "message": "รูปแบบไม่ถูกต้อง: ที่อยู่อีเมล" }]
}
```

| ฟิลด์ | ความหมาย |
|---|---|
| `type` | **absolute URI** ของชนิดปัญหา รูปแบบ `<API_PUBLIC_URL>/errors/<code>` |
| `title` | ชื่อปัญหาภาษาไทย คงที่ตามชนิด (มาจาก `ERROR_DEFINITIONS`) |
| `status` | เลขสถานะ HTTP (ตรงกับ status ของ response) |
| `detail` | รายละเอียดเฉพาะครั้งนี้ภาษาไทย (ไม่บังคับ) |
| `code` | รหัสข้อผิดพลาดแบบ `snake_case` ให้ Web ใช้ตัดสินใจ **ห้ามเช็คจากข้อความ** |
| `errors` | รายการช่องที่ validate ไม่ผ่าน (เฉพาะ `validation_error`) |

### 5.3 `type` URI, status และ header

- **`type`** สร้างจาก `code` ด้วยฟังก์ชัน `errorTypeUri` เท่านั้น ห้ามประกอบเองที่อื่น เพื่อให้ `type` กับ `code` ตรงกันเสมอ ใช้ absolute URI เพราะ relative URI ต้องตีความเทียบกับ URL ของ request ซึ่งสับสนเมื่อมีหลาย host หรือผ่าน proxy ก่อนขึ้นโปรดักชันต้องตั้ง `API_PUBLIC_URL` เป็นโดเมนจริง (ตอนนี้ URI ยังไม่มีหน้าเอกสารรองรับ ซึ่งใช้ได้เพราะ client ใช้เป็นตัวระบุเท่านั้น)
- **HTTP status ของ validation**: ใช้ `400` สำหรับ zod validate ไม่ผ่านทุก endpoint ห้ามเลือก `422` เป็นรายคน
- **Header**: response ข้อผิดพลาดมี `Content-Language: th` เสมอ และตอบ `401` ต้องมี `WWW-Authenticate: Bearer` (กรณี `invalid_token` เป็น `Bearer error="invalid_token"`) ตาม RFC 9110/6750 โดยกำหนดจาก `sendError` ที่เดียว ห้ามแต่ละ route ตั้งเอง

### 5.4 กติกาการเขียนโค้ด

- **ตอบสำเร็จ**: ใช้ `sendOk(res, data, status?)` หรือ `sendNoContent(res)` จาก `lib/respond.ts` ห้ามเรียก `res.json(...)` ตรงๆ ใน routes
- **แจ้งข้อผิดพลาด**: `throw new HttpError("<code>")` เท่านั้น ห้ามเขียน status หรือประกอบ response ข้อผิดพลาดเองที่จุดโยน `errorHandler` (`middleware/error.ts`) แปลงเป็น response ให้ โดยรองรับ
  - `HttpError` เป็น response ตาม `code` นั้น
  - `ZodError` เป็น `validation_error`
  - JSON เสีย เป็น `invalid_json`
  - error อื่นที่ไม่คาดคิด เป็น `internal_error` (`500`) พร้อม log
- ห้าม catch error แล้วแปลงเป็น `HttpError` ตัวเดียวกันทุกกรณี เพราะจะแยกชนิดปัญหาไม่ได้
- **`detail`**: ใส่เป็นอาร์กิวเมนต์ที่สองของ `HttpError` เฉพาะเมื่อมีบริบทที่ช่วยผู้ใช้ เช่น ``new HttpError("validation_error", "ปีการศึกษาต้องอยู่ระหว่าง 2560 ถึง 2580")``
- **เพิ่มรหัสใหม่** ต้องแก้ 2 ที่
  1. เพิ่มชื่อใน `ERROR_CODES` (`packages/shared/src/api.ts`)
  2. เพิ่ม `status` และ `title` ภาษาไทยใน `ERROR_DEFINITIONS` (`apps/api/src/lib/http-error.ts`) ซึ่งเป็น `Record` ถ้าลืมจะ typecheck ไม่ผ่าน
- ข้อความ validation ของ zod เป็นภาษาไทยโดยตั้งค่า `z.locales.th()` ที่ `config/zod.ts` (ข้อความบางคำจาก zod ยังเป็นอังกฤษ เช่น `string`)
- ข้อผิดพลาดจาก constraint ของ DB (เช่น รหัสซ้ำ) ต้องแปลงเป็น `code` ของเราตามหัวข้อ 9.3.3
- **ความปลอดภัยของข้อความ**: ห้ามเปิดเผยข้อมูลภายในหรือความลับ เช่น ข้อผิดพลาดของ SSO ตอบรหัส `sso_*` แบบรวม ห้ามส่งต่อ `error_description` ของระบบกลางหรือรายละเอียดการตรวจ token ให้ผู้ใช้ (บันทึกใน log ฝั่งเซิร์ฟเวอร์แทน) และห้ามส่ง SQL error, stack trace หรือข้อความ exception ภายในกลับไปยัง client

### 5.5 Pagination (API ที่คืนรายการ)

**หลัก: ทุก endpoint ที่คืนรายการ (collection) ต้องแบ่งหน้า ห้ามคืนทั้งหมดในครั้งเดียว** ยกเว้นรายการที่เล็กและคงที่จริงๆ (เช่น รายชื่อบทบาท) ซึ่งต้องเขียนคอมเมนต์ระบุเหตุผลที่ไม่แบ่งหน้า

#### 5.5.1 เลือกแบบไหน

| แบบ | ใช้เมื่อ | พารามิเตอร์ |
|---|---|---|
| **offset** (ค่าเริ่มต้น) | รายการบนหน้าจอที่ต้องกระโดดไปหน้าใดก็ได้และแสดงจำนวนรวม ข้อมูลระดับหลักพันถึงหลักหมื่น แถวใหม่ไม่เข้ามาถี่ (เช่น ผู้ใช้, โรงเรียน, รายวิชา) | `page`, `page_size` |
| **cursor** | ข้อมูลโตไม่จำกัดหรือเพิ่มตลอดเวลา (log, ประวัติ, feed) หรือเลื่อนแบบ infinite scroll | `cursor`, `limit` |

เริ่มที่ offset ก่อน ใช้ cursor เมื่อมีเหตุผลข้างต้น และระบุแบบที่เลือกไว้ที่ endpoint นั้น

#### 5.5.2 พารามิเตอร์ (query string, ชื่อเป็น `snake_case`)

| พารามิเตอร์ | ชนิด | ค่าเริ่มต้น | ขอบเขต |
|---|---|---|---|
| `page` | จำนวนเต็ม | `1` | ≥ 1 |
| `page_size` | จำนวนเต็ม | `20` | 1 ถึง 100 |
| `cursor` | string ทึบ (opaque) | ไม่ส่ง = หน้าแรก | |
| `limit` | จำนวนเต็ม | `20` | 1 ถึง 100 |

- ตรวจด้วย `pagination_query_schema` ใน `packages/shared` (zod ตัวเดียวกันทุก endpoint)
- ค่าเกินขอบเขตให้ตอบ `400` (`validation_error`) **ห้ามปรับค่าให้เองแบบเงียบๆ** เพื่อไม่ให้ client เข้าใจผิดว่าได้ข้อมูลครบ

#### 5.5.3 รูปแบบ response

**offset**

```json
{
  "items": [ { "id": "01a201c9-4561-75ef-9916-c83d98b6e92b", "name": "..." } ],
  "page": 2,
  "page_size": 20,
  "total": 135,
  "total_pages": 7
}
```

**cursor**

```json
{ "items": [ ... ], "next_cursor": "eyJpZCI6NDB9" }
```

- type กลางคือ `Page<T>` (offset) และ `CursorPage<T>` (cursor) ใน `packages/shared` ห้ามนิยามรูปแบบเองต่อ endpoint
- รายการว่างตอบ `200` พร้อม `items: []` (offset ได้ `total: 0`, `total_pages: 0`) ขอหน้าที่เกินช่วงก็ตอบ `200` พร้อม `items: []` ไม่ใช่ 404
- `next_cursor` เป็น `null` เมื่อไม่มีหน้าถัดไป และ cursor เป็นค่าทึบ client ห้ามแกะหรือสร้างเอง
- ถ้ารายการอยู่ภายใน object ที่มีข้อมูลอื่น (เช่น รายการวันลาของใบลา) ให้ใช้ `Page<T>` เป็นค่าของฟิลด์นั้น เช่น `{ "leave": { ... }, "days": { "items": [...], "page": 1, ... } }`

#### 5.5.4 การเรียงลำดับ

- ต้องเรียงลำดับแบบแน่นอนเสมอ (เช่น `order by id`) ถ้าเรียงด้วยคอลัมน์ที่ค่าซ้ำได้ ให้ต่อด้วย `id` เป็นตัวตัดสินเสมอ ไม่เช่นนั้นข้ามหน้าแล้วข้อมูลจะซ้ำหรือหาย
- ถ้าจะเปิดให้ client เลือกเรียง (`sort`) ต้องมีรายการคอลัมน์ที่อนุญาต (whitelist) ห้ามรับชื่อคอลัมน์ตรงๆ จาก client

#### 5.5.5 การเขียนโค้ด

| ชั้น | หน้าที่ |
|---|---|
| Routes | อ่าน query ด้วย `pagination_query_schema` แล้วส่ง `page`/`page_size` ให้ Service |
| Service | ประกอบ `Page<T>` (คำนวณ `total_pages`) และแปลงแถวเป็นข้อมูล API |
| Repository | รับ `limit`/`offset` ส่งคืน `rows` และ `total` (ใช้ query `count` แยก) ห้ามดึงทั้งตารางแล้วตัดในหน่วยความจำ |

- ถ้า query มี join ให้นับ `total` จากแถวหลักของโมดูลตัวเอง (`count(distinct <คีย์หลัก>)`) เพื่อไม่ให้จำนวนเพี้ยนจากการ join
- ตัวกรอง (filter) ที่เพิ่มในอนาคตใช้ชื่อพารามิเตอร์ `snake_case` และต้องตรวจด้วย zod เช่นกัน

#### 5.5.6 สถานะปัจจุบัน

- **แบ่งหน้าแล้ว (offset):** `GET /examples` (`?page=&page_size=&status=` ได้ `Page<Example>`) ใช้ `pagination_query_schema` / `Page<T>` ใน `packages/shared` และ `toPage` / `offsetOf` ใน `apps/api/src/lib/page.ts`
- ยังไม่มี endpoint ที่คืนรายการโดยไม่แบ่งหน้า

### 5.6 ความเสถียรของ API

- **`code` ที่ปล่อยใช้งานแล้วห้ามเปลี่ยนชื่อหรือลบ** เพราะ Web ใช้ `switch` ตาม `code` ถ้าต้องการเปลี่ยน ให้เพิ่มรหัสใหม่และเลิกใช้รหัสเก่าอย่างมีกำหนดการ
- การเปลี่ยนแปลงที่ทำให้ client เดิมพัง (breaking change) เช่น เปลี่ยนชื่อฟิลด์ ลบฟิลด์ เปลี่ยนความหมายของค่า ต้องแจ้งทีม Web ล่วงหน้า การเพิ่มฟิลด์ใหม่ที่ไม่บังคับถือว่าไม่ใช่ breaking change
- เมื่อมี client ภายนอกรายแรก ให้เริ่มใส่เวอร์ชันใน URL (เช่น `/v1`) ตอนนี้ยังไม่มี

### 5.7 ฝั่ง Web: การอ่าน response

- ตรวจผลด้วย `response.ok` ของ `fetch`
- เมื่อผิดพลาด อ่าน body เป็น type `ProblemDetails` จาก `packages/shared`
- ตัดสินใจด้วย `code` ใน `switch` ห้ามเช็คจากข้อความ `title` หรือ `detail`
- แสดง `title`/`detail` ให้ผู้ใช้ได้ (เป็นภาษาไทยแล้ว) และแสดง `errors` ตามช่องที่ผิด

---

## 6. ความปลอดภัยและสภาพแวดล้อม

### 6.1 Environment variables

- ไฟล์ `.env` ห้าม commit ค่าตัวอย่างอยู่ที่ `.env.example` (ห้ามใส่ค่าจริงใน `.env.example`)
- ต้องเปลี่ยน secret ทุกตัวก่อนใช้งานจริง ได้แก่ `JWT_*`, รหัสผ่านฐานข้อมูล และ `CORE_OIDC_CLIENT_SECRET` (`env.ts` ปฏิเสธค่าตัวอย่าง `change-me` และรหัสผ่านฐานข้อมูลเริ่มต้นเมื่อ `NODE_ENV=production`)
- อ่านผ่าน `apps/api/src/config/env.ts` (ตรวจด้วย zod) เท่านั้น ห้ามอ่าน `process.env` ตรงๆ ที่อื่น (ยกเว้น (ถอดออกแล้ว) ซึ่งเป็นเครื่องมือ dev แยกต่างหาก)
- แยกค่าของ development และ production ให้ชัดเจน ห้ามใช้ secret ชุดเดียวกัน รวมถึง client ของระบบกลาง: เครื่อง dev ใช้ PCSHS Data Center จริง (เทมเพลตไม่มีระบบกลางจำลองแล้ว) ด้วย Profile SSO แยกสำหรับพัฒนาที่ตั้ง callback `http://localhost` ไว้ ห้ามนำ client secret ของโปรดักชันมาไว้บนเครื่อง dev (secret มีชุดเดียวต่อ Profile และใช้ทั้งเข้าสู่ระบบและ API ข้อมูล)
- ไม่เขียนโดเมนจริงของระบบกลางไว้ในโค้ด เอกสาร หรือ `.env.example` (โดเมนจะย้าย) ค่าจริงมาจากไฟล์คู่มือเข้า `.env` ด้วย `tools/setup/core-env.mjs` เท่านั้น

### 6.2 Authentication: เข้าสู่ระบบผ่านระบบกลาง PCSHS Data Center (SSO)

แอปนี้ **ไม่มีหน้ากรอกรหัสผ่านและไม่มีบัญชีของตัวเอง** ผู้ใช้ทุกคนเข้าสู่ระบบด้วยบัญชีโรงเรียนที่บริการเข้าสู่ระบบของ PCSHS Data Center ด้วย OpenID Connect (Authorization Code + PKCE) ตามไฟล์คู่มือที่ผู้พัฒนาระบบดาวน์โหลดจากเมนู "SSO และ API Access" ของ Data Center (บริการเป็น OAuth provider ของ better-auth ที่อยู่ของทุก endpoint มาจาก discovery `<issuer>/.well-known/openid-configuration`)

```
เว็บ: ลิงก์ GET /auth/login?return_to=…  →  API สร้างคำขอ (state/nonce/PKCE) + คุกกี้ผูกเบราว์เซอร์  →  302 ไประบบกลาง
ระบบกลาง: ผู้ใช้เข้าสู่ระบบ (ครั้งแรกกดอนุญาตที่หน้าขออนุญาต)  →  redirect กลับ GET /auth/callback?code&state&iss
API: ตรวจคำขอ → แลก code → ตรวจ ID token → อ่าน userinfo → บันทึก users → ออก session ของแอปนี้ → 302 กลับเว็บ (return_to)
```

- โค้ดอยู่ที่ `modules/auth/sso.client.ts` (ใช้ `openid-client` เท่านั้น ห้ามเขียนการตรวจ token เอง) และ `auth.service.ts` (`startSso`, `completeSso`)
- **ต้องตรวจครบทุกข้อ**: `state` ใช้ได้ครั้งเดียว (เก็บเฉพาะแฮชใน `auth.sso_requests` ลบทิ้งด้วย `DELETE … RETURNING` ตอนใช้) อายุไม่เกิน 10 นาที, คุกกี้ผูกเบราว์เซอร์ `sso_bind` ตรงกับคำขอ (กัน login CSRF), PKCE S256, `iss` ของ callback, ลายเซ็น ES256 ของ ID token (`enableNonRepudiationChecks`), `aud`, `exp`, `nonce` และ `sub` ของ userinfo ตรงกับ ID token
- **ผูกผู้ใช้ด้วย `sub` เท่านั้น** (ห้ามใช้อีเมล) ข้อมูลอื่นทั้งหมด (ชื่อ โรงเรียน บทบาท สิทธิ์) อ่านจาก userinfo แล้วบันทึกทับใน `users` ทุกครั้งที่เข้าสู่ระบบ (`users_service.syncFromCentral`) `sub` เป็นของบริการเข้าสู่ระบบที่ออกให้ ย้ายระบบกลางแล้ว `sub` ของคนเดิมเปลี่ยน (`docs/data-center-migration.md`)
- ข้อมูลกลุ่มโรงเรียน (`school_*`, `roles`, `permissions`) มาทาง userinfo ค่าจาก userinfo ทับ ID token อ่านข้อมูลจากส่วนกลางแบบไม่ไว้ใจรูป (zod ที่ `claims_schema`) ช่องผิดชนิดถือว่าไม่มี ยกเว้น `sub` ช่องที่แอปไม่ใช้ (เช่น `picture`) ไม่เก็บ
- **ไม่เก็บ token ของส่วนกลาง** (access token ของส่วนกลางใช้อ่าน userinfo ครั้งเดียวแล้วทิ้ง) ห้าม log `code`, query ของ callback, token หรือ client secret (`describeOidcError` ตัด secret ออก)
- `/auth/login` และ `/auth/callback` เป็นการเปลี่ยนหน้าของเบราว์เซอร์ ตอบ redirect เสมอ ข้อผิดพลาดส่งกลับเว็บเป็น `/login?error=<SSO_ERROR_CODES>` ห้ามตอบหน้า error ดิบหรือ JSON
- `return_to` ต้องผ่าน `return_to_schema` (path ในเว็บนี้เท่านั้น ขึ้นต้นด้วย `/` เดียว) กัน open redirect
- callback (`CORE_OIDC_REDIRECT_URI`) ต้องตรงทุกตัวอักษรกับรายการ Callback ที่ผู้พัฒนาตั้งเองในเมนู "SSO และ API Access" และ path ลงท้ายด้วย `/auth/callback`
- ผู้ใช้กด "ไม่อนุญาต" ที่หน้าขออนุญาต = callback ได้ `error=access_denied` → `/login?error=sso_access_denied` ถูกจำกัดความถี่ = 429 ที่เนื้อหาไม่มีรหัส OAuth (openid-client โยน `ClientError` ที่มี `Response` ใน `cause`) → `sso_rate_limited`

**access token ของแอปนี้** (หลังเข้าสู่ระบบแล้ว)

- JWT อายุสั้น (`ACCESS_TTL_SECONDS`) ส่งผ่าน `Authorization: Bearer` มีแค่ id ผู้ใช้ (`sub`) และเวลาหมดอายุ
- ใช้ secret แยกกันสำหรับ access และ refresh token ตรวจ `issuer` และกำหนด algorithm (`HS256`) ตอน verify ทุกครั้ง

### 6.3 Refresh token (session ของแอปนี้)

- เก็บใน httpOnly cookie **หมุนเวียนทุกครั้งที่ใช้** ใบเก่าใช้ได้ครั้งเดียว
- **DB เก็บเฉพาะ `jti`** ห้ามเก็บตัว token ลง DB
- **ตรวจการใช้ซ้ำ (reuse detection)**: token ที่ถูกใช้ไปแล้วถูกนำกลับมาใช้ = ถูกขโมย เพิกถอนทุก token ของผู้ใช้นั้น (ยกเว้นช่วงผ่อนผัน `REFRESH_GRACE_SECONDS` สำหรับสองแท็บ refresh พร้อมกัน)
- การหมุนต้องเป็น **atomic** (`revokeIfActive` เพิกถอนแบบมีเงื่อนไขในคำสั่งเดียว)
- **เพดานอายุ session** `SESSION_MAX_HOURS` นับจากเข้าสู่ระบบผ่านระบบกลาง ต่ออายุกี่ครั้งก็ไม่เลื่อน เกินแล้วต้องเข้าสู่ระบบใหม่ (ซึ่งได้สิทธิ์ล่าสุดจากส่วนกลางด้วย)
- logout เพิกถอน token และล้าง cookie **ของแอปนี้เท่านั้น** ระบบกลางยังไม่รองรับการออกจากระบบข้ามระบบสำหรับระบบย่อย หน้าเว็บจึงเตือนผู้ใช้เครื่องร่วมให้ออกจากระบบกลางเอง

### 6.4 Cookie และ CSRF

- cookie ของ refresh token: `httpOnly`, `secure` ใน production (หรือเมื่อเว็บเป็น https), `sameSite: "lax"`, `path` แคบเฉพาะเส้นทาง `/auth` ของ API (คำนวณจาก `CORE_OIDC_REDIRECT_URI` ใน `env.ts` รองรับ API ที่อยู่หลัง proxy ใต้ path อื่น) และเป็นคุกกี้ session (ไม่ใส่ expires)
- cookie `sso_bind`: `httpOnly`, path เฉพาะ callback, อายุ 10 นาที **ต้องเป็น `sameSite: "lax"` ห้าม `strict`** เพราะ callback เป็นการเด้งจากเว็บระบบกลาง (คนละ site) คุกกี้ strict จะไม่ถูกส่งมาและเข้าสู่ระบบไม่ได้
- endpoint ที่เปลี่ยนสถานะห้ามใช้ `GET` ยกเว้น `/auth/login` และ `/auth/callback` ที่มาตรฐาน OAuth กำหนด (ป้องกันด้วย state ใช้ครั้งเดียว + คุกกี้ผูกเบราว์เซอร์)
- endpoint ที่ใช้คุกกี้ refresh (`/auth/refresh`, `/auth/logout`) ต้องผ่าน `requireTrustedOrigin` (ตรวจ header `Origin` เท่ากับเว็บของเรา)
- access token ส่งใน header จึงไม่ถูกเบราว์เซอร์ส่งอัตโนมัติและไม่เสี่ยง CSRF

### 6.5 รหัสผ่านและ client secret

- แอปนี้ **ไม่เก็บรหัสผ่าน** และห้ามเพิ่มช่องทางเข้าสู่ระบบอื่นนอกจากบริการเข้าสู่ระบบของ PCSHS Data Center (เช่น ฟอร์มรหัสผ่านของตัวเอง, Google ตรง, ThaiD ตรง) ระบบกลางกำหนดให้ระบบย่อยเข้าสู่ระบบทางนี้ทางเดียว
- `CORE_OIDC_CLIENT_SECRET` อยู่ใน `.env` ของเซิร์ฟเวอร์เท่านั้น ห้าม commit ห้ามส่งให้เว็บ (ห้ามตั้งชื่อขึ้นต้นด้วย `NEXT_PUBLIC_`) ห้าม log secret ตัวเดียวกันใช้ยืนยันตัวกับ API ข้อมูลด้วย (HTTP Basic สร้างใน `lib/core-data.ts` ที่เดียว) รั่วไหลแล้วให้กด "สร้าง secret ใหม่" ที่เมนู "SSO และ API Access" ทันที (ค่าเดิมใช้ไม่ได้ทันที) แล้วติดตั้งค่าใหม่ด้วย `tools/setup/core-env.mjs --force`

### 6.6 Authorization (สิทธิ์การเข้าถึง)

เข้าสู่ระบบสำเร็จไม่ได้แปลว่ามีสิทธิ์เข้าถึงทุก resource

- ทุก endpoint ต้องกำหนดว่าใครเข้าถึงได้ ทั้งระดับสิทธิ์ (`requireAccess(resource, action)`) และระดับข้อมูล (โรงเรียน เจ้าของ) **ห้ามตรวจชื่อบทบาทตรงๆ ในเส้นทาง** (ถ้าต้องให้สิทธิ์ตามบทบาท ใช้ `ROLE_ACCESS` ดู 6.6.1)
- **ห้ามเชื่อ `user_id` หรือ `school_id` จาก request** ใช้ `currentUser(req)` / `currentSchoolId(req)` เสมอ
- ป้องกัน IDOR: ทุก endpoint ที่รับ ID จาก URL ต้องตรวจว่าผู้เรียกมีสิทธิ์กับ resource นั้น ไม่ใช่แค่เข้าสู่ระบบแล้ว
- การตรวจสิทธิ์ทำที่ฝั่งเซิร์ฟเวอร์เสมอ ห้ามพึ่งการซ่อนปุ่มหรือหน้าจอฝั่ง Web
- ตอบ `403` (`forbidden`) เมื่อไม่มีสิทธิ์ และใช้ `404` แทนเมื่อการยืนยันว่า resource มีอยู่เป็นการเปิดเผยข้อมูล (เช่น ข้อมูลของโรงเรียนอื่น)
- **access token ไม่เก็บบทบาทหรือสิทธิ์** `requireAuth` อ่านบทบาทและสิทธิ์จากแถวของผู้ใช้ในฐานข้อมูลทุกคำขอ ห้ามเพิ่มบทบาทหรือสิทธิ์เข้าไปใน token

#### 6.6.1 โมเดลสิทธิ์

| แนวคิด | ที่อยู่ในโปรเจกต์ |
|---|---|
| บทบาทจากระบบกลาง (`student`, `personnel` คู่กับ `teacher` หรือ `staff`, `super_admin` เฉพาะผู้พัฒนาระบบกลาง และที่ส่วนกลางเพิ่มภายหลัง · คนที่ไม่อยู่ในทะเบียนของระบบกลางได้รายการว่าง) | `users.roles` (text[]) · ชื่อไทยใน `KNOWN_ROLES` / `role-labels.ts` |
| สิทธิ์จากระบบกลาง `{ "<รหัสระบบงาน>": ["read", ...] }` (PCSHS Data Center ส่ง `{}` เสมอในตอนนี้ เผื่อไว้) | `users.permissions` (jsonb) |
| ระบบงาน (resource) ที่แอปนี้ตรวจ และการกระทำ `read` / `create` / `update` / `delete` | `RESOURCES`, `ACCESS_ACTIONS` ใน `packages/shared/src/permissions.ts` |
| สิทธิ์เพิ่มตามบทบาทที่แอปกำหนดเอง (ค่าเริ่มต้นมีแค่ `school_admin` → `app_settings: update` ซึ่งไม่มีผลกับ PCSHS Data Center เพราะไม่ส่งบทบาทนี้ รอเจ้าของโปรเจกต์ตัดสิน) | `ROLE_ACCESS` ใน `permissions.ts` |
| สิทธิ์ที่ Dev ให้จากหน้าเว็บ "สิทธิ์การเข้าถึงเมนู" แก่บทบาท ระดับในแอป หรือรายบุคคล (6.6.6) | ตาราง `auth.menu_grants` · `GRANTABLE_ACTIONS` ใน `permissions.ts` |
| สิทธิ์ที่ได้จริง = จากส่วนกลาง + `ROLE_ACCESS` + สิทธิ์เมนูที่ Dev ให้ (บวกกัน) | `effectiveAccess` · ตรวจด้วย `requireAccess` (API) และ `useAccess().can` (เว็บ ใช้ซ่อนเมนูเท่านั้น) |

- **deny by default**: ไม่มีชื่อระบบหรือการกระทำในสิทธิ์ = ไม่มีสิทธิ์
- **ทุกบัญชีโรงเรียนเข้าแอปได้**: PCSHS Data Center ไม่กรองบทบาทให้ (ไม่มีตัวเลือก "บทบาทที่เข้าระบบนี้ได้" แบบระบบกลางเดิม) เข้าสู่ระบบสำเร็จจึงไม่ได้แปลว่ามีสิทธิ์ใช้ระบบงานใด ทุกเส้นทางตรวจด้วย `requireAccess`
- **บทบาทและสิทธิ์จากระบบกลางเป็นค่า ณ ตอนเข้าสู่ระบบ** (ส่วนกลางไม่มี refresh token และไม่แจ้งเมื่อข้อมูลเปลี่ยน) เปลี่ยนที่ส่วนกลางแล้วมีผลเมื่อผู้ใช้เข้าสู่ระบบใหม่ ช้าสุดไม่เกิน `SESSION_MAX_HOURS` ส่วนสิทธิ์ที่ตั้งในแอป (6.6.4, 6.6.6) มีผลทันที
- **เพิ่มระบบงาน (resource) ใหม่** เลือกแบบใดแบบหนึ่ง
  1. **ให้จากหน้าเว็บ "สิทธิ์การเข้าถึงเมนู"** (6.6.6, แนะนำ): เพิ่มรหัสใน `RESOURCES`, `GRANTABLE_ACTIONS` และ `MENU_GRANT_MENUS` แล้ว Dev ติ๊กให้บทบาท (เช่น `teacher`) ระดับในแอป หรือบุคคลเองโดยไม่ต้องแก้โค้ดอีก
  2. **ให้ตามบทบาทใน `ROLE_ACCESS`** (เช่น `{ teacher: { leave: ["read", "create"] } }`) ต้องผ่านการรีวิว เพราะให้ทุกคนที่มีบทบาทนั้นจากโค้ด
  3. **สิทธิ์จาก `permissions` ของระบบกลาง**: ยังไม่มี (PCSHS Data Center ส่ง `{}`) ถ้าวันหน้าส่ง ให้เพิ่มรหัสเดียวกันใน `RESOURCES` รหัสต้องตรงกับที่ส่วนกลางส่งมาทุกตัวอักษร
- บทบาทและรหัสสิทธิ์ที่ส่วนกลางส่งมาจริงดูได้ที่หน้า "บัญชีและสิทธิ์ของฉัน" (`/dashboard/account`) หลังเข้าสู่ระบบ
- **ข้อมูลแยกตามโรงเรียน**: ตารางงานมี `school_id` (ค่าจาก `school_id` ของส่วนกลาง) ทุก query ต้องกรองด้วย `currentSchoolId(req)` (ผู้ใช้ไม่สังกัดโรงเรียนได้ `403 school_required`) ข้อมูลของโรงเรียนอื่นตอบ `404` ตัวอย่างครบชุดอยู่ใน `modules/examples`
- **ยังไม่ได้ทำ**: กฎระดับแถวที่ละเอียดกว่าโรงเรียน (เช่น ครูเห็นเฉพาะห้องตัวเอง) และการดูข้ามโรงเรียนของผู้ดูแลส่วนกลาง ทำเป็นรายระบบงานเมื่อมีความต้องการจริง

#### 6.6.2 ผู้จัดการระบบ และหน้าตั้งค่า Callback

- resource `system_admin` เป็นของแอปเอง ได้จากรายชื่อในตาราง `auth.system_managers` ทางเดียว (ไม่ได้มาจากระบบกลาง และห้ามใส่ใน `ROLE_ACCESS`; `effectiveAccess` ทิ้งค่าชื่อนี้ที่มากับสิทธิ์ของส่วนกลาง) `read` = ผู้จัดการระบบทุกคน `update` = เจ้าของ (คนแรก) `requireAuth` อ่านสถานะนี้จากฐานข้อมูลทุกคำขอ ถอนแล้วมีผลทันที
- เส้นทาง `/settings/*`, `/status/server`, `/logs*` ใช้ `requireAccess("system_admin", "read")` ฝั่งเว็บ เมนู Components / สถานะเซิร์ฟเวอร์ (มีแท็บการโจมตี) / ตั้งค่า Callback / กำหนดผู้ดูแล ใช้สิทธิ์เดียวกัน
- ตั้งคนแรก: ยังไม่มีแถวในตาราง และอีเมลของผู้เรียก (`users.email` ตามที่ระบบกลางส่งมา) อยู่ใน `FIRST_MANAGER_EMAILS` ของ `.env` (ไม่ตั้ง = ไม่มีใครผ่านทางนี้) หรือผู้เรียกมีบทบาท `FIRST_MANAGER_ROLE` (`school_admin` ทางเดิมของ PCSHS-Core ซึ่ง PCSHS Data Center ไม่ส่ง จึงไม่มีผลตอนนี้) จึง `POST /system-managers/claim` ได้ (กันกดพร้อมกันด้วย advisory lock + partial unique index ของ `is_owner`) ทางอีเมลเพิ่ม 2026-12-07 ตอนย้ายระบบกลาง รอเจ้าของโปรเจกต์ยืนยัน เจ้าของเพิ่ม/ถอนคนอื่นผ่าน `/system-managers` (สัญญาและรหัสสถานะอยู่ที่ `packages/shared/src/system-managers.ts`) ถอนเจ้าของไม่ได้ ไม่มีการโอนเจ้าของผ่านหน้าเว็บ
- เพิ่มด้วยอีเมลล่วงหน้า: แถวค้าง `user_id` เป็น null จนบัญชีที่อีเมลตรงกันเข้าสู่ระบบ (ผูกใน `auth.service` หลัง `syncFromCentral`; ระบบกลางส่ง `email_verified = false` = ไม่ผูก) คำค้นชื่อ/อีเมลส่งใน body ของ `POST /system-managers/candidates/search` ไม่อยู่ใน path/query
- resource `app_settings` เหลือใช้กับการแก้หน้า "เกี่ยวกับ" (`update` ให้ `school_admin` ผ่าน `ROLE_ACCESS` ซึ่งไม่มีผลกับ PCSHS Data Center ตอนนี้ Dev ให้จากหน้า "สิทธิ์การเข้าถึงเมนู" แทน)
- **แสดงและตรวจได้ แก้จากหน้าเว็บไม่ได้**: ค่าการเชื่อมต่อ (`CORE_OIDC_*`, `CORE_API_URL`, `CORS_ORIGIN`) ผูกกับที่อยู่ของ API ที่ deploy ไว้ ถ้าแก้ผิดจะไม่มีใครเข้าสู่ระบบได้ รวมถึงผู้ดูแลเอง จึงแก้ที่ `.env` ของเซิร์ฟเวอร์เท่านั้น ห้ามเพิ่มการแก้ค่าเหล่านี้ผ่าน API
- **ห้ามส่ง client secret** ออกจาก API ในรูปใดๆ (ส่งแค่สถานะ `configured` / `placeholder`)
- `POST /settings/sso/check` ส่งคำขอไประบบกลางจริง (discovery + เปิดหน้า authorize โดยไม่ตามการ redirect บริการตอบคำขอจาก fetch เป็น `200 { redirect: true, url }` แทน 302 และคำขอที่ไม่รับพาไปหน้าเข้าสู่ระบบพร้อม `?error=` เช่น `invalid_redirect` `invalid_client` `client_disabled`) จึงต้องมี rate limit ไม่บันทึกคำขอ SSO และ **ห้ามลองแลก token** เพื่อตรวจ secret (การแลก token ที่ล้มเหลวนับรวมใน rate limit ของระบบกลาง) ความถูกต้องของ secret ดูจาก `POST /settings/sso/data-api/check` (เรียก `GET /me` ของ API ข้อมูลด้วย HTTP Basic ตัวนับ rate limit แยก) และ "เข้าสู่ระบบสำเร็จครั้งล่าสุด"
- สถิติการเข้าสู่ระบบในหน้านี้เป็นจำนวนรวมของทั้งแอป ห้ามแสดงรายบุคคล


#### 6.6.3 เมนูตามสิทธิ์ (ฝั่ง Web)

- เมนูทั้งหมดอยู่ใน `apps/web/src/components/dashboard/systems.ts`
  - **ระดับระบบ:** `resource` ของแต่ละระบบ = ต้องมีสิทธิ์ `read` จึงเห็นระบบนั้น ไม่ระบุ = ทุกคนที่เข้าสู่ระบบเห็น
  - **ระดับเมนู:** รายการมี `access: { resource, action }` ได้ ไม่ระบุ = ทุกคนที่เห็นระบบนั้นเห็น กรองด้วย `visibleNav(items, can)`
- `AccessProvider` ดึง `GET /auth/me/access` ครั้งเดียวต่อการเปิดหน้า (สิทธิ์จากส่วนกลางไม่เปลี่ยนระหว่าง session ส่วนสิทธิ์ที่แอปให้เอง 6.6.4 และ 6.6.6 เปลี่ยนแล้วเห็นเมื่อโหลดหน้าใหม่) ปุ่มในหน้าใช้ `useAccess().can` ซ่อนได้ แต่การตรวจจริงอยู่ที่ API เสมอ
- หน้าใหม่เพิ่มชื่อใน `PAGE_TITLES` ของ `dashboard-shell.tsx` เพื่อให้ breadcrumb ถูก
- เปิดหน้าที่เป็นเมนูของระบบใด (ลิงก์ตรงหรือจากหน้าแรก) breadcrumb แสดงชื่อระบบนั้น (`SystemProvider`)

#### 6.6.4 ระดับผู้ใช้ในแอป: ผู้ใช้งานทั่วไป / ผู้จัดการโรงเรียน / ผู้จัดการกลุ่ม

- ข้อมูลของระบบงานแบ่ง 3 ระดับ: ผู้ใช้งานทั่วไปเห็นของตนเอง · ผู้จัดการโรงเรียน (resource `school_manager`) เห็นทั้งโรงเรียนที่ตนสังกัด · ผู้จัดการกลุ่ม (resource `group_manager`) เห็นทุกโรงเรียน
- สองระดับหลังมาจากตาราง `auth.app_managers` ทางเดียว (`level` = `school` | `group`, คนเดียวมีได้ทั้งสองแถว) บทบาทจากระบบกลาง (เช่น `teacher`, `super_admin`) ไม่ให้สิทธิ์นี้ และห้ามใส่ใน `ROLE_ACCESS` (`LOCAL_RESOURCES` ใน `packages/shared/src/permissions.ts`) `requireAuth` อ่านจากฐานข้อมูลทุกคำขอ ตั้งหรือถอนแล้วมีผลทันที
- โรงเรียนของผู้จัดการโรงเรียน = `users.school_id` ตามระบบกลาง (`currentSchoolId(req)`) ตารางนี้ไม่เก็บโรงเรียน ย้ายโรงเรียนที่ระบบกลางแล้วขอบเขตเปลี่ยนตาม
- ผู้ตั้งคือ Dev: ทุกคนที่มี `system_admin: read` เพิ่ม/ถอนผู้จัดการโรงเรียนและกลุ่มได้ผ่าน `/app-managers` (สัญญาที่ `packages/shared/src/app-managers.ts`, โมดูล `apps/api/src/modules/app-managers/`) ส่วนรายชื่อ Dev เองยังเป็นกติกา 6.6.2 (เฉพาะเจ้าของ) เพิ่มได้ทั้งจากคนที่เคยเข้าสู่ระบบและอีเมลล่วงหน้า (ผูกตอนเข้าสู่ระบบ กติกาเดียวกับ 6.6.2)
- แบบอย่างการเขียนระบบงาน 3 ระดับอยู่ที่โมดูล `examples` (กติกาในหัวไฟล์ `packages/shared/src/examples.ts`): `GET /examples?scope=mine|school|all` ตรวจสิทธิ์ตาม scope ใน service; รายการเดี่ยวใช้ `reachFor` ประกอบขอบเขตจากสิทธิ์ของผู้เรียก แล้วใส่เป็นเงื่อนไขใน `where` ของคำสั่ง select/update/delete เอง (ไม่ตรวจก่อนแล้วค่อยทำ) อยู่นอกขอบเขต = 404 ระบบงานใหม่ที่แยกตามโรงเรียนให้ทำตามรูปแบบนี้
- Dev (ทุกคนที่มี `system_admin`) ดู เพิ่ม แก้ และลบข้อมูลระดับโรงเรียนและระดับกลุ่มได้เท่าผู้จัดการ โดยไม่ต้องตั้งตัวเอง: `effectiveAccess` ให้ครบทุก action ของ `school_manager` และ `group_manager` (ระดับโรงเรียนใช้โรงเรียนที่ Dev สังกัดตามระบบกลาง) การเพิ่มรายการของระบบงานยอมเมื่อมี `create` ของระบบงานนั้นจากส่วนกลาง หรือของระดับผู้จัดการ (ผู้จัดการโรงเรียน ผู้จัดการกลุ่ม และ Dev จึงเพิ่มได้) รายการใหม่เป็นของโรงเรียนที่ผู้เพิ่มสังกัด เว้นแต่ผู้มี `group_manager: create` (ผู้จัดการกลุ่มและ Dev) เลือกโรงเรียนอื่นในฟอร์มของหน้า "รายการทุกโรงเรียน" (`school_id` ใน body ของ `POST /examples`; ไม่มีสิทธิ์ = 403, ไม่รู้จักโรงเรียน = 404 `school_not_found`; รายการที่มีอยู่แล้วย้ายโรงเรียนไม่ได้)
- รายชื่อโรงเรียนไม่มีตารางของตัวเอง (6.6.5): `GET /examples/schools` คืนโรงเรียนของบัญชีใน `users` รวมกับโรงเรียนที่มีรายการ พร้อมจำนวนรายการ ใช้เป็นทั้งตัวกรองและตัวเลือกตอนเพิ่ม โรงเรียนที่ยังไม่มีใครเข้าสู่ระบบจึงยังไม่อยู่ในรายการ ชื่อโรงเรียนของรายการหาจาก `school_id` ของรายการ ไม่ใช่โรงเรียนของผู้สร้าง `GET /auth/me/access` ส่ง `via_dev` = ระดับที่ได้เพราะเป็น Dev เท่านั้น (`devViewResources`) เว็บใช้ `useAccess().viaDev(resource)` ติดป้ายสีเทา "Dev" ที่หัวกลุ่มเมนู และไม่นับเป็นระดับของบัญชีในหน้าบัญชี
- หัวกลุ่มเมนูใน sidebar ใช้ชื่อสั้นไม่มีคำอธิบาย: ทั่วไป / โรงเรียน / กลุ่ม จภ. / DEV (`SECTIONS[].name` ใน `systems.ts`)
- สถานะปัจจุบัน: ยังไม่มีตารางประวัติการตั้ง/ถอนผู้จัดการ (รู้ได้จาก `added_by` ของแถวที่ยังอยู่ และ `request_logs` เท่านั้น) เครื่องอื่นต้อง `pnpm db:push` เพื่อสร้าง `auth.app_managers`

#### 6.6.5 ข้อมูลจากระบบกลาง (scope) เป็นฐานเดียว ห้ามเก็บซ้ำ

เจ้าของโปรเจกต์กำหนด (2026-12-04): ระบบงานที่พัฒนาต่อจากเทมเพลตนี้ต้องใช้ข้อมูลที่ขอจากระบบกลางเป็นฐาน และ **ห้ามสร้างฐานข้อมูลที่ซ้ำซ้อนกับข้อมูลนั้นเด็ดขาด** ใช้กับข้อมูลจาก API ข้อมูลของ PCSHS Data Center ด้วย (19 ชุดใน `EXT_DATASETS` ของ `packages/shared/src/core-data.ts`: ทะเบียนนักเรียนและบุคลากร โรงเรียน ปฏิทิน ภาคเรียนและคาบ สถานที่ ห้องเรียน โครงสร้างโรงเรียน หลักสูตรและรายวิชา ตารางสอบ ตารางสอน รายวิชาที่เปิดสอน กิจกรรม โครงงาน ผลการเรียน เวลาเรียน ตำแหน่งและงาน ใบอนุญาตประกอบวิชาชีพ และการลา)

ข้อมูลที่ระบบกลางส่งให้ (ตรงกับตาราง "ข้อมูลที่ขอจากระบบกลาง (scope)" ในหน้าตั้งค่า Callback (SSO), `SCOPE_INFO` ใน `components/settings/sso-settings-page.tsx`):

| scope | ข้อมูล | อยู่ที่ (ที่เดียว) |
|---|---|---|
| `openid` | รหัสผู้ใช้ `sub` | `users.sub` |
| `profile` | ชื่อที่แสดง ชื่อจริง นามสกุล | `users.name`, `given_name`, `family_name` |
| `email` | อีเมล | `users.email` |
| `school` | โรงเรียนที่สังกัด | `users.school_id`, `school_code`, `school_name` |
| `roles` | บทบาทในระบบกลาง | `users.roles` |
| `permissions` | สิทธิ์รายระบบงาน | `users.permissions` |

ตาราง `users` เป็นสำเนาที่อัปเดตจากระบบกลางทุกครั้งที่เข้าสู่ระบบ เป็นที่เก็บเดียวของข้อมูลกลุ่มนี้

- **ต้องทำ**: ตารางของระบบงานอ้างคนด้วย `users.id` (uuid, FK) แล้ว join เอาชื่อ อีเมล ชื่อโรงเรียนตอนอ่าน อ้างโรงเรียนด้วย `school_id` ค่าเดียวกับที่ระบบกลางส่ง (ชื่อโรงเรียน join จาก `users` แบบ `GET /examples/schools`) ตรวจสิทธิ์ด้วย `requireAccess` / `useAccess().can` จากสิทธิ์ที่ระบบกลางส่ง
- **ห้าม**:
  - สร้างตารางที่เป็นทะเบียนของสิ่งที่ระบบกลางเป็นเจ้าของ: ผู้ใช้ บุคลากร ครู นักเรียน ผู้ปกครอง โรงเรียน บทบาท สิทธิ์ บัญชีและรหัสผ่าน
  - เพิ่มคอลัมน์ที่คัดลอกชื่อ อีเมล ชื่อโรงเรียน รหัสโรงเรียน บทบาท หรือสิทธิ์ ไปไว้ในตารางอื่น (เก็บ `users.id` หรือ `school_id` แทน)
  - ทำฟอร์มให้ผู้ใช้กรอกหรือแก้ข้อมูลกลุ่มนี้แล้วเก็บไว้ในแอป หรือนำเข้ารายชื่อจากไฟล์เพื่อสร้างคน (คนเข้ามาในระบบได้ทางเดียวคือเข้าสู่ระบบผ่านระบบกลาง) ฟอร์มที่แก้ข้อมูลของระบบกลางทำได้ทางเดียวคือเขียนกลับผ่าน `core_data` ตามข้อ "การเขียนกลับไปที่ระบบกลาง" ด้านล่าง
  - เพิ่มช่องที่ผู้ใช้แก้ได้ในตาราง `users`
- **ข้อมูลคนที่อยู่ใน API ข้อมูลของระบบกลาง** (นักเรียนและบุคลากรตามกลุ่มช่องที่ได้รับใน `EXT_FIELDS` เช่น ชื่อ ชั้น ห้อง เลขที่ รหัสนักเรียน สายงาน ตำแหน่ง สถานะ, รายชื่อโรงเรียน): ดึงผ่าน `core_data` ใน `apps/api/src/lib/core-data.ts` ตอนต้องใช้ ตารางของระบบงานเก็บแค่ `users.id` (คนที่เคยเข้าสู่ระบบแอปนี้แล้ว) หรือ `id` ของระบบกลาง (คนที่ยังไม่เคยเข้า) ห้ามคัดลอกชื่อ อีเมล ชั้น ห้อง ลงตาราง และห้ามทำงานตั้งเวลาดึงทั้งทะเบียนมาเก็บ จับคู่คนในแอปกับข้อมูลของระบบกลางด้วย `sub` (`users.sub` = `sub` ในข้อมูล) ห้ามใช้อีเมลเป็นกุญแจ ระบบงานยังต้องกรองตามโรงเรียนและสิทธิ์ของผู้ใช้เอง (ระบบกลางรู้แค่ขอบเขตของ Profile ไม่รู้ว่าผู้ใช้คนไหนขอ)
- **ข้อมูลของโรงเรียนที่อยู่ใน API ข้อมูลของระบบกลาง** (ปฏิทิน ภาคเรียนและคาบ สถานที่ ห้องเรียน โครงสร้างโรงเรียน หลักสูตรและรายวิชา ตารางสอบ ตารางสอน รายวิชาที่เปิดสอน กิจกรรม โครงงาน ตำแหน่งและงาน ใบอนุญาต การลา ผลการเรียน เวลาเรียน): กติกาเดียวกับข้อมูลคน ดึงผ่าน `core_data` ตอนต้องใช้ ตารางของระบบงานเก็บแค่รหัสอ้างอิงของระบบกลาง (เช่น `term_id`, `unit_id` ของห้อง, `id` ของรายวิชา, `section_id`) **ห้ามสร้างตารางที่เป็นทะเบียนของสิ่งเหล่านี้** (ภาคเรียน คาบ ห้องเรียน สถานที่ รายวิชา ตารางสอน ปฏิทินโรงเรียน ตำแหน่ง ใบลาของบุคลากร ฯลฯ) และห้ามคัดลอกชื่อวิชา ชื่อห้อง วันเปิดปิดภาค ลงตาราง ระบบงานที่ต้องการข้อมูลเพิ่มจากที่ระบบกลางมี ให้สร้างตารางที่มีเฉพาะช่องที่เพิ่มและอ้างรหัสของระบบกลาง ชุดที่ระบบนี้ยังไม่ได้รับให้ขอ Dev ของระบบกลางเพิ่มใน Profile ก่อน ไม่สร้างของตัวเองแทน
- **การเขียนกลับไปที่ระบบกลาง** (ชุดที่ `EXT_DATASETS[ชุด].levels` มี `write` / `full` และ Profile ได้ระดับนั้น: ปฏิทินของโรงเรียน สถานที่ รายวิชาของโรงเรียน วิชาสอบที่โรงเรียนเพิ่มเอง และช่องในทะเบียนนักเรียนกับบุคลากรตาม `EXT_WRITABLE_FIELDS`): เป็นการแก้ข้อมูลจริงที่ทุกระบบของโรงเรียนใช้ร่วมกัน จึงต้อง (1) ตรวจสิทธิ์ของผู้ใช้ด้วย `requireAccess` ที่ route ทุกครั้ง ระบบกลางไม่รู้ว่าผู้ใช้คนไหนสั่ง และบันทึกการเขียนเป็นชื่อระบบนี้ (2) จำกัดตามโรงเรียนของผู้ใช้เอง (`currentSchoolId(req)`) ห้ามรับ `school_id` จากคำขอมาส่งต่อ ยกเว้นระดับผู้จัดการกลุ่ม (3) ไม่เก็บสำเนาของข้อมูลที่เขียนลงตารางของแอป อ่านกลับจากระบบกลางเมื่อต้องแสดง (4) ข้อผิดพลาดจากระบบกลาง (`core_data_invalid` `core_data_conflict` `core_data_not_found`) ส่งต่อให้เว็บแสดงได้เลย แยกกรณีด้วย `CoreDataError.core_code` เมื่อจำเป็น (5) ห้ามเรียกเส้นเขียนในงานตั้งเวลา การนำเข้าเป็นชุด หรือเพื่อทดสอบ โดยไม่มีผู้ใช้ที่มีสิทธิ์เป็นคนสั่ง
- **ช่องข้อมูลขึ้นกับที่ Dev ของระบบกลางให้**: คำตอบของนักเรียนและบุคลากรมี `id`, `sub`, `school_id` เสมอ (ใบลามี `id`, `school_id`, `user_id`, `sub` ดู `extAlwaysFields`) ช่องอื่นมีเฉพาะกลุ่มช่องที่ได้รับ (ไม่ได้รับ = ไม่มี key, ได้รับแต่ไม่มีข้อมูล = `null`) โค้ดต้องรับมือกับช่องที่ไม่มีทุกครั้ง (ชนิดเป็น optional ห้ามใช้ `!` หรือ `as` เพื่อข้าม) ห้ามเดาว่ามีช่องใด ค่าชุดของทุกชุดข้อมูล (เช่น `status` `line` `position` `gender` `level` `category` `kind`) เป็น `OpenValue` อาจมีค่าใหม่ที่แอปยังไม่รู้จัก ห้าม `switch` แบบสมมติว่าครบ แสดงด้วย `extValueLabel` (ค่าใหม่ไม่ทำให้คำตอบล้ม มีแค่ชนิดของ JSON ที่ผิดจึงล้ม) ตัวกรอง `grade` `room` `line` `status` ใช้ได้เมื่อได้รับกลุ่มช่องนั้นเท่านั้น (ไม่ได้รับ = `403 core_field_not_granted`) ต้องการช่องเพิ่มให้ขอ Dev ของระบบกลาง
- **ข้อมูลอ่อนไหว** (กลุ่มช่องระดับ `sensitive`: เลขประจำตัวประชาชน วันเกิด ศาสนา สุขภาพ ครอบครัวและผู้ปกครอง ประเภทและเหตุผลการลา และชุดที่ `EXT_DATASETS[ชุด].sensitive` เป็นจริงทั้งชุด: ผลการเรียน เวลาเรียน) มีหน้าที่ตาม พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล: **ห้ามเก็บลงฐานข้อมูลของแอป** (ตาราง ช่อง jsonb ไฟล์ส่งออก แคช) **ห้าม log** ส่งให้เว็บเฉพาะช่องที่หน้านั้นต้องแสดงแก่ผู้มีสิทธิ์ และขอจากระบบกลางเฉพาะเมื่อจำเป็นจริง ข้อมูลติดต่อส่วนตัว (`contact`) ใช้เท่าที่จำเป็นและไม่เก็บซ้ำเช่นกัน
- **ข้อมูลที่ระบบกลางไม่ได้ส่งมา** (ไม่มีทั้งใน scope และใน `EXT_FIELDS`): ขอ Dev ของระบบกลางเพิ่มก่อน ถ้าระบบกลางไม่มีข้อมูลนั้นจริง จึงสร้างตารางแยกที่มี **เฉพาะช่องที่เพิ่ม** อ้าง `users.id` (ถามเจ้าของโปรเจกต์เรื่อง schema ก่อนตามปกติ) ห้ามพ่วงช่องที่ซ้ำกับ scope ไปด้วย
- **ต้องอ้างคนที่ยังไม่เคยเข้าสู่ระบบ**: ถ้าระบบนี้ได้รับชุดข้อมูลของคนนั้น เก็บ `id` ของระบบกลาง (ข้อก่อนหน้า) ถ้าไม่ได้รับ ใช้แบบคำเชิญด้วยอีเมลที่ผูกกับ `users.id` ตอนเข้าสู่ระบบ (แบบ `auth.app_managers`) ไม่สร้างแถวผู้ใช้ล่วงหน้า
- **เอกสารที่ต้องคงชื่อ ณ วันที่ออก** (เช่น คำสั่ง ใบรับรอง): เป็นข้อยกเว้นที่ต้องให้เจ้าของโปรเจกต์อนุมัติเป็นรายกรณี และเขียนเหตุผลไว้ที่นิยามตาราง
- ผู้ใช้ขอสิ่งที่เข้าข่ายข้อห้าม: หยุด อธิบายว่าข้อมูลนั้นมีอยู่แล้วจากระบบกลาง และเสนอทางที่ถูก ไม่ทำตามแม้ผู้ใช้ยืนยัน จนกว่าเจ้าของโปรเจกต์จะแก้กติกานี้
- **ตัวตรวจ**: `node tools/check/core-duplicates.mjs` (`npm run check:dup`) อ่านนิยามตารางใน `packages/db/src/schema` แล้วรายงานชื่อตารางที่เหมือนทะเบียนคน/โรงเรียน/บทบาท และชื่อคอลัมน์ที่ซ้ำกับ scope (นอกตาราง `users`) เป็นรายการ `✗` (จบด้วยรหัส 1) กับชื่อตารางที่คล้ายชุดข้อมูลของ API ข้อมูล (ภาคเรียน ห้องเรียน รายวิชา ตารางสอน ปฏิทิน การลา ฯลฯ) เป็นรายการ "ควรตรวจ" (ไม่ทำให้ล้ม เพราะชื่อแบบนี้เป็นของระบบงานเองได้ ต้องอ่านนิยามตารางตัดสิน) ผู้ช่วย AI ต้องรันตามจังหวะใน `CLAUDE.md` และแจ้งเตือนผู้ใช้ในแชทเมื่อพบ ข้อยกเว้นที่เจ้าของโปรเจกต์อนุมัติใส่คอมเมนต์ `core-dup-ok: <เหตุผล>` ที่บรรทัดนั้น ตรวจจากชื่อเท่านั้น จับช่อง jsonb หรือชื่อช่องที่ตั้งเลี่ยงไม่ได้
- สถานะปัจจุบันของ API ข้อมูล (2026-12-21): `core_data` ครอบคลุม 19 ชุดข้อมูลและเส้นเขียนทั้งหมดของ Data Center รุ่น 2026-12-20 แล้ว แต่ **ยังไม่มีระบบงานใดในเทมเพลตเรียกเส้นเขียน** และรูปคำตอบของ 16 ชุดใหม่เขียนจากสัญญาของ Data Center ยังไม่ได้ลองกับ Data Center จริง (ถ้ารูปไม่ตรง จะได้ `core_api_unavailable` และ log บอกชื่อช่องที่ไม่ตรง ให้แก้ `core-data-sets.ts` กับ `lib/core-data.schemas.ts`) ยังไม่มีเทสต์อัตโนมัติของการแปลงข้อผิดพลาด
- สถานะปัจจุบัน: ไม่มีตารางใดเก็บซ้ำ `examples` เก็บ `school_id` กับ `created_by` (อ้างอิง) · `auth.system_managers` / `auth.app_managers` เก็บอีเมลเฉพาะคำเชิญที่ยังไม่ผูกบัญชี (ผูกแล้วล้างเป็น null, มี `core-dup-ok`)

#### 6.6.6 สิทธิ์การเข้าถึงเมนู (Dev ให้จากหน้าเว็บ)

- หน้า "สิทธิ์การเข้าถึงเมนู" (`/dashboard/settings/menu-access`, ส่วน DEV) ให้ Dev ติ๊กสิทธิ์ ดู/เพิ่ม/แก้/ลบ ของแต่ละเมนูแก่ผู้รับ 3 แบบ: **บทบาทจากระบบกลาง** (รหัสบทบาท), **ระดับในแอป** (ผู้จัดการโรงเรียน / ผู้จัดการกลุ่ม ที่ถูกตั้งจริงใน `auth.app_managers` ไม่นับ Dev ที่เห็นเพราะเป็น Dev) และ **รายบุคคล** (`users.id`) สัญญาอยู่ที่ `packages/shared/src/menu-grants.ts` โมดูล `apps/api/src/modules/menu-grants/` ทุกเส้นใช้ `requireAccess("system_admin", "read")`
- **เป็นสิทธิ์จริง ไม่ใช่แค่ซ่อนเมนู**: `requireAuth` อ่าน `auth.menu_grants` ทุกคำขอ รวมทุกแถวที่ตรงกับผู้ใช้เป็น `LocalAccess.grants` แล้ว `effectiveAccess` บวกเข้า `access` ให้หรือถอนแล้วมีผลทันทีโดยไม่ต้องเข้าสู่ระบบใหม่ เมนูใน `systems.ts` และ `requireAccess` ของ API ใช้ resource เดียวกัน จึงเห็นเมนู = ใช้งานได้จริง
- **บวกเพิ่มอย่างเดียว** ไม่ลดสิทธิ์ที่ระบบกลางส่งมา ถ้าต้องตัดสิทธิ์ของใครให้ทำที่ระบบกลาง
- ให้ได้เฉพาะ resource และการกระทำใน `GRANTABLE_ACTIONS` (`effectiveAccess` ทิ้งค่าอื่นที่อยู่ในฐานข้อมูล) **ห้ามใส่ `LOCAL_RESOURCES`** ระดับ Dev / ผู้จัดการตั้งที่หน้า "กำหนดผู้ดูแล" เท่านั้น
- ตารางเก็บแค่ "รหัสบทบาท" หรือ `user_id` ไว้อ้าง กับรายการการกระทำ ไม่เก็บชื่อ อีเมล โรงเรียน หรือบทบาทของใคร (6.6.5) ชื่อของบุคคล join จาก `users`
- ระบบงานใหม่ที่อยากให้ตั้งสิทธิ์จากหน้านี้ได้: เพิ่มใน `GRANTABLE_ACTIONS` และ `MENU_GRANT_MENUS` แล้วเพิ่มค่าใน check constraint ของ `auth.menu_grants.resource`
- สถานะปัจจุบัน: ไม่มีตารางประวัติการให้/ถอน (ดูจาก `added_by`, `updated_at` และ `request_logs`) ยังไม่มีการปิดเมนูรายคน (ให้ได้อย่างเดียว) เครื่องอื่นต้อง `pnpm db:push` เพื่อสร้าง `auth.menu_grants`

### 6.7 SQL injection

- ใช้ query แบบ parameterized ของ Drizzle ห้ามต่อ SQL string จาก input โดยตรง
- ถ้าจำเป็นต้องใช้ raw SQL ต้องใช้แบบ parameterized
- ห้ามนำชื่อตาราง ชื่อคอลัมน์ หรือชิ้นส่วน SQL จากผู้ใช้มาใช้โดยไม่ตรวจกับ whitelist (เช่น `sort`)

### 6.8 CORS

- กำหนด origin ที่อนุญาตให้ชัดเจน (`CORS_ORIGIN`) ห้ามเปิดทุก origin พร้อม `credentials`
- อนุญาต method และ header เท่าที่จำเป็น
- แยกค่าของ development และ production

### 6.9 Rate limiting

ต้องมี rate limit กับ endpoint ที่เสี่ยงถูกโจมตีซ้ำๆ ได้แก่ `/auth/login`, `/auth/callback`, refresh token ที่ล้มเหลว และ endpoint ที่ใช้ทรัพยากรสูง เมื่อเกินให้ตอบ `429` (`too_many_attempts`) ผ่าน `HttpError` ยกเว้น `/auth/login` และ `/auth/callback` ซึ่งเป็นการเปลี่ยนหน้า ให้ส่งกลับหน้า login พร้อม `error=sso_rate_limited`

- การจำกัดของแอปต้องหลวมกว่าของระบบกลางไม่มาก แต่ต้องมี เพราะถ้าแอปส่งคำขอถี่จนระบบกลางตอบ `429` ผู้ใช้ทุกคนของแอป (client และ IP ของเซิร์ฟเวอร์เดียวกัน) จะเข้าสู่ระบบไม่ได้ชั่วคราว API ข้อมูลรับได้ 300 ครั้งต่อนาทีต่อระบบ และระงับชั่วคราวเมื่อยืนยันตัวผิดเกิน 20 ครั้งใน 15 นาทีจาก IP เดียว (`EXT_*` ใน `packages/shared/src/core-data.ts`)

### 6.10 ขีดจำกัดและ header ของ request

- กำหนดขนาด body สูงสุดแบบชัดเจน (`express.json({ limit })`) ไม่พึ่งค่าเริ่มต้น
- ใช้ security headers มาตรฐาน (เช่น ผ่าน `helmet`)
- ตัวแปรที่เป็น input ทุกตัวต้องมีขอบเขต (ความยาว ช่วงค่า) ใน zod schema

### 6.11 ID จาก URL

id ที่มาจาก URL ต้องผ่าน `parseId` (`apps/api/src/lib/params.ts`) ก่อนใช้ ถ้าไม่ใช่ uuid จะตอบ `400` (`invalid_id`) และ `sub` ใน token ต้องเป็น uuid ด้วย (token ยุคที่ id เป็นเลขถูกปฏิเสธ)

### 6.12 ฝั่ง Web (Next.js)

- ตัวแปรที่ขึ้นต้นด้วย `NEXT_PUBLIC_` ถูกส่งไปที่เบราว์เซอร์ **ห้ามใส่ secret**
- เก็บ access token ในหน่วยความจำ (ไม่ใส่ `localStorage`) และใช้ refresh cookie ต่ออายุ
- ปุ่มเข้าสู่ระบบเป็นลิงก์ธรรมดา (`<a href>`) ไป `/auth/login` ห้ามเรียกด้วย `fetch` เพราะต้องเป็นการเปลี่ยนหน้าของเบราว์เซอร์จึงจะได้คุกกี้ผูกเบราว์เซอร์
- ห้ามใช้ `dangerouslySetInnerHTML` กับข้อมูลจากผู้ใช้ เว้นแต่ผ่านการกรอง (sanitize) แล้ว
- ห้าม import โค้ดฝั่งเซิร์ฟเวอร์ (`@pcshs/db`) เข้ามาฝั่ง Web

### 6.13 ความปลอดภัยของ dependency

- commit ไฟล์ `pnpm-lock.yaml` และติดตั้งด้วยเวอร์ชันตามไฟล์ล็อก
- แพ็กเกจใหม่ต้องตรวจก่อนเพิ่ม (ผู้ดูแล, ความนิยม, ใบอนุญาต, สคริปต์ที่รันตอนติดตั้ง) เหมือนที่ทำกับสคริปต์ build ใน pnpm
- ตรวจช่องโหว่เป็นระยะด้วย `pnpm audit` และอัปเดตแพ็กเกจที่มีช่องโหว่ร้ายแรง

### 6.14 ไม่มีระบบกลางจำลอง

- เทมเพลตนี้ต่อ PCSHS Data Center จริงและใช้ข้อมูลจริงเสมอ (`npm run dev` และเซิร์ฟเวอร์จริง) ระบบกลางจำลอง `tools/mock-sso` และ smoke test ที่พึ่งมันถูกถอดออกแล้ว (เจ้าของโปรเจกต์กำหนด 2026-12-03) ห้ามเพิ่มกลับหรือเพิ่มทางลัดเข้าสู่ระบบ กลุ่มงานที่อยากได้ข้อมูลจำลองไว้พัฒนาให้ทำเองนอกเทมเพลต
- ผลที่ตามมา: การทดสอบอัตโนมัติเข้าสู่ระบบไม่ได้ สิทธิ์ การแยกข้อมูลตามโรงเรียน และหน้าใน dashboard ต้องตรวจด้วยบัญชีจริง
- `CORE_OIDC_ISSUER` ที่เป็น http บนเครื่องตัวเองยังรับได้ตอนพัฒนา (หน้าตั้งค่า Callback จะเตือนว่าไม่ได้ต่อ PCSHS Data Center ตัวจริง) โปรดักชันต้องเป็น https

### 6.15 สถานะปัจจุบัน

- **ตรงกฎแล้ว**: SSO ตรวจครบตาม 6.2 (state ใช้ครั้งเดียว, คุกกี้ผูกเบราว์เซอร์, PKCE, iss, ลายเซ็น ES256, nonce, sub ของ userinfo), refresh หมุนเวียนแบบ atomic พร้อม reuse detection และเพดานอายุ, cookie `httpOnly` + `sameSite: lax` + path แคบ, ตรวจ `Origin` ที่ refresh/logout, `express.json({ limit: "100kb" })`, `helmet`, rate limit ที่ `/auth/login` `/auth/callback` และ refresh ที่ล้มเหลว, CORS origin เดียว, `parseId`, ข้อมูลระบบตัวอย่างแยกตามโรงเรียน, หน้าตั้งค่า Callback เฉพาะผู้จัดการระบบ (ไม่ส่ง secret, rate limit ที่การตรวจทั้งสองแบบ), API ข้อมูลเรียกจากเซิร์ฟเวอร์ที่เดียว (`lib/core-data.ts` ไม่ log secret หรือ query string)
- **ข้อจำกัดจากระบบกลาง**: บทบาทอัปเดตเมื่อเข้าสู่ระบบใหม่เท่านั้น `permissions` ยังว่าง และยังไม่มีการออกจากระบบข้ามระบบ (ดู 6.3, 6.6.1)
- **รอเจ้าของโปรเจกต์ตัดสิน** (ย้ายไป PCSHS Data Center 2026-12-07): `FIRST_MANAGER_ROLE` และ `ROLE_ACCESS` ยังอ้าง `school_admin` ซึ่งไม่มีแล้ว ทางตั้งคนแรกที่ใช้ได้คือ `FIRST_MANAGER_EMAILS`
- **ยังไม่มี**: ชุดทดสอบอัตโนมัติ (มีสคริปต์ตรวจการเชื่อมต่อ `tools/e2e/check.sh` (ไม่เข้าสู่ระบบ) ดูหัวข้อ 10), กฎระดับแถวที่ละเอียดกว่าโรงเรียน

---

## 7. เครื่องมือและเวอร์ชัน

### 7.1 TypeScript

- ใช้ TypeScript เวอร์ชันเดียวทั้ง monorepo ตอนนี้ใช้ **TypeScript 7** และไม่เพิ่มหลายเวอร์ชันโดยไม่มีเหตุผล
- ก่อนเพิ่มเครื่องมือที่เรียกใช้ TypeScript Compiler API ต้องตรวจความเข้ากันได้กับเวอร์ชันที่ใช้อยู่
- ตัวอย่าง: ณ พ.ย. 2026 typescript-eslint ยังไม่รองรับ TS 7 โดยตรง วิธีที่ทางการแนะนำคือให้แพ็กเกจชื่อ `typescript` ชี้ไป `@typescript/typescript6` และเพิ่ม `@typescript/native` (`npm:typescript@^7`) สำหรับ `tsc` ดูรายละเอียดที่ประกาศของ TypeScript 7.0 หัวข้อ "Running Side-by-Side with TypeScript 6.0" ก่อนเพิ่มต้องตรวจข้อจำกัด ณ เวลานั้นอีกครั้ง

### 7.2 คุณภาพโค้ด (ตรวจด้วยตัวเอง)

เมื่อยังไม่มี ESLint ผู้เขียนและผู้รีวิวต้องตรวจเรื่อง

- การตั้งชื่อตามหัวข้อ 1
- import ที่ไม่ได้ใช้
- ความปลอดภัยของ type (ห้ามใช้ `any` โดยไม่มีเหตุผลที่จำเป็น และหลีกเลี่ยง `as` ที่ใช้ข้าม type checking)
- การจัดการ error และ transaction boundary
- ทิศทางการพึ่งพาระหว่างโมดูล และการแบ่งหน้าที่ของชั้น
- ความปลอดภัยตามหัวข้อ 6

### 7.3 Git และการรีวิว

**เทมเพลตนี้ใช้ Git** (เจ้าของโปรเจกต์กำหนด 2026-12-04 เก็บที่ GitHub `devkittipat-lab/pcshs-app-template` แบบ public) ทั้งเทมเพลตและกลุ่มงานที่ clone ไปทำต่อใช้กติกาด้านล่าง `.gitignore` กัน `.env` และ `.env.*` ไว้แล้ว ยกเว้น `.env.example` ที่อยู่ใน repo ได้ (ห้ามใส่ค่าจริง) เพราะ repo เป็น public ทุกอย่างที่ commit ถือว่าเปิดเผยต่อสาธารณะ

- push เข้า `main` ได้โดยตรง (เจ้าของโปรเจกต์กำหนด 2026-12-04) งานใหญ่หรืองานที่ยังไม่เสร็จจะแตก branch ก่อนก็ได้ เช่น `feature/<ชื่อ>`, `fix/<ชื่อ>` ห้าม force push `main`
- ข้อความ commit สั้น ชัด บอกว่าทำอะไรและทำไม (เช่น `feat(leave): add leave request endpoint`)
- ห้าม commit `.env`, client secret ของระบบกลาง, secret อื่น, ข้อมูลจริง และ `node_modules`
- ก่อน push เข้า `main` (หรือก่อน merge ถ้าแตก branch) ตรวจการเปลี่ยนแปลงตามเช็กลิสต์
  - ตั้งชื่อตามกติกา (หัวข้อ 1) และทิศทางการพึ่งพาตรงกับหัวข้อ 4
  - ใช้ `sendOk` / `HttpError` และเพิ่ม `code` ครบ 2 ที่ถ้ามีรหัสใหม่
  - ข้อมูลใหม่มี constraint รองรับ (หัวข้อ 9.3) และ endpoint ใหม่มีการตรวจสิทธิ์และจำกัดข้อมูลตามโรงเรียน (หัวข้อ 6.6)
  - การแก้ `ROLE_ACCESS` (ให้สิทธิ์โดยไม่ผ่านส่วนกลาง) ต้องมีเหตุผลกำกับ
  - endpoint ที่คืนรายการแบ่งหน้า (หัวข้อ 5.5)
  - ไม่ log ข้อมูลที่ห้าม (หัวข้อ 11.5) และมีเทสต์ตามหัวข้อ 10
  - `pnpm typecheck` ผ่าน

### 7.4 เอกสาร API

ตั้งใจสร้างเอกสาร OpenAPI จาก zod schema ที่มีอยู่ เพื่อไม่ต้องเขียนซ้ำ ยังไม่ได้ทำ

---

## 8. คำสั่งที่ใช้บ่อย

ติดตั้ง pnpm ครั้งแรกของเครื่องด้วย `corepack enable` (ใช้เวอร์ชันตาม `packageManager` ใน `package.json`)

| คำสั่ง | ทำอะไร |
|---|---|
| `pnpm db:up` / `pnpm db:down` | เปิด/ปิด Postgres ใน Docker |
| `npm run dev` | รัน Web (3000) และ API (4000) ต่อ PCSHS Data Center จริงตาม `.env` |
| `pnpm dev:web` / `pnpm dev:api` | รันทีละส่วน |
| `pnpm db:push` | ซิงก์ schema เข้า DB (ช่วงพัฒนา) |
| `pnpm db:generate` / `pnpm db:migrate` | สร้างและรัน migration |
| `pnpm db:studio` | เปิด Drizzle Studio |
| `pnpm typecheck` | ตรวจ type ทุกแพ็กเกจ |
| `pnpm build` | build เว็บและ API |
| `bash tools/e2e/check.sh` (`npm run check`) | ตรวจการเชื่อมต่อของระบบที่รันอยู่ 23 ข้อโดยไม่เข้าสู่ระบบ (API, ระบบกลาง, การป้องกัน, หน้า login) |
| `node tools/e2e/shots.mjs` | ถ่ายภาพหน้า login ทั้งจอ desktop และมือถือ ตรวจล้นจอและ error ใน console |

### 8.1 `db:push` กับ migration

- `db:push` ใช้เฉพาะตอนพัฒนาบนฐานข้อมูลที่ทิ้งได้
- เมื่อมีข้อมูลจริงต้องใช้ `db:generate` + `db:migrate` และตรวจ SQL ก่อนรันทุกครั้ง
- ห้ามใช้ `db:push` กับโปรดักชันโดยไม่มีขั้นตอนตรวจสอบและอนุมัติที่ชัดเจน

---

## 9. Transaction และการจัดการข้อมูล

### 9.1 Transaction

ใช้ transaction เมื่อมีการเขียนหลายคำสั่งที่ต้อง **สำเร็จทั้งหมดหรือไม่สำเร็จเลย** (ตอนนี้โค้ดยังไม่มีจุดที่ต้องใช้ ตัวอย่างด้านล่างเป็นรูปแบบที่ต้องทำตาม)

**ขอบเขตและ executor**

- **เปิด transaction ที่ชั้น Service** (ชั้นที่รู้ขอบเขตของงานธุรกิจ) ด้วย `db.transaction(async (tx) => ...)` Routes และ Repository **ห้ามเปิด transaction เอง**
- Repository และ Service ที่ต้องรองรับ transaction ให้รับพารามิเตอร์ `executor` (ค่าเริ่มต้นคือ `db`) แทนการอ้าง `db` ตรงๆ
- `Executor` ต้องเป็น type ที่รองรับทั้ง `db` และ `tx` ของ Drizzle ซึ่งนิยามไว้ที่ `lib/db.ts` ห้ามสมมติว่า `typeof db` ใช้แทน `tx` ได้
- Service ที่ได้รับ `executor` มาแล้วให้ใช้ต่อและ **ห้ามเปิด transaction ซ้อน** ถ้าจำเป็นต้องใช้ nested transaction (savepoint) ต้องเข้าใจพฤติกรรมของ Drizzle ก่อน
- การเขียนข้ามโมดูลให้ส่ง `tx` ต่อไปให้ Service ของโมดูลเจ้าของตาราง (ดูหัวข้อ 4.3)
- ห้ามนำ `tx` ไปใช้นอก callback ของ transaction

**ตัวอย่างรูปแบบ** (บันทึกคำขอลาพร้อมรายการวันลา ต้องสำเร็จทั้งคู่)

```ts
async create(school_id: string, user_id: string, input: CreateLeaveInput) {
  const days = expandDays(input);                          // งานคำนวณทำก่อนเปิด transaction
  return db.transaction(async (tx) => {
    const created = await repo.insert({ school_id, user_id, ...input }, tx);
    await repo.insertDays(created.id, days, tx);
    return toLeave(created);
  });
}
```

**ข้อควรระวัง**

- **ทำให้สั้น**: ห้ามเรียกบริการภายนอก (อีเมล, HTTP, ระบบกลาง) หรือรอ I/O ที่ช้าใน transaction และงานคำนวณหนักให้ทำก่อนเปิด
- โยน error ออกจาก callback เพื่อ rollback **ห้ามจับ error ใน transaction แล้วไม่โยนต่อ** เพราะจะ commit แค่ครึ่งเดียว
- **กันการแย่งกันเขียน** (เช่น ที่นั่งเต็ม, ตัวนับ, การเปลี่ยนสถานะ): ใช้ constraint, `SELECT ... FOR UPDATE` หรืออัปเดตแบบมีเงื่อนไขในคำสั่งเดียว (`update ... where seats > 0`) **ห้ามอ่านค่า คำนวณในแอป แล้วเขียนกลับ** เพราะคำขอที่มาพร้อมกันจะเขียนทับกัน (lost update) ตัวอย่างที่ถูกต้องในโค้ดคือ `revokeIfActive`

### 9.2 การจัดการข้อมูล

- **Migration**: ห้ามแก้ไฟล์ migration ที่รันไปแล้ว ให้สร้างไฟล์ใหม่ ตรวจ SQL ก่อนรันทุกครั้ง (ดูหัวข้อ 8.1)
- **Seed**: ข้อมูลตั้งต้นทำเป็นสคริปต์แยก ใช้ข้อมูลสมมติเท่านั้น ห้าม commit ข้อมูลจริงหรือรหัสผ่านจริง
- **การลบ**: ต้องตัดสินใจ `onDelete` ของ foreign key ทุกตัว (ดูหัวข้อ 9.3) ข้อมูลที่ต้องเก็บประวัติ (เช่น การลงทะเบียน คะแนน) ห้ามลบจริงโดยไม่ตั้งใจ ให้ตัดสินใจเป็นรายตารางว่าจะใช้ soft delete (`deleted_at`) หรือไม่ และบันทึกเหตุผลไว้
- **เวลา**: เก็บเป็น UTC ตามหัวข้อ 2.6
- **ข้อมูลส่วนบุคคล**: ข้อมูลนักเรียนและผู้ปกครองเป็นข้อมูลส่วนบุคคล เก็บเท่าที่จำเป็น ระยะเวลาเก็บให้ผู้รับผิดชอบด้านข้อมูลส่วนบุคคลของโรงเรียนกำหนด และ **ห้ามนำข้อมูลจริงไปใช้ใน dev หรือชุดทดสอบ**
- **สำรองข้อมูล**: ฐานข้อมูลโปรดักชันต้องมีการสำรองอัตโนมัติและต้องทดสอบกู้คืนได้จริง

### 9.3 Database Constraints และ business validation

ความถูกต้องของข้อมูลมี **3 ชั้น ที่มีหน้าที่ต่างกันและใช้แทนกันไม่ได้**

| ชั้น | อยู่ที่ | ดูแลเรื่อง | เมื่อไม่ผ่าน |
|---|---|---|---|
| 1. Input validation | routes (zod ใน `packages/shared`) | รูปแบบและชนิดของข้อมูลที่รับเข้ามา เช่น อีเมลถูกรูปแบบ, รหัสผ่านยาวพอ | `400` `validation_error` |
| 2. Business rule | service | กฎที่ขึ้นกับบริบท สิทธิ์ หรือสถานะ เช่น สมัครเองได้เฉพาะบทบาทใด, ใครกำหนดโรงเรียนได้ | ข้อผิดพลาดเฉพาะกฎนั้น (เช่น `forbidden`) |
| 3. Database constraint | schema ใน `packages/db` | ความถูกต้องของข้อมูลที่ **ต้องเป็นจริงเสมอ ไม่ว่าใครจะเขียน** (service ใด, script, migration หรือ psql) | Postgres ปฏิเสธการเขียน (ต้องแปลงเป็นข้อผิดพลาดที่เหมาะสม ดู 9.3.3) |

#### 9.3.1 ตัวอย่างจากโปรเจกต์: แต่ละกฎอยู่ชั้นไหน

| กฎ | ชั้นที่รับผิดชอบ |
|---|---|
| ผู้ใช้หนึ่งคนของระบบกลางมีแถวเดียว | **constraint** `UNIQUE users.sub` + upsert (`onConflictDoUpdate`) ในคำสั่งเดียว |
| คำขอ SSO หนึ่งครั้งใช้ได้ครั้งเดียว | **constraint** `UNIQUE sso_requests.state_hash` + `DELETE … RETURNING` |
| รายการงานต้องมีโรงเรียนและผู้สร้าง | **constraint** `NOT NULL examples.school_id` และ `FOREIGN KEY examples.created_by` (`restrict`) |
| สถานะต้องเป็นค่าที่กำหนด | **constraint** enum ของ `examples.status` + zod |
| ความยาวหัวเรื่อง/รายละเอียด | zod เท่านั้น (`create_example_schema`) |
| ต้องมีสิทธิ์ `example:create` จึงเพิ่มรายการได้ | business rule (`requireAccess` ใน route) |
| เห็นเฉพาะข้อมูลของโรงเรียนตัวเอง | business rule (repository กรอง `school_id` จาก `currentSchoolId(req)` ทุก query) |

#### 9.3.2 กฎ

1. **กฎของข้อมูลที่ "ต้องเป็นจริงเสมอ" ต้องมี constraint ใน DB** ห้ามพึ่ง Service อย่างเดียว ได้แก่
   - `NOT NULL` กับคอลัมน์ที่ต้องมีค่า
   - `UNIQUE` กับค่าที่ห้ามซ้ำ
   - `FOREIGN KEY` กับทุกคอลัมน์ที่อ้างตารางอื่น และต้องกำหนด `onDelete` ให้ชัดเจนเสมอ (`cascade`, `set null` หรือ `restrict`) ห้ามปล่อยค่าเริ่มต้นโดยไม่ได้ตัดสินใจ
   - **index ให้คอลัมน์ FK และคอลัมน์ที่กรองบ่อย** PostgreSQL ไม่สร้าง index ให้ FK เอง (เช่น `examples_created_by_idx` และ `examples_school_created_idx` ที่ใช้กรองตามโรงเรียนและเรียงตามเวลา) ถ้ามี unique/composite key ที่คอลัมน์นั้นนำหน้าอยู่แล้วไม่ต้องเพิ่ม
   - `CHECK` กับขอบเขตค่าที่ตายตัว เช่น จำนวนต้อง ≥ 0
   - enum สำหรับค่าที่เป็นชุดคงที่
2. **กฎที่ขึ้นกับบริบท** (สิทธิ์ สถานะ ผู้กระทำ การข้ามหลายตาราง) เป็น business rule ใน Service ห้ามพยายามยัดลง constraint
3. **ห้ามพึ่ง "ตรวจก่อนแล้วค่อยเขียน" (check-then-insert) อย่างเดียว** เพราะคำขอสองรายการพร้อมกันผ่านการตรวจทั้งคู่ได้ (race condition) ให้ constraint ใน DB เป็นตัวตัดสินสุดท้าย การตรวจใน Service มีไว้ให้ผู้ใช้ได้ข้อความที่ชัดเท่านั้น
4. **ห้ามลด constraint เพราะ "service ตรวจแล้ว"** เช่น ห้ามไม่ใส่ `UNIQUE` แล้วตรวจซ้ำใน Service อย่างเดียว

#### 9.3.3 การแปลง error ของ DB เป็นข้อผิดพลาดของ API

เมื่อ constraint ปฏิเสธการเขียน Postgres จะส่งรหัส error กลับมา ต้องแปลงด้วยฟังก์ชันกลางเดียว (ใช้ `err.code` หรือ `err.cause?.code` เพราะ Drizzle อาจห่อ error ของ driver) ห้ามปล่อยให้กลายเป็น `500` โดยไม่ตั้งใจ

- Repository ปล่อย error ของ DB ผ่านขึ้นไปตามเดิม (Repository ไม่รู้จัก `HttpError`)
- **Service เป็นผู้แปลง** โดยเรียกฟังก์ชันกลาง (เช่น `mapDbError` ใน `lib/`) ที่คืนรหัส `code` ของเรา แล้วโยน `HttpError`

| รหัส Postgres | ความหมาย | แปลงเป็น |
|---|---|---|
| `23505` | `unique_violation` | รหัสข้อผิดพลาดของฟิลด์นั้น เช่น `code_taken` (แยกฟิลด์จากชื่อ constraint) |
| `23503` | `foreign_key_violation` | รหัสที่สอดคล้อง เช่น `example_not_found` หรือ `example_in_use` (ลบแถวที่ยังถูกอ้างอยู่) |
| `23502` `23514` | `not_null_violation`, `check_violation` | ถือเป็นบั๊ก: ตอบ `500` (`internal_error`) และ log ระดับ `error` เพราะ zod ควรดักก่อนถึง DB |

- ตั้งชื่อ constraint ให้สื่อความและคงที่ เช่น `users_sub_unique` เพื่อใช้แยกว่าซ้ำที่ฟิลด์ใด
- ข้อความที่ผู้ใช้เห็นต้องไม่เปิดเผยชื่อ constraint หรือคอลัมน์ภายใน แปลงเป็น `code` ของเราเท่านั้น

#### 9.3.4 การเปลี่ยน schema

- การเพิ่ม constraint กับตารางที่มีข้อมูลแล้ว ต้องตรวจข้อมูลเดิมก่อน (เช่น หาค่าซ้ำก่อนเพิ่ม `UNIQUE`) และทำผ่าน migration ไม่ใช้ `db:push`
- ทุก constraint สำคัญต้องมีเทสต์ที่ลองละเมิดโดยตรง (ดูหัวข้อ 10)

#### 9.3.5 สถานะปัจจุบันของ constraint

- **มีแล้ว**: `UNIQUE` ที่ `users.sub` และ `sso_requests.state_hash`, `NOT NULL` ตามคอลัมน์สำคัญ, `FOREIGN KEY` พร้อม `onDelete` ครบทุกตัว (ตารางใน `auth` อ้าง `users` แบบ `cascade` ยกเว้น `login_events` เป็น `set null`, `examples.created_by` เป็น `restrict`), enum ของ `examples.status`
- **ยังไม่มี `CHECK`** ใดๆ (ยังไม่มีคอลัมน์ที่ต้องใช้)
- **ยังไม่มีฟังก์ชันแปลง error ของ DB (9.3.3)** เพราะการเขียนตอนนี้ยังไม่มีจุดที่ชน constraint จากคำขอปกติ (users ใช้ upsert) ระบบงานแรกที่มีค่าห้ามซ้ำให้เพิ่มฟังก์ชันกลางตามกฎนี้

### 9.4 สถานะปัจจุบันของ transaction และข้อมูล

- ยังไม่มีจุดที่ต้องใช้ transaction (การเขียนทุกจุดเป็นคำสั่งเดียว)
- ยังใช้ `db:push` อยู่ ยังไม่มีไฟล์ migration ต้องเปลี่ยนไปใช้ migration (`db:generate` + `db:migrate`) ก่อนมีข้อมูลจริง
- ไม่มีสคริปต์ seed ผู้ใช้: ผู้ใช้ถูกสร้างเองตอนเข้าสู่ระบบผ่านระบบกลางครั้งแรก (dev ใช้บัญชีจริงของระบบกลางจริง (เทมเพลตไม่มีระบบกลางจำลองแล้ว))
- ยังไม่มีการสำรองข้อมูลอัตโนมัติ

## 10. การทดสอบ

การทดสอบมีไว้ยืนยันว่า business logic, API contract และความถูกต้องของข้อมูลทำงานตามที่กำหนด

**สถานะปัจจุบัน: ยังไม่มีชุดทดสอบอัตโนมัติ** มีสคริปต์ตรวจการเชื่อมต่อ `tools/e2e/check.sh` (ไม่เข้าสู่ระบบ) `tools/e2e/check.sh` (curl กับระบบกลางจริง (เทมเพลตไม่มีระบบกลางจำลองแล้ว): เข้าสู่ระบบ, สิทธิ์, แยกข้อมูลตามโรงเรียน, ใช้ callback ซ้ำ, คุกกี้ผูกไม่ตรง, access_denied, open redirect, หน้าตั้งค่า Callback, logout) หัวข้อนี้เป็นมาตรฐานที่จะใช้เมื่อเริ่มเขียนเทสต์

### 10.1 ระดับและเครื่องมือ

| ระดับ | ทดสอบอะไร | ตัวอย่าง |
|---|---|---|
| Unit | ฟังก์ชันและ business logic ที่ไม่แตะ DB | `effectiveAccess`/`hasAccess`, การรวมข้อมูล ID token กับ userinfo, การแปลงข้อผิดพลาดของ API ข้อมูล (`lib/core-data.ts`), `return_to_schema`, `parseId`, การสร้าง `Page<T>` |
| Integration (เน้นระดับนี้) | เรียก API ผ่าน HTTP จริงกับ Postgres จริง และระบบกลางจริง (เทมเพลตไม่มีระบบกลางจำลองแล้ว) | flow SSO/refresh/logout, สิทธิ์จากส่วนกลาง, แยกข้อมูลตามโรงเรียน, transaction/rollback |
| End-to-end | เบราว์เซอร์จริงทั้ง Web + API | ทำภายหลังเมื่อมีหน้า Web ที่ใช้งานจริง |

เครื่องมือที่ตั้งใจใช้: **Vitest** (ตัวรันเทสต์) และ **Supertest** (ยิง HTTP เข้า Express) ยังไม่ได้ติดตั้ง และต้องตรวจความเข้ากันได้กับ TypeScript 7 ก่อนเลือกใช้

### 10.2 ฐานข้อมูลสำหรับทดสอบ

- ใช้ Postgres แยกต่างหาก (เช่น ฐานข้อมูล `pcshs_test` ใน Docker ตัวเดียวกัน) **ห้ามชี้ไปที่ DB สำหรับพัฒนาหรือโปรดักชัน** และโค้ดทดสอบต้องปฏิเสธการรันถ้า `DATABASE_URL` ไม่ใช่ฐานข้อมูลทดสอบ
- สร้าง schema ด้วย migration ชุดเดียวกับของจริง
- ล้างข้อมูล (`truncate`) ระหว่างเทสต์ และแต่ละเทสต์ต้องสร้างข้อมูลที่ต้องใช้เอง ห้ามพึ่งลำดับหรือสถานะที่เทสต์อื่นทิ้งไว้

### 10.3 สิ่งที่ต้องมีเทสต์

- **ทุก endpoint**: กรณีสำเร็จ และกรณีผิดพลาดหลัก (400, 401, 403, 404, 409 เท่าที่เกี่ยวข้อง)
- **ทุก `ErrorCode` ที่ใช้งาน** ต้องถูกทดสอบอย่างน้อยหนึ่งครั้ง
- **API contract**: ตรวจ HTTP status, body ตรงกับ type ใน `packages/shared`, error ตรงกับ `ProblemDetails`, `code` ถูกต้อง, `validation_error` มี `errors` รายช่อง, `Content-Type: application/problem+json`, `Content-Language` และ `WWW-Authenticate` ตามกรณี
- **Security**
  - เข้าสู่ระบบผ่านระบบกลางสำเร็จและล้มเหลว (state ไม่รู้จัก/หมดอายุ/ใช้ซ้ำ, คุกกี้ผูกไม่ตรง, `access_denied`, ระบบกลางล่ม, `return_to` ที่พาออกนอกเว็บ)
  - refresh token: ถูกต้อง, หมดอายุ, ใช้ซ้ำ (ต้องเพิกถอนทั้งหมด), logout แล้ว refresh ไม่ได้
  - ผู้ใช้ที่ไม่มีสิทธิ์เข้าถึง resource และการเข้าถึงข้อมูลของผู้ใช้อื่น (IDOR)
  - input ที่ไม่ผ่าน validation และ rate limit
- **สิทธิ์**: แต่ละ endpoint ที่จำกัดสิทธิ์ต้องทดสอบผู้ที่มีและไม่มีสิทธิ์ (ใช้บัญชีจริงของระบบกลางจริง (เทมเพลตไม่มีระบบกลางจำลองแล้ว)) และผู้ใช้ต่างโรงเรียน
- **Constraint ของ DB**: ลองละเมิดโดยตรง รวมถึงส่งคำขอซ้ำพร้อมกัน (เช่น สมัครอีเมลเดียวกัน 2 คำขอ) ต้องได้ `409` ไม่ใช่ `500`
- **Pagination**: ขอบเขต (`page_size` เกิน, หน้าที่เกินช่วง, รายการว่าง) และการเรียงลำดับคงที่

ไม่จำเป็นต้องมีเทสต์ทุกฟังก์ชัน แต่ business logic และกฎด้านความปลอดภัยที่สำคัญต้องมีเทสต์รองรับ

### 10.4 กติกาการเขียนเทสต์

- ไฟล์ตั้งชื่อ `ชื่อ.test.ts` และตัวแปรในเทสต์ตามกติกาตั้งชื่อ (หัวข้อ 1)
- ข้อมูลทดสอบเป็นข้อมูลสมมติเท่านั้น (อีเมลลงท้าย `@example.com`) ห้ามใช้ข้อมูลจริง
- เทสต์ต้องไม่เรียกบริการภายนอกจริง และผลต้องเหมือนเดิมทุกครั้ง (ไม่พึ่งเวลาปัจจุบันหรือลำดับการรัน)

### 10.5 ก่อน merge

อย่างน้อยต้องผ่าน

```bash
pnpm typecheck
pnpm test        # ยังไม่มี script นี้
pnpm build
```

ถ้ามีการเปลี่ยน schema หรือ migration ต้องตรวจการทำงานของ migration เพิ่มด้วย (ยังไม่มี CI)

---

## 11. Logging และ Monitoring

### 11.1 Logging: หลักการ

log คือหลักฐานสำหรับแก้ปัญหาและตรวจสอบความปลอดภัย ต้อง **มีโครงสร้าง ค้นหาได้ และไม่มีข้อมูลลับ**

- ใช้ logger กลางตัวเดียว (`apps/api/src/lib/logger.ts`) **ห้ามใช้ `console.log` / `console.error` ในโค้ดแอป**
- เขียนออก stdout/stderr เท่านั้น ไม่เขียนไฟล์เอง ให้ตัวรันระบบ (Docker หรือระบบ deploy) เป็นผู้เก็บ
- โปรดักชัน: JSON หนึ่งบรรทัดต่อหนึ่งเหตุการณ์ ตอนพัฒนา: จัดรูปแบบให้อ่านง่ายได้
- ระดับ log ตั้งด้วย `LOG_LEVEL` ใน `.env` (ตรวจใน `config/env.ts`) ค่าเริ่มต้น `info`
- เครื่องมือที่ตั้งใจใช้: **pino** (นิยมใน Node สำหรับ JSON log และมี redaction ในตัว) ยังไม่ได้ติดตั้ง

### 11.2 ระดับ (levels)

| ระดับ | ใช้เมื่อ | ตัวอย่าง |
|---|---|---|
| `fatal` | แอปไปต่อไม่ได้และต้องหยุด | เชื่อมต่อ DB ไม่ได้ตอนเริ่ม |
| `error` | เหตุไม่คาดคิดฝั่งเรา (HTTP 5xx) พร้อม stack | query ล้ม, บั๊ก, `not_null_violation` |
| `warn` | ผิดปกติแต่จัดการได้ และ **เหตุการณ์ด้านความปลอดภัย** | `refresh_token_reused`, `too_many_attempts`, login ล้มเหลว |
| `info` | เหตุการณ์ปกติที่ควรเห็นในโปรดักชัน | เริ่มแอป, request จบ, สมัคร/login/logout สำเร็จ |
| `debug` | รายละเอียดช่วยไล่โค้ด ปิดในโปรดักชัน | ค่ากลางระหว่างประมวลผล |

- ข้อผิดพลาดฝั่งผู้ใช้ (4xx เช่น `validation_error`, `school_not_found`) เป็นเหตุการณ์ปกติ **ห้ามใช้ `error` และไม่ต้องใส่ stack** ให้ใช้ `info` หรือ `warn` (เฉพาะที่เกี่ยวกับความปลอดภัย)
- 5xx ใช้ `error` พร้อม stack เสมอ

### 11.3 โครงสร้างของ log

ชื่อฟิลด์เป็น `snake_case` ตามกติกาข้อมูล

| ฟิลด์ | ความหมาย |
|---|---|
| `time` | เวลา ISO 8601 (UTC) |
| `level` | ระดับ |
| `msg` | ข้อความสั้นๆ ภาษาอังกฤษ เป็นประโยคคงที่ |
| `request_id` | รหัสของ request (ดู 11.4) |
| `method`, `path`, `status`, `duration_ms` | ข้อมูล request (`path` ไม่รวม query string) |
| `user_id` | ผู้ใช้ที่ล็อกอิน (ถ้ามี) |
| `code` | รหัสข้อผิดพลาดของเรา (ถ้าเป็นข้อผิดพลาด) |
| `err` | รายละเอียด error (ชนิด, ข้อความ, stack) เฉพาะ 5xx |

- **`msg` เป็นภาษาอังกฤษ** เพราะ log มีไว้ให้นักพัฒนาค้นหาและเขียนตัวกรอง (ต่างจากข้อความภาษาไทยที่แสดงผู้ใช้ใน response) และ **ห้ามฝังค่าไว้ในข้อความ** ให้ใส่เป็นฟิลด์ เช่น `logger.info({ user_id }, "user logged in")` ไม่ใช่ `"user 5 logged in"` เพื่อให้ค้นหาและรวมกลุ่มได้

ตัวอย่าง

```json
{"time":"2026-11-20T04:02:41.133Z","level":"warn","msg":"refresh token reuse detected","request_id":"b1c2...","user_id":12,"code":"refresh_token_reused"}
```

### 11.4 Request ID

- ทุก request ต้องมี `request_id`: ใช้ค่าจาก header `X-Request-Id` ถ้ามี ไม่เช่นนั้นสร้างใหม่
- ใส่ใน log ทุกบรรทัดของ request นั้น และส่งกลับใน header `X-Request-Id` ของ response เพื่อให้ผู้ใช้แจ้งรหัสมาตามหา log ได้

### 11.4.1 บันทึกการใช้งานลงฐานข้อมูล (request log)

- **ทุกคำขอที่เข้า API ถูกบันทึกอัตโนมัติ** โดย middleware `requestLogger` (`apps/api/src/middleware/request-logger.ts`) ลงตาราง `public.request_logs`: เวลา, method, เส้นทาง (ไม่รวม query string), status, เวลาที่ใช้, ผู้ใช้, IP, user agent
- โมดูลใหม่ **ไม่ต้องเขียนโค้ดบันทึกเอง** แต่ router ต้องลงทะเบียนใน `index.ts` หลัง `app.use(requestLogger)` และห้ามทำทางเลี่ยง (เช่น เปิดเซิร์ฟเวอร์หรือ handler แยกที่ไม่ผ่าน middleware นี้)
- ไม่บันทึก: `/health`, `OPTIONS`, และการโหลดซ้ำของหน้าเฝ้าระวังเอง (`/status`, `/logs`)
- ไม่เก็บเนื้อหาของคำขอหรือคำตอบ query string หรือ token (ยกเว้นแถวที่ถูกจัดว่าน่าสงสัย จะเก็บที่อยู่ที่เรียกมาไม่เกิน 200 ตัวอักษรไว้ในช่อง `detail`) เหตุการณ์ทางธุรกิจที่ต้องรู้ว่า "ใครแก้อะไรเป็นอะไร" ไม่ใช่หน้าที่ของตารางนี้ ต้องออกแบบตารางประวัติของระบบงานนั้นเอง
- เขียนเป็นชุดทุก 2 วินาที (ไม่หน่วงคำขอ) ถ้า API ดับกะทันหันอาจเสียบันทึกช่วง 2 วินาทีสุดท้าย ลบอัตโนมัติเมื่อเก่ากว่า 90 วัน (`LOG_RETENTION_DAYS`)
- การจัดประเภทคำขอที่น่าสงสัย (`THREAT_TYPES` ใน `@pcshs/shared`) ทำใน middleware เดียวกัน จากรูปแบบของที่อยู่และผลลัพธ์ เพิ่มรูปแบบใหม่ที่ไฟล์นั้น
- อ่านได้เฉพาะผู้มีสิทธิ์ `system_admin: read` (ผู้จัดการระบบ) ผ่าน `GET /logs` และ `GET /logs/threats` ไม่มีเส้นทางแก้หรือลบ

### 11.5 สิ่งที่ห้าม log

| ห้าม log | หมายเหตุ |
|---|---|
| โทเคนทุกชนิด และ header `Authorization`, `Cookie`, `Set-Cookie` | access token, refresh token, JWT, ID token และ access token ของระบบกลาง |
| ข้อมูลของ SSO callback | `code`, `state`, query string ทั้งก้อนของ `/auth/callback`, คุกกี้ `sso_bind` |
| secret และสตริงเชื่อมต่อ | `JWT_*`, `CORE_OIDC_CLIENT_SECRET` (และ header `Authorization: Basic` ที่ส่งไป API ข้อมูล), `DATABASE_URL` (มีรหัสผ่าน) |
| ข้อมูลจาก API ข้อมูล | คำตอบของ `core_data` ค่าตัวกรอง และข้อมูลที่ส่งไปเขียน (log แค่ method เส้นทางแบบ `/students/:id` กับสถานะ HTTP) โดยเฉพาะข้อมูลอ่อนไหว (เลขบัตร วันเกิด ศาสนา สุขภาพ ครอบครัว ประเภทและเหตุผลการลา ผลการเรียน เวลาเรียน) ห้ามอยู่ใน log หรือข้อความ error เด็ดขาด |
| request/response body ทั้งก้อน | อาจมีรหัสผ่านและข้อมูลส่วนบุคคล ให้ log เฉพาะฟิลด์ที่เลือกแล้ว |
| ข้อมูลส่วนบุคคลโดยตรง | อีเมล, ชื่อ-นามสกุล, เลขบัตร: ใช้ `user_id` แทน |
| stack trace หรือข้อความ exception ภายใน | ห้ามส่งกลับ client (log ไว้ฝั่งเซิร์ฟเวอร์เท่านั้น) |

- ตั้ง redaction ใน logger (เช่น `req.headers.authorization`, `req.headers.cookie`, `*.token`, `*.code`) เป็น **ด่านสุดท้าย** ห้ามพึ่งแทนการไม่ส่งข้อมูลเหล่านี้เข้า log ตั้งแต่ต้น

### 11.6 กติกาการเขียนโค้ด

- ส่ง context เป็น object ตัวแรก ข้อความเป็นตัวที่สอง: `logger.warn({ user_id, code }, "refresh token reuse detected")`
- ใช้ child logger ที่ผูก `request_id` / `user_id` ผ่าน middleware แทนการส่งซ้ำทุกครั้ง
- **log ที่ขอบเขตเดียว**: `errorHandler` log ข้อผิดพลาด 5xx ที่เดียว ห้าม "log แล้ว throw ต่อ" หลายชั้นเพราะจะได้ log ซ้ำ
- request log ทำใน middleware กลางตัวเดียวตอน request จบ (ข้าม `/health`)
- ห้าม log ระดับ `info` ในลูปหรือเส้นทางที่ถูกเรียกถี่มาก
- เหตุการณ์ความปลอดภัยและการเปลี่ยนแปลงสำคัญที่ต้อง log

  | เหตุการณ์ | ระดับ | ฟิลด์ที่ใส่ |
  |---|---|---|
  | เข้าสู่ระบบล้มเหลว (รหัส `sso_*`), `refresh_token_reused`, `too_many_attempts`, `forbidden` | `warn` | `user_id` (ถ้ารู้), `code` (ไม่ใส่อีเมล) |
  | เข้าสู่ระบบ, logout สำเร็จ | `info` | `user_id` |

  (ตอนนี้บันทึกลงตาราง `auth.login_events` ด้วย: `login`, `login_failed` พร้อมรหัส, `logout`)

### 11.7 การเก็บรักษา log

log ที่เชื่อมโยงถึงบุคคลได้อาจถือเป็นข้อมูลส่วนบุคคล ระยะเวลาเก็บและผู้มีสิทธิ์เข้าถึง log ให้ผู้รับผิดชอบด้านข้อมูลส่วนบุคคลของโรงเรียนเป็นผู้กำหนด (ลดความเสี่ยงโดยไม่ log ข้อมูลส่วนบุคคลตั้งแต่ต้นตาม 11.5)

### 11.8 Monitoring

| เรื่อง | มาตรฐาน |
|---|---|
| Health check | แยก 2 แบบ: `/health` (liveness: แอปยังทำงาน ตอบ 200 เสมอ) และ `/ready` (readiness: ตรวจว่าต่อ DB ได้) ตัวรันระบบใช้ `/ready` ตัดสินว่าควรส่ง traffic เข้ามาหรือไม่ |
| ข้อมูลใน health | ห้ามเปิดเผยรายละเอียดภายใน (เวอร์ชัน, ชื่อฐานข้อมูล, ข้อความ error) ตอบแค่สถานะ |
| Metrics | เก็บอย่างน้อย อัตรา request, สัดส่วน 5xx, เวลาตอบ (latency) แยกตาม endpoint ในรูปแบบที่ระบบ monitoring มาตรฐานอ่านได้ (เช่น Prometheus) รวมถึงสุขภาพของฐานข้อมูล (การเชื่อมต่อ, query ที่ช้า) |
| Alert | แจ้งเตือนเมื่อ: สัดส่วน 5xx เกินเกณฑ์, `/ready` ล้มเหลว, ต่อ DB ไม่ได้, และเหตุการณ์ความปลอดภัยผิดปกติ (`refresh_token_reused`, เข้าสู่ระบบล้มเหลวพุ่งสูง (`sso_*`), ต่อระบบกลางไม่ได้ (`sso_unavailable`), rate limit ถูกชนบ่อย) |
| ข้อมูลใน alert | ใส่ `request_id`, endpoint และ `code` ห้ามใส่ข้อมูลส่วนบุคคลหรือ token |

### 11.9 สถานะปัจจุบัน

- **Logging**: ยังไม่มี logger กลาง ใช้ `console.log` ตอนเริ่มแอป (`index.ts`) และ `console.error(err)` ใน `errorHandler` (พิมพ์ error ทั้งก้อน) ยังไม่มี request log, `request_id`, redaction และ `LOG_LEVEL`
- **Monitoring**: มีแค่ `/health` ซึ่งตอบ `{ "status": "ok" }` โดยไม่ได้ตรวจ DB (ยังไม่มี `/ready`) ยังไม่มี metrics และ alert
- **สถานะระบบกลางของหน้า login**: `GET /status/central` ไม่ต้องเข้าสู่ระบบ ตอบแค่ `central` (`ok` / `down`) กับ `checked_at` ไม่มีสถานะฐานข้อมูล ใช้ผล discovery ที่แคชไว้เหมือน `/status` หน้า login แสดงเป็นแถบสถานะข้างป้ายเวอร์ชันที่มุมล่างของแผงแบรนด์ (มือถือซ่อนแถวนั้น จึงแสดงแถบเดียวกันใต้ชื่อระบบแทน หน้า login บนมือถือแสดงแบบย่อ: ตรา ชื่อโรงเรียน ชื่อระบบ แถบสถานะ และลูกโลกจางลง ไม่แสดงคำโปรยกับป้ายบนการ์ด) หน้า login มีปุ่มเข้าสู่ระบบปุ่มเดียว (ปุ่ม "เข้าสู่ระบบด้วย ThaiD" ถอดออก 2026-12-07 เพราะบริการเข้าสู่ระบบของ PCSHS Data Center ไม่มี ThaiD) ตรวจซ้ำทุก 1 นาที (ต่อ API ไม่ได้แสดงว่า "ตรวจไม่ได้")
- **สถานะการเชื่อมต่อสำหรับผู้ใช้**: `GET /status` (ต้องเข้าสู่ระบบ) ตอบแค่ `central` / `database` เป็น `ok` หรือ `down` กับ `checked_at` ไม่ส่งรายละเอียดภายใน ฐานข้อมูลตรวจด้วย `select 1` (รอไม่เกิน 3 วินาที) ระบบกลางใช้ผล discovery ที่แคชไว้ (สำเร็จ 10 นาที ล้มเหลว 20 วินาที) จึงอาจรู้ว่าระบบกลางล่มช้าได้ถึง 10 นาที endpoint นี้ไม่ใช่ `/ready` ของตัวรันระบบ

---

## 12. หน้าตาและชุด UI (ฝั่ง Web)

เว็บของทุกกลุ่มงานต้องหน้าตาเดียวกัน หน้ารวมตัวอย่างอยู่ที่ `/dashboard/components` (เมนู "ชุด UI (Components)" หรือพิมพ์ `/component`) โค้ดอยู่ที่ `apps/web/src/components/ui-kit/components-page.tsx`

### 12.1 ค่าพื้นฐาน (กำหนดที่ `apps/web/src/app/globals.css` และ `src/lib/fonts.ts`)

| เรื่อง | ค่า |
|---|---|
| โหมดสี | โหมดสว่างอย่างเดียว ไม่มีโหมดมืดและไม่มีตัวสลับธีม ห้ามเพิ่มคลาส `dark` ที่ `<html>` (คลาส `dark:` ในโค้ดของ shadcn ปล่อยไว้ได้ ไม่มีผล) |
| สีหลัก | น้ำเงิน `--theme-brand: #1b5cd6` ใช้ผ่าน `bg-primary` / `text-primary` |
| ฟอนต์ | IBM Plex Sans Thai ทั้งระบบ ขนาดฐาน 100% (16px) |
| ความโค้ง | `--radius: 0.625rem` (10px) ใช้ `rounded-lg` กับปุ่ม ช่องกรอก และกล่องทั่วไป |
| สีสถานะ | `success` (สำเร็จ) `warning` (เตือน) `info` (ข้อมูล) `destructive` (ผิดพลาด/ลบ) ใช้ผ่าน `<Badge variant>` และ `<Alert variant>` คู่กับไอคอนหรือข้อความเสมอ |
| สีกราฟ | `var(--chart-1)` ถึง `var(--chart-5)` ใช้ตามลำดับเสมอ |
| โครงหน้า | Sidebar สีน้ำเงินเข้ม (ตัวแปร `--sidebar*`) มีตราโรงเรียน (`public/logo/pcshs.png`) ที่หัวแถบ เมนูที่เปิดอยู่เป็นแผ่นขาว เนื้อหาอยู่ในแผ่นขาวมุมโค้ง แถบบนเป็นแผ่นแยก มีปุ่มย่อ sidebar, breadcrumb, ค้นหาเมนู, แจ้งเตือน และบัญชีผู้ใช้ (`components/dashboard/dashboard-shell.tsx`) |

### 12.2 กติกา

- ประกอบหน้าจากชิ้นส่วนใน `apps/web/src/components/ui/` ตามตัวอย่างในหน้า Components ไม่เขียนปุ่ม ช่องกรอก ตาราง หรือกราฟขึ้นเองด้วย HTML ดิบ
- ใช้ชื่อสีของระบบ (`bg-primary`, `text-muted-foreground`, `border-border`, `text-destructive`) ห้ามเขียนรหัสสีในหน้า และห้ามเปลี่ยนฟอนต์หรือความโค้งเฉพาะหน้า
- ต้องการชิ้นส่วนที่ยังไม่มี: `pnpm dlx shadcn@latest add <ชื่อ>` ใน `apps/web` (ถ้า CLI ถามว่าจะเขียนทับ `button.tsx`, `badge.tsx` หรือ `alert.tsx` ให้ตอบไม่ เพราะมี variant ที่เพิ่มเอง: `animate` ของปุ่ม และสีสถานะของ Badge/Alert) แล้วเพิ่มตัวอย่างในหน้า Components
- กราฟใช้ `ChartContainer` + recharts มีมากกว่าหนึ่งชุดข้อมูลต้องมี legend ไม่ใช้แกน Y สองแกน และมีตารางข้อมูลให้ดูคู่กัน
- Sidebar เป็นเมนูเดียวรวมทุกระบบงานที่ผู้ใช้มีสิทธิ์ (แต่ละระบบใน `systems.ts` เป็นหนึ่งกลุ่มเมนู หัวกลุ่มคือชื่อระบบ) ไม่มีตัวสลับระบบงาน
- ผลของการกดปุ่มและการถามยืนยันใช้ SweetAlert2 ผ่านเครื่องมือกลาง `alert` (`apps/web/src/lib/alert.ts`) เท่านั้น ไม่ import `sweetalert2` ตรงๆ ในหน้า: แจ้งผลด้วย `alert.success` / `alert.error` / `alert.warning` / `alert.info` การลบหรือสิ่งที่ย้อนไม่ได้ต้อง `await alert.confirmDelete(ชื่อ)` หรือ `alert.confirm({ danger: true })` ก่อนทำ ฟอร์มกรอกข้อมูลยังใช้ `Dialog`
- ไอคอนของระบบใช้ `lucide-react` เท่านั้น ไม่เพิ่มชุดไอคอนอื่น โลโก้ของบริการภายนอก (LINE, Gmail, Google Drive, Social) ใช้ `BrandIcon` (`components/ui/brand-icon.tsx`) เฉพาะเมื่ออ้างถึงหรือลิงก์ไปบริการนั้น ไม่ใช้แทนไอคอนของฟังก์ชันในระบบ
- รายการให้เลือกที่ยาว (ประมาณ 8 รายการขึ้นไป เช่น โรงเรียน จังหวัด บุคลากร) ใช้ `Combobox` หรือ `MultiCombobox` เมื่อเลือกได้หลายค่า (`components/ui/combobox.tsx`: Dropdown แบบพิมพ์ค้นหาได้) รายการสั้นใช้ `Select`

### 12.3 สถานะปัจจุบัน

- หน้า Components ทุกคนที่เข้าสู่ระบบเปิดได้ (ข้อมูลสมมติ ไม่เรียก API) กลุ่มงานที่ไม่ต้องการให้ผู้ใช้เห็นเมนูนี้ ลบระบบ `ui_kit` ออกจาก `components/dashboard/systems.ts`
- หน้าที่ต้องการหัวเด่นใช้ `PageHero` (`components/page-hero.tsx`: แถบสีหลักล้วน ตัวอักษรขาว) ไม่ใช้ gradient ไล่ไปสีอื่น
- แถบสถานะการเชื่อมต่อ (`components/dashboard/connection-status.tsx`): ตอนเข้าหน้าเว็บ แถบเล็กเลื่อนลงมาจากขอบบน บอกสถานะบริการเข้าสู่ระบบของ PCSHS Data Center และข้อมูลระบบงาน (ปกติค้าง 3 วินาที มีปัญหาค้าง 9 วินาที) แล้วสถานะย้ายไปอยู่ท้าย sidebar เหนือเลขเวอร์ชัน ตรวจซ้ำทุก 1 นาที และแถบบนเลื่อนลงมาอีกเมื่อสถานะเปลี่ยน หน้าใหม่ไม่ต้องทำอะไรเพิ่ม (อยู่ใน `DashboardShell`)
- หน้า "บัญชีและสิทธิ์ของฉัน" แสดงชื่อระบบงานจาก `systems.ts` คู่กับชื่อ resource (resource ที่แอปนี้ไม่ได้ใช้แสดงแค่ชื่อ resource) ป้ายการกระทำใช้สีสถานะ: ดู = info, เพิ่ม = success, แก้ไข = warning, ลบ = destructive
- หน้าตั้งค่า Callback มีตาราง scope (scope · ข้อมูลที่ได้ · นำไปใช้ต่อได้) คำอธิบายอยู่ที่ `SCOPE_INFO` ใน `components/settings/sso-settings-page.tsx` เพิ่ม scope ใน `SSO_SCOPES` (API) แล้วต้องเพิ่มคำอธิบายที่นั่นด้วย และมีการ์ด "API ข้อมูลจาก PCSHS Data Center" (ที่อยู่ `CORE_API_URL` ปุ่ม "ตรวจการเชื่อมต่อ API ข้อมูล" อยู่ท้ายการ์ด ผลผ่านแสดงชื่อระบบ โรงเรียนของข้อมูล ชุดข้อมูล และกลุ่มช่องที่ได้รับแยกแถวตามระดับความอ่อนไหว (ข้อมูลอ่อนไหวเป็นป้ายสีแดงพร้อมไอคอน และมี Alert เตือนเรื่อง PDPA) ผลไม่ผ่านเป็น Alert พร้อมสาเหตุ) วันเวลาที่ตรวจอยู่ท้ายการ์ด ไม่ใช้ `CardAction` เพราะหัวการ์ดจะแบ่งสองคอลัมน์บนมือถือ
- หน้า login: กล่องเข้าสู่ระบบเป็นการ์ดขาว (จอกว้างมีขั้นตอน 3 ข้อใต้ปุ่ม บนมือถือเป็นแผ่นติดขอบล่างและซ่อนขั้นตอน) ยังมีปุ่มเดียวไประบบกลาง ห้ามเพิ่มฟอร์มรหัสผ่าน
- ตัวโหลดใช้ `components/spinner.tsx`: `<Spinner />` (วงแหวน SVG ในปุ่มหรือข้างข้อความ) และ `<Loading message detail icon full />` (รอข้อมูลทั้งหน้าหรือทั้งการ์ด ข้อความเริ่มต้น "กำลังเชื่อมต่อฐานข้อมูล") ต้องมีข้อความกำกับเสมอ ไม่เขียนตัวโหลดเองในหน้า เนื้อหาที่มาแทนตัวโหลดให้ค่อยๆ ปรากฏด้วย `<FadeIn>` หรือคลาส `FADE_IN` จากไฟล์เดียวกัน (โครงหน้าและเนื้อหาของแต่ละหน้าใน `DashboardShell` ทำให้แล้ว)
- ใต้ปุ่มออกจากระบบแสดงเลขเวอร์ชัน (`version` ใน `apps/web/package.json`) และรหัส commit แบบสั้น รหัส commit มาจาก `NEXT_PUBLIC_COMMIT_SHA` ที่ระบบ deploy ตั้งให้ ถ้าไม่ตั้ง `next.config.ts` จะถาม git เอง โฟลเดอร์ที่ไม่ใช่ git repo (เช่นเทมเพลตนี้) จะแสดงแค่เลขเวอร์ชัน
- ออกจากระบบอัตโนมัติเมื่อไม่มีการใช้งาน 30 นาที (`NEXT_PUBLIC_IDLE_TIMEOUT_MINUTES`)
- ไอคอนแท็บ (favicon) เป็นตรากลุ่มโรงเรียน: ไฟล์ `favicon.ico`, `icon.png`, `apple-icon.png` ใน `apps/web/src/app/` สร้างจาก `public/logo/pcshs.png` เปลี่ยนตราต้องสร้างสามไฟล์นี้ใหม่ด้วย
- เลือกวันที่ใช้ `<DatePicker>` (`components/ui/date-picker.tsx`): Flatpickr โหลดจาก CDN `cdn.jsdelivr.net` แบบตรึงเวอร์ชันและมี integrity ทุกไฟล์ ค่าเป็น `YYYY-MM-DD` แสดงผลและเลือกปีเป็น พ.ศ. โหลด CDN ไม่ได้จะกลับไปใช้ช่องวันที่ของเบราว์เซอร์ โดเมน CDN ต้องอยู่ใน CSP (`CDN_ORIGIN` ใน `next.config.ts`) เปลี่ยนเวอร์ชันต้องแก้ค่า integrity ด้วย สไตล์ปฏิทินอยู่ท้าย `globals.css`
- เลือกเวลาใช้ `<TimePicker>` (`components/ui/time-picker.tsx` เขียนเอง ไม่มีไลบรารี): ค่าเป็น `HH:mm` แบบ 24 ชั่วโมง จอกว้างเป็นกล่องลอย จอเล็กเป็นแผ่นจากขอบล่าง ตั้งช่วงนาทีด้วย `minute_step`
- ไม่ใช้ `<input type="date">` / `<input type="time">` ตรงๆ และไม่ใช้ Calendar ของ shadcn (ลบออกแล้วพร้อมแพ็กเกจ `react-day-picker`)
- ทุกหน้าใช้ความกว้างเต็มแผ่นเนื้อหา (ออกแบบสำหรับจอ desktop 16:9 เป็นหลัก) กล่องนอกสุดของหน้าเป็น `flex w-full flex-col gap-4` ไม่ใส่ `max-w-*` กับ `mx-auto` เนื้อหาที่ยืดแล้วอ่านยากให้จัดเป็นหลายคอลัมน์ด้วย grid แทนการจำกัดความกว้างทั้งหน้า
- `alert` (SweetAlert2 จาก npm ไม่ผ่าน CDN): แจ้งผลเป็น toast มุมขวาบน (สำเร็จ 3 วินาที ผิดพลาด 5 วินาที วางเมาส์แล้วเวลาหยุด แถบนับเวลาถอยหลังเป็นสีตามสถานะ) กล่องยืนยันอยู่กลางจอ ปุ่มใช้หน้าตาของ `Button` ข้อความแสดงเป็นตัวอักษรธรรมดา ไม่ตีความ HTML ธีมอยู่ท้าย `globals.css` SweetAlert2 แสดงได้ทีละกล่อง: เรียก `alert` ใหม่ขณะกล่องยืนยันเปิดอยู่จะปิดกล่องเดิม `react-hot-toast` ถูกถอดออกแล้ว
- `Combobox` (เลือกค่าเดียว ค่าเป็น `string | null` มี `clearable` สำหรับตัวกรอง) และ `MultiCombobox` (เลือกหลายค่า ค่าเป็น `string[]` เรียงตามลำดับที่เลือก จำกัดจำนวนด้วย `max_selected` ช่องบอกจำนวนที่เลือก รายการที่เลือกแสดงเป็นป้ายครบทุกรายการใต้ช่อง แต่ละป้ายมี × เอาออก) สร้างบน Combobox ของ Base UI ค้นจาก `label`, `description`, `group` และ `keywords` ของรายการ จัดกลุ่มได้โดยใส่ `group` ในแต่ละรายการ (หัวข้อกลุ่มเรียงตามที่พบครั้งแรก) ยังไม่รองรับการค้นจากเซิร์ฟเวอร์ (รายการต้องโหลดมาครบก่อน)
- เอฟเฟกต์ที่กินเครื่อง: หน้า dashboard ไม่มีแอนิเมชันที่วิ่งตลอดเวลา (ลายจุดพื้นหลังเป็นภาพนิ่ง `<Sparkle still />` จุดสถานะใน sidebar ไม่กะพริบ) ฉากหลังของ Dialog/Sheet และแถบสถานะไม่ใช้ `backdrop-blur` พื้นหลังของหน้า login มีลายเดียวคือลูกโลก (ทั้งจอกว้างและมือถือ ลายอื่นและปุ่มสลับลายถอดออกแล้ว) วาด 30 เฟรมต่อวินาที ความละเอียดไม่เกิน 1.5 เท่า ลายจุดของ dashboard อยู่ที่ `components/dashboard/sparkle.tsx` หน้าใหม่ห้ามเพิ่ม `backdrop-blur`, `animate-ping` / แอนิเมชันวนไม่จบ หรือ canvas ที่วาดทุกเฟรม ในส่วนที่อยู่บนจอตลอดเวลา
- `BrandIcon`: รูปมาจาก Simple Icons (สีเดียวต่อแบรนด์ จึงไม่ใช่โลโก้หลายสีแบบทางการของ Gmail / Drive) คัด 25 แบรนด์ฝังไว้ใน `components/ui/brand-icons.data.ts` (ไฟล์สร้างอัตโนมัติ ห้ามแก้มือ) แพ็กเกจ `simple-icons` เป็น devDependency ใช้ตอนสร้างไฟล์เท่านั้น หน้าเว็บไม่ import ตรงๆ เพิ่มแบรนด์: ใส่ slug ใน `apps/web/scripts/gen-brand-icons.mjs` แล้วรัน `pnpm --filter @pcshs/web brand-icons` Simple Icons ไม่มี LinkedIn และ Canva รูปเป็นเครื่องหมายการค้าของเจ้าของแบรนด์
- หน้า "เกี่ยวกับ" (`/dashboard/about` อยู่ชิดล่างของ sidebar เหนือเส้นกั้นของส่วน DEV ผู้ที่ไม่เห็นส่วน DEV เห็นเป็นรายการล่างสุด ทุกคนที่เข้าสู่ระบบเปิดได้): รายละเอียดของระบบงานนี้ (คำอธิบาย เจ้าของระบบ สิ่งที่ทำได้ ผู้ติดต่อ ลิงก์ ประวัติการปรับปรุง) ผู้มีสิทธิ์ `app_settings: update` (Dev ให้จากหน้า "สิทธิ์การเข้าถึงเมนู" บรรทัด `school_admin` ใน `ROLE_ACCESS` ไม่มีผลกับ PCSHS Data Center) แก้จากปุ่ม "แก้ไข" บนหน้า และ "คืนค่าเริ่มต้น" ได้ เนื้อหาเก็บในตาราง `public.app_about` แถวเดียวของทั้งแอป (ไม่แยกตามโรงเรียน: ผู้ดูแลของทุกโรงเรียนที่เข้าแอปนี้ได้แก้เนื้อหาเดียวกัน) เป็น jsonb รูปตาม `about_schema` ใน `@pcshs/shared` ลิงก์รับเฉพาะ http(s) API: `GET /about` (ทุกคนที่เข้าสู่ระบบ), `PUT /about` และ `DELETE /about` (ต้องมีสิทธิ์) ยังไม่เคยบันทึกแสดงค่าเริ่มต้นจาก `apps/web/src/lib/about.ts` ห้ามใส่ข้อมูลลับ
- การติดตั้งครั้งแรกทำตาม skill `setup` (`.claude/skills/setup/`): `tools/setup/core-env.mjs "<ไฟล์คู่มือ .md จากระบบกลาง>"` ย้าย client id / secret เข้า `.env` สุ่มกุญแจ JWT ที่ยังเป็นค่าตัวอย่าง แล้วลบ client secret ออกจากไฟล์คู่มือ โดยไม่พิมพ์ค่าใดออกมา callback ใช้ของไฟล์คู่มือเฉพาะเมื่อเป็น localhost หรือสั่ง `--use-callback`
- เครื่องมือตรวจอยู่ที่ `tools/e2e/`: `check.sh` ตรวจการเชื่อมต่อของระบบที่รันอยู่โดยไม่เข้าสู่ระบบ และ `shots.mjs` ถ่ายภาพทุกหน้าแบบ headless สองขนาดจอโดยไม่ต้องเข้าสู่ระบบ (เบราว์เซอร์ทดสอบดักคำขอ API แล้วตอบด้วยข้อมูลตัวอย่างใน `FIXTURES` ของสคริปต์ ไม่มีโค้ดจำลองในตัวแอป ใช้ดูหน้าตาเท่านั้น ไม่ได้ทดสอบ API) งาน UI ที่ปรับเยอะ (หน้าใหม่ เปลี่ยนการจัดวาง ตาราง ฟอร์ม เมนู ชิ้นส่วนกลาง) ต้องถ่ายและเปิดดูภาพก่อนส่ง งานแก้เล็กๆ เช่น ข้อความ สี ไอคอน ปุ่ม ไม่ต้องถ่าย (เกณฑ์อยู่ใน skill `ui-dev`) หน้าใหม่เพิ่ม path ใน `PAGES` และข้อมูลตัวอย่างของ endpoint ใหม่ใน `FIXTURES`
- หน้า "บัญชีและสิทธิ์ของฉัน" (`components/dashboard/account-page.tsx`): เขียนด้วยภาษาทั่วไปสำหรับผู้ใช้ ไม่แสดงรหัสสิทธิ์ในส่วนหลัก ลำดับ: หัวโปรไฟล์, "สิ่งที่คุณใช้ได้" (เมนูที่เปิดได้แยกตามระบบ พร้อมประโยคบอกสิ่งที่ทำได้ และ `note` ของระบบจาก `systems.ts`), "เมนูที่ยังไม่มีสิทธิ์" พร้อมบอกให้ติดต่อผู้ดูแล, ส่วนพับ "รายละเอียดสำหรับผู้ดูแล" (รหัสสิทธิ์ทั้งหมดที่ระบบกลางส่งมา) คอลัมน์ข้างเป็นบทบาทพร้อมคำอธิบาย (`ROLE_DESCRIPTIONS`) และบัญชีกับการเข้าสู่ระบบ ระบบงานใหม่ขึ้นเองโดยไม่ต้องแก้หน้า ไม่เรียก API เพิ่ม แผงเมนูบนมือถือกว้าง 64% ของจอ (ไม่เกิน 20rem)
- หัวหน้าของหน้าในระบบงานใช้ `PageHeader` (`components/page-header.tsx`: ไทล์ไอคอน ชื่อหน้า คำอธิบาย ปุ่มหลักด้านขวา ซึ่งกว้างเต็มแถวบนมือถือเอง) ใช้แล้วในหน้ารายการตัวอย่างและตั้งค่า Callback หน้าใหม่ใช้ตัวนี้แทนการเขียนหัวเอง
- หน้าแรก (`components/dashboard/dashboard-home.tsx`): แถบทักทายตามช่วงเวลาพร้อมป้ายโรงเรียนและบทบาท, การ์ดเมนูทั้งหมดที่เปิดได้เป็นตารางเดียวแบบ auto-fit (ยืดเต็มแถวแม้มีเมนูเดียว บรรทัดรองเป็นชื่อระบบงาน), การ์ดสถานะการเชื่อมต่อ (`ConnectionStatusList`) ไม่แสดงข้อมูลบัญชีซ้ำกับแถบบน ระบบงานใหม่ใน `systems.ts` ขึ้นเองโดยไม่ต้องแก้
- แถบบน (`components/dashboard/top-navbar.tsx`) ค้างอยู่กับที่ทุกขนาดจอ อยู่ชิดขอบบนของจอ ไม่อยู่ในแผ่นเนื้อหา: ซ้ายเป็นปุ่มย่อเมนูกับ breadcrumb ตัวอักษรขาวบนพื้นน้ำเงิน ขวาเป็นแท็บขาวห้อยลงมาจากขอบบน (มุมล่างโค้ง มีเงา) ใส่ช่องค้นหา กระดิ่ง และบัญชีเป็นพื้นเทาอ่อน ใต้แถบเป็นแผ่นเนื้อหาสีขาว (จอใหญ่: เนื้อหาเลื่อนอยู่ในแผ่นของตัวเอง ไม่ใช่ทั้งหน้าต่าง จึงห้ามพึ่ง `window.scrollY` / `window.scrollTo` ในหน้า ให้ใช้ `scrollIntoView` หรือ IntersectionObserver ส่วนมือถือเลื่อนทั้งหน้าตามปกติ): ปุ่มย่อ sidebar, breadcrumb, ช่องค้นหาเมนู (เฉพาะเมนูที่มีสิทธิ์ ซ่อนบนมือถือ), กระดิ่งแจ้งเตือน, และบัญชีผู้ใช้ (ตัวอักษรย่อ ชื่อ บทบาท เมนูไปหน้าบัญชีและออกจากระบบ) ท้าย sidebar เหลือแค่เลขเวอร์ชัน **ยังไม่มีระบบแจ้งเตือน**: กระดิ่งแสดงสถานะว่าง ไม่มีตัวเลข ระบบงานที่มีการแจ้งเตือนต่อที่ `Notifications` ในไฟล์นี้ ระบบกลางไม่ส่งรูปโปรไฟล์ จึงใช้ตัวอักษรย่อ
- หน้า "สถานะเซิร์ฟเวอร์" (`/dashboard/settings/server` ผู้มีสิทธิ์ `system_admin: read`): แท็บ "สถานะระบบ" เป็นแถบสถานะรายวันย้อนหลัง 90 วันของ API ฐานข้อมูล และ PCSHS Data Center (จอแคบแสดง 30 วัน) แท็บ "การใช้ทรัพยากร" แสดง CPU หน่วยความจำ ดิสก์ ฐานข้อมูล และเวลาทำงานของเครื่องที่รัน API โหลดใหม่เองทุก 30 วินาที API: `GET /status/server` API ตรวจตัวเอง ฐานข้อมูล และระบบกลางทุก 1 นาที (`startStatusSampler`) แล้วสรุปรายวันลงตาราง `public.status_daily` (หนึ่งแถวต่อส่วนต่อวันตามเวลาไทย) ร้อยละของ API คิดจากนาทีที่มีการตรวจเทียบกับนาทีที่ควรมี (นาทีที่หายไป = API ไม่ได้ทำงาน) ข้อจำกัด: รัน API หลายตัวพร้อมกันจะนับซ้ำ, ช่วงที่ฐานข้อมูลล่มบันทึกไม่ได้จึงขึ้นเป็นเวลาที่ API หายไปด้วย, และไม่มีการแจ้งเตือนเมื่อขัดข้อง
- ตารางบนโทรศัพท์: `<Table>` (`components/ui/table.tsx`) แสดงแต่ละแถวเป็นการ์ดเมื่อจอแคบกว่า `sm` โดยอัตโนมัติ (สไตล์อยู่ท้าย `globals.css`) ป้ายกำกับมาจาก `TableCell label="…"` ช่องที่ไม่มี `label` เป็นหัวการ์ด ช่อง `actions` อยู่ล่างสุด ปิดรายตารางด้วย `cards={false}` (ตอนนี้ใช้กับตารางข้อมูลกราฟ 3 คอลัมน์ในหน้า Components) ตารางใหม่ทุกตารางต้องใส่ `label` ครบ ห้ามแก้ด้วยการเลื่อนแนวนอน บันทึกการใช้งาน (`RequestLogTable`) จัดการ์ดเองเพราะต้องเน้นเส้นทางกับผลลัพธ์
- เมนูของผู้จัดการระบบ (สิทธิ์ `system_admin` ดู 6.6.2): Components, สถานะเซิร์ฟเวอร์, ตั้งค่า Callback (SSO), กำหนดผู้ดูแล (`/dashboard/settings/managers`, `components/settings/managers-page.tsx` มี 3 แท็บ: ผู้จัดการโรงเรียน / ผู้จัดการกลุ่ม / Dev ใช้ `manager-add-dialog.tsx` ร่วมกัน) ผู้ใช้ทั่วไปไม่เห็นใน sidebar ช่องค้นหาเมนู และหน้าบัญชี (ไทล์ "ระบบงานของคุณ" ในหน้าแรกไม่แสดงเมนูส่วน DEV ให้ใครเลย) หน้าที่ต้องกันการเปิดตรงด้วย URL ให้ห่อด้วย `<RequireAccess resource="…">` (`components/dashboard/require-access.tsx`: ไม่มีสิทธิ์แล้วไม่สร้างหน้าลูก จึงไม่ยิง API) การ์ดตั้งผู้จัดการคนแรกอยู่ในหน้าแรก (`manager-setup-banner.tsx` แสดงเฉพาะเมื่อ `GET /system-managers/setup` ตอบ `can_claim`) หลังสิทธิ์เปลี่ยนในหน้าเดียวกันให้เรียก `useAccess().refresh()` เมนูจะขึ้นโดยไม่ต้องโหลดหน้าใหม่
- เมนูด้านข้างบนโทรศัพท์: กดลิงก์ใดในแผงแล้วแผงหุบกลับทันที (จัดการที่ `components/ui/sidebar.tsx` จุดเดียว เมนูใหม่ไม่ต้องทำอะไรเพิ่ม ขอแค่เป็นลิงก์ `<a href>` / `<Link>`)
- กลุ่มเมนู "สำหรับ DEV" (`key: "dev"` ใน `systems.ts`: Components, สถานะเซิร์ฟเวอร์, ตั้งค่า Callback (SSO), กำหนดผู้ดูแล) ตั้ง `placement: "bottom"` จึงชิดขอบล่างของ sidebar เหนือสถานะการเชื่อมต่อ และ `tone: "dev"` จึงเป็นสีเหลือง (หัวกลุ่มและเมนูที่ไม่ได้เปิดอยู่) เมนูของผู้ใช้ทั่วไปห้ามใช้สีนี้ กลุ่มเมนูที่ตั้ง `placement: "bottom"` อยู่ท้ายสุดของ sidebar
- หน้า "สิทธิ์การเข้าถึงเมนู" (`/dashboard/settings/menu-access`, `components/settings/menu-access-page.tsx` ไฟล์เดียว, ตัวเรียก API `lib/menu-grants-client.ts`; กติกา 6.6.6) หน้าตาตามที่เจ้าของโปรเจกต์กำหนด: เลือกผู้รับสิทธิ์ก่อน แล้วกำหนดสิทธิ์ของแต่ละเมนู การ์ดบน "สิทธิ์เพิ่มเติมรายบุคคล" (ค้นหาคน หรือกดชื่อคนที่มีสิทธิ์อยู่แล้ว) การ์ดซ้าย "กลุ่มผู้ใช้งาน" (บทบาทจากระบบกลางและผู้จัดการ พร้อมจำนวนเมนูที่ได้) การ์ดขวาเป็นรายการเมนูของผู้รับที่เลือก เรียงตามส่วนและลำดับเดียวกับ sidebar (`MENU_ROWS` สร้างจาก `SECTIONS` / `SYSTEMS` / `ABOUT_ITEM` ใน `systems.ts` เพิ่มเมนูใน sidebar แล้วขึ้นที่นี่เอง) เมนูของระดับผู้จัดการและ Dev แสดงสีจางไม่มีปุ่ม (ตั้งที่หน้ากำหนดผู้ดูแล) เมนูที่ resource อยู่ใน `GRANTABLE_ACTIONS` มีปุ่ม ดู / เพิ่ม / แก้ไข / ลบ (`ACTION_TONES`: ฟ้า เขียว น้ำตาล แดง มีสี = ทำได้ ขอบประเทา = ทำไม่ได้) กดแล้วบันทึกทันที ปิดครบทุกปุ่ม = ถอนสิทธิ์ของเมนูนั้น การ์ดซ้ายและขวามีเลขขั้น 1 / 2 ที่หัว การ์ดซ้ายแบ่งหัวกลุ่มย่อย (บทบาทจากระบบกลาง / ผู้จัดการในแอป) และแสดงจำนวนเมนูที่ให้แล้วเป็นป้าย n/N การ์ดขวาแต่ละส่วนเป็นกล่องมีหัวสีเดียวกับ sidebar (`SECTION_TONES`) ส่วนที่ตั้งจากหน้านี้ไม่ได้มีไอคอนกุญแจที่หัวและแสดงเมนูแบบย่อ บนมือถือสามการ์ดเรียงลงมาและเลื่อนไปการ์ดเมนูเมื่อเลือกผู้รับ
- Sidebar แบ่งเป็นส่วนตามระดับผู้ใช้ (6.6.4): ทุกระบบใน `SYSTEMS` ต้องระบุ `section` = `user` (ผู้ใช้งานทั่วไป สีขาว) | `school` (ผู้จัดการโรงเรียน สีเขียว) | `group` (ผู้จัดการกลุ่ม สีม่วง) | `dev` (สีเหลือง ชิดล่าง) ชื่อและคำอธิบายส่วนอยู่ที่ `SECTIONS` ใน `systems.ts` ส่วนที่ผู้ใช้ไม่มีเมนูจะไม่แสดง เมนูใหม่ต้องเลือกส่วนให้ตรงกับขอบเขตข้อมูล และใช้ `access` ของ resource ระดับนั้น หน้าตัวอย่าง: `/dashboard/examples` (ของฉัน), `/dashboard/school/examples`, `/dashboard/group/examples` ใช้ `ExamplesPage({scope})` ชิ้นเดียว หน้าบัญชีแยก "ระดับในระบบนี้" ออกจาก "บทบาทจาก PCSHS Data Center"
- `Tabs` ขนาดเริ่มต้นใหญ่ขึ้น (แถบสูง 40px แท็บ `px-3.5`) ไม่ต้องใส่ `px-*` เองที่ `TabsTrigger` แถบที่มีหลายแท็บบนจอแคบให้ `max-sm:w-full` และใช้ชื่อสั้น (ดูหน้าสถานะเซิร์ฟเวอร์)
- "ตรวจจับการโจมตี" เป็นแท็บ "การโจมตี" ของหน้าสถานะเซิร์ฟเวอร์ (`/dashboard/settings/server?tab=security`, `SecurityPanel` ใน `components/settings/security-page.tsx` โหลดเมื่อเปิดแท็บ; path เดิม `/dashboard/settings/security` redirect มาที่นี่ ไม่มีเมนูแยกแล้ว): สรุปคำขอที่น่าสงสัยใน 24 ชั่วโมง (แยกตามประเภท, 14 วันย้อนหลัง, IP ที่ส่งมากที่สุด, IP ที่ได้ 401/403 ตั้งแต่ 10 ครั้ง) และรายการคำขอ ใช้ตาราง `request_logs` เดียวกับแท็บ "บันทึกการใช้งาน" ของหน้าสถานะเซิร์ฟเวอร์ (`RequestLogTable`) เป็นการตรวจพบและบันทึกเท่านั้น ไม่ได้บล็อก
- สีเขียวมีสองค่า: `success` (เขียวเข้ม ใช้กับตัวหนังสือ) และ `success-bright` (เขียวสด `#22c55e` ใช้กับจุดสถานะ ไอคอน และพื้นของป้าย) ห้ามใช้ `text-success-bright` กับตัวหนังสือบนพื้นขาวเพราะอ่านยาก

---

## หลักการสำคัญที่ต้องรักษา

1. **เรียบง่าย** ไม่สร้าง abstraction เกินความจำเป็น
2. **แต่ละชั้นมีหน้าที่เดียว** Routes, Service และ Repository แยกกันชัดเจน
3. **การพึ่งพาต้องเห็นได้ชัด** ทิศทางระหว่างโมดูลระบุไว้และห้ามวนกลับ
4. **ความถูกต้องของข้อมูลต้องมี constraint ใน DB รองรับ** ไม่พึ่ง Service อย่างเดียว
5. **ความปลอดภัยมาก่อน** ตรวจ authentication, authorization และ input ทุกครั้ง
6. **API สม่ำเสมอ** ทุก endpoint ใช้รูปแบบ response และ error เดียวกัน
7. **ใช้ type ให้ถูกต้อง** ไม่หลบ type checking โดยไม่มีเหตุผล
8. **เทสต์ส่วนที่สำคัญ** business logic และกฎความปลอดภัยต้องมีเทสต์
9. **เอกสารต้องตรงกับโค้ด** ส่วนที่โค้ดยังไม่ตรงกติกา ให้บันทึกไว้ใน "สถานะปัจจุบัน" และอัปเดตเมื่อแก้แล้ว

เป้าหมายไม่ใช่ความซับซ้อนหรือความเป็นทางการสูงสุด แต่คือให้โค้ดของทุกคนมีมาตรฐานเดียวกัน อ่านเข้าใจง่าย แก้ไขได้ และปลอดภัยในระยะยาว
