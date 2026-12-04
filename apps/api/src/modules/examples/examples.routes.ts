import { Router, type Request } from "express";
import { create_example_schema, list_examples_query_schema, update_example_schema } from "@pcshs/shared";
import { parseId } from "../../lib/params";
import { sendNoContent, sendOk } from "../../lib/respond";
import { currentSchoolId, currentUser, requireAccess, requireAuth } from "../auth/auth.middleware";
import { examples_service, type ExampleCaller } from "./examples.service";

/**
 * ระบบตัวอย่าง (resource "example" ใน RESOURCES) และ "แบบอย่างข้อมูลสามระดับ" ที่ทุกระบบงานของกลุ่มลอกไปใช้
 *
 * ผู้ใช้เห็นข้อมูลได้ 3 ระดับ เลือกด้วย query `scope` ของ GET / (ดู packages/shared/src/examples.ts)
 *   mine   ผู้ใช้ทั่วไป        เห็นเฉพาะรายการที่ตัวเองสร้าง          ต้องมี example: read (สิทธิ์จากส่วนกลาง)
 *   school ผู้จัดการโรงเรียน    เห็นทุกรายการของโรงเรียนที่ตัวเองสังกัด   ต้องมี school_manager: read
 *   all    ผู้จัดการกลุ่ม       เห็นทุกโรงเรียน (กรอง school_id ได้)     ต้องมี group_manager: read
 * school_manager / group_manager ไม่ได้มาจากส่วนกลาง Dev ตั้งในแอปนี้ (ตาราง auth.app_managers, requireAuth ใส่ลงใน req.user.access)
 * โรงเรียนของผู้จัดการโรงเรียนคือโรงเรียนตามส่วนกลางของเขา (currentSchoolId) ไม่รับ school_id จาก request ยกเว้นตัวกรองของ scope all
 *
 * ลำดับตรวจของแต่ละเส้นทาง: requireAuth → ตรวจสิทธิ์ → จำกัดขอบเขตข้อมูล
 *   GET /            router ใช้แค่ requireAuth เพราะสิทธิ์ที่ต้องมีขึ้นกับ scope: service ตรวจ (ไม่มี = 403 forbidden) แล้วใส่ขอบเขตใน where
 *   GET /schools     requireAccess("group_manager", "read") โรงเรียนที่แอปรู้จัก ใช้เป็นตัวกรองและตัวเลือกตอนเพิ่มรายการ (ต้องลงทะเบียนก่อน /:id)
 *   POST /           service ตรวจ create ของ example หรือ school_manager หรือ group_manager (ผู้จัดการและ Dev เพิ่มได้) · โรงเรียนของรายการ = โรงเรียนของผู้เพิ่ม หรือที่ผู้มี group_manager: create เลือก (school_id ใน body ไม่ใช่ใน path) รายการใหม่เป็นของโรงเรียนและผู้สร้าง
 *   GET/PATCH/DELETE /:id  router ใช้แค่ requireAuth ส่ง "ผู้เรียก" (id, school_id, access จาก requireAuth) ให้ service ตัดสิน:
 *                    เข้าถึงได้เมื่อเป็นผู้สร้างและมี example: <action> / มี school_manager และรายการอยู่ในโรงเรียนของผู้เรียก / มี group_manager
 *                    นอกนั้นตอบ 404 example_not_found เหมือนไม่มีรายการนี้ เงื่อนไขขอบเขตอยู่ใน where ของคำสั่ง update/delete เอง
 *
 * ระบบงานจริง: เปลี่ยนชื่อ resource / schema / ตาราง แล้วคงโครงนี้ไว้ ห้ามรับ school_id หรือ created_by จาก body เพื่อกำหนดขอบเขต
 */
export const examples_router = Router();
examples_router.use(requireAuth);

/** ผู้เรียกจาก requireAuth (ไม่เชื่อค่าจาก request) */
function caller(req: Request): ExampleCaller {
  const user = currentUser(req);
  return { id: user.id, school_id: user.school_id, access: user.access };
}

examples_router.get("/", async (req, res) => {
  const query = list_examples_query_schema.parse(req.query);
  sendOk(res, await examples_service.list(caller(req), query));
});

// ต้องอยู่ก่อน "/:id" ไม่งั้น "schools" ถูกตีเป็น id
examples_router.get("/schools", requireAccess("group_manager", "read"), async (req, res) => {
  sendOk(res, await examples_service.listSchools(caller(req)));
});

examples_router.post("/", async (req, res) => {
  const input = create_example_schema.parse(req.body);
  sendOk(res, await examples_service.create(caller(req), input), 201);
});

examples_router.get("/:id", async (req, res) => {
  sendOk(res, await examples_service.get(parseId(req.params.id), caller(req)));
});

examples_router.patch("/:id", async (req, res) => {
  const input = update_example_schema.parse(req.body);
  sendOk(res, await examples_service.update(parseId(req.params.id), caller(req), input));
});

examples_router.delete("/:id", async (req, res) => {
  await examples_service.remove(parseId(req.params.id), caller(req));
  sendNoContent(res);
});
