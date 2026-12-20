> ส่วนหนึ่งของกติกาการเขียนโค้ด สารบัญและวิธีอ่านอยู่ที่ [CONVENTIONS.md](../../CONVENTIONS.md) เลขหัวข้อคงเดิม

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
