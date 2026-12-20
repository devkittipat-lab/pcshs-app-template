> ส่วนหนึ่งของกติกาการเขียนโค้ด สารบัญและวิธีอ่านอยู่ที่ [CONVENTIONS.md](../../CONVENTIONS.md) เลขหัวข้อคงเดิม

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
