> ส่วนหนึ่งของกติกาการเขียนโค้ด สารบัญและวิธีอ่านอยู่ที่ [CONVENTIONS.md](../../CONVENTIONS.md) เลขหัวข้อคงเดิม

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
