> ส่วนหนึ่งของกติกาการเขียนโค้ด สารบัญและวิธีอ่านอยู่ที่ [CONVENTIONS.md](../../CONVENTIONS.md) เลขหัวข้อคงเดิม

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
