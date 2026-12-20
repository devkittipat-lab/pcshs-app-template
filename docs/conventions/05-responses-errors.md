> ส่วนหนึ่งของกติกาการเขียนโค้ด สารบัญและวิธีอ่านอยู่ที่ [CONVENTIONS.md](../../CONVENTIONS.md) เลขหัวข้อคงเดิม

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
