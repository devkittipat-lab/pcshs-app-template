---
name: new-menu
description: ขั้นตอนเพิ่มเมนู หน้า หรือระบบงานใหม่ให้คุมสิทธิ์ครบทั้ง API และเว็บ ใช้ทุกครั้งที่เพิ่มหน้าใน /dashboard เพิ่ม endpoint หรือเริ่มระบบงานใหม่
---

# เมนูใหม่ต้องผูกสิทธิ์

- สิทธิ์ = resource + action (`read` `create` `update` `delete`) ซ่อนเมนูเป็นแค่หน้าตา **ด่านจริงคือ API** ห้ามยืม resource ของงานอื่น ห้ามตรวจชื่อบทบาทตรงๆ (CONVENTIONS 6.6)
- ตารางทำตาม skill `new-table` ก่อน แบบอย่างครบชุด: `examples`

- **ลงทะเบียนที่ไฟล์จุดต่อเท่านั้น ห้ามแก้ไฟล์แกนของเทมเพลต** (`permissions.ts`, `api.ts`, `apps/api/src/index.ts`, `http-error.ts`, `systems.ts`, `dashboard-shell.tsx`, `check.sh`) ไม่งั้นอัปเดตตามเทมเพลตรุ่นใหม่จะชน (`docs/template-update.md` หัวข้อ 1) บันทึกของระบบงานเขียนที่ `docs/app/<ระบบ>.md`

## รายการตรวจ (ทำทีละข้อ)

**1. resource ใหม่** (ข้ามถ้าใช้ของเดิม)
- [ ] `packages/shared/src/app/resources.ts` เพิ่มรหัสใน `APP_RESOURCES`
- [ ] อยากให้ Dev ติ๊กให้จากหน้า "สิทธิ์การเข้าถึงเมนู" (แนะนำ): เพิ่ม `APP_GRANTABLE_ACTIONS` และ `APP_MENU_GRANT_MENUS` (ไฟล์เดียวกัน) **ข้อนี้เปลี่ยน check constraint ของ `auth.menu_grants`** ต้อง `db:push` หรือ generate ตาม `new-table` ข้อ 7
- [ ] `APP_ROLE_ACCESS` (ไฟล์เดียวกัน) ให้สิทธิ์ทุกคนที่มีบทบาท ใช้เมื่อเจ้าของโปรเจกต์ตัดสินแล้ว ใส่คอมเมนต์เหตุผล (CONVENTIONS 7.3) ห้ามใส่ `LOCAL_RESOURCES`
- [ ] ผู้ใช้ทั่วไปไม่ได้สิทธิ์ resource ใหม่เองจนกว่าจะมีข้อใดข้อหนึ่งข้างบน (Dev เห็นเฉพาะระดับโรงเรียน/กลุ่ม/Dev)

**2. API** `apps/api/src/modules/<ชื่อ>/` (ลอก `examples`: routes → service → repository)
- [ ] `<ชื่อ>_router.use(requireAuth)` แล้วทุก endpoint ตรวจ `requireAccess(resource, action)` (`auth.middleware.ts`) หรือ service ตรวจเมื่อสิทธิ์ขึ้นกับ scope
- [ ] ขอบเขตข้อมูล 3 ระดับ: ของตัวเอง (`created_by`) / โรงเรียน (`school_manager`, `currentSchoolId`) / ทุกโรงเรียน (`group_manager`) ใส่ใน `where` ห้ามรับ `school_id` `created_by` จาก body
- [ ] `:id` ผ่าน `parseId` เข้าไม่ถึง = 404 `<ชื่อ>_not_found` (ไม่บอกว่ามี id นี้) ไม่เอาข้อมูลส่วนตัวใส่ path (CONVENTIONS 11.4.1)
- [ ] `apps/api/src/app/routes.ts`: `app.use("/<path>", <ชื่อ>_router)` ใน `registerAppRoutes` (ถูกเรียกหลัง `requestLogger` อยู่แล้ว ห้ามผูก router ที่อื่น)
- [ ] รหัสข้อผิดพลาดใหม่เพิ่มครบ 2 ที่: `APP_ERROR_CODES` (`packages/shared/src/app/errors.ts`) และ `APP_ERROR_DEFINITIONS` (`apps/api/src/app/errors.ts`)
- [ ] สัญญา (zod และ type) วางที่ `packages/shared/src/app/<ชื่อ>.ts` แล้ว export ใน `packages/shared/src/app/index.ts`
- [ ] `tools/e2e/check.app.sh` เพิ่ม path ใน `APP_PATHS_GET_401` / `APP_PATHS_POST_401`

**3. เว็บ** (ใช้ชุด UI กลางตาม skill `ui-dev`)
- [ ] `apps/web/src/lib/<ชื่อ>-client.ts` ลอก `examples-client.ts` (ตรวจรูปคำตอบก่อนใช้)
- [ ] หน้า `apps/web/src/app/dashboard/<path>/page.tsx` มี `metadata` และห่อ `<RequireAccess resource="…">` ทุกหน้า รวมหน้าระดับทั่วไป (แบบอย่าง: `app/dashboard/examples/page.tsx`) (`components/dashboard/require-access.tsx`) · ระดับโรงเรียน/กลุ่มใช้ component เดียวรับ `scope` แบบ `ExamplesPage`
- [ ] `components/dashboard/app-systems.ts`: เพิ่มรายการใน `APP_SYSTEMS` หนึ่งรายการต่อ section ที่ระบบปรากฏ `key` ไม่ซ้ำ (`section` ตามขอบเขตข้อมูล: `user` / `school`+`school_manager` / `group`+`group_manager`) ทุก `nav` ที่มี `href` ต้องมี `access` (มีตัวอย่างระบบที่สองในคอมเมนต์ของไฟล์)
- [ ] `APP_PAGE_TITLES` (ไฟล์เดียวกัน) ใส่ชื่อหน้าทุก path ไม่งั้น breadcrumb ขึ้น "หน้าแรก"
- [ ] ปุ่มแก้/ลบซ่อนด้วย `useAccess().can(resource, action)` หน้าที่เปลี่ยนสิทธิ์เองเรียก `useAccess().refresh()`

## ก่อนบอกว่าเสร็จ
- `grep -n "href:" apps/web/src/components/dashboard/app-systems.ts | grep -v "access:" | grep -v "^.*//"` ต้องไม่เหลือบรรทัดใด
- `grep -n "router\.\(get\|post\|put\|patch\|delete\)" apps/api/src/modules/<ชื่อ>/*.routes.ts` อ่านทุกบรรทัดว่าอยู่หลัง `requireAuth` และมีด่านสิทธิ์
- `node tools/check/table-names.mjs`, `node tools/check/core-duplicates.mjs`, `pnpm typecheck`, `bash tools/e2e/check.sh` (skill `e2e-check`)
- บอกผู้ใช้: ใครเห็นเมนูตั้งแต่แรก (ตามข้อ 1) และ Dev ปรับสิทธิ์ได้ที่ `/dashboard/settings/menu-access` ให้ลองด้วยบัญชีจริงที่มีและไม่มีสิทธิ์ (หน้านั้นดึงเมนูจาก `SYSTEMS` เอง)
