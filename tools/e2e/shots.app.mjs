// จุดต่อของระบบงาน (ไฟล์ของกลุ่มงาน): ข้อมูลตัวอย่างสำหรับ tools/e2e/shots.mjs ของระบบงานที่กลุ่มงานสร้างเอง
// เทมเพลตไม่แก้ไฟล์นี้หลังรุ่น 1.0.0 การอัปเดตตามเทมเพลตจึงไม่ชนกับที่เพิ่มไว้ (docs/template-update.md)
// หน้าใหม่ = เพิ่ม path ใน APP_PAGES · endpoint ใหม่ = เพิ่มข้อมูลตัวอย่างใน appFixtures · สิทธิ์ของระบบงานใหม่ = เพิ่มใน APP_PERSONA_ACCESS
// (รูปข้อมูลต้องตรงกับชนิดใน packages/shared ใส่ข้อมูลสมมติเท่านั้น มีรายการข้อความยาวและหลายแถวเพื่อดูการตัดข้อความ)
//
// `examples` = ระบบตัวอย่าง (modules/examples) ลบทิ้งได้พร้อมระบบตัวอย่าง

/** หน้าที่ถ่ายภาพเพิ่ม (ต่อท้ายหน้าของเทมเพลต) */
export const APP_PAGES = ["/dashboard/examples", "/dashboard/school/examples", "/dashboard/group/examples"];

/**
 * สิทธิ์ของระบบงานที่ผู้ใช้ตัวอย่างแต่ละแบบ (SHOTS_USER) มี รวมเข้ากับสิทธิ์ของเทมเพลต
 * ชื่อแบบ: admin manager newadmin teacher schoolmgr groupmgr devonly (devonly ไม่ใส่ = ไม่มีสิทธิ์ระบบงานเลย)
 */
export const APP_PERSONA_ACCESS = {
  admin: { example: ["create", "delete", "read", "update"] },
  manager: { example: ["read"] },
  newadmin: { example: ["read"] },
  teacher: { example: ["read"] },
  schoolmgr: { example: ["create", "read", "update"] },
  groupmgr: { example: ["read"] },
};

/** ข้อมูลตัวอย่างของ endpoint ระบบงาน: คืนออบเจ็กต์ { "GET /path": ข้อมูล หรือ (url) => ข้อมูล } USER และ NOW มาจาก shots.mjs */
export function appFixtures({ USER, NOW }) {
  // ข้อมูลสามระดับ: ของฉัน (created_by = USER) · ของโรงเรียนฉัน (ผู้สร้างคนอื่นในโรงเรียนเดียวกัน) · โรงเรียนอื่น (เห็นเฉพาะ scope=all)
  const SCHOOLS = [
    { school_id: USER.school_id, school_name: USER.school_name },
    { school_id: "school-phetchaburi", school_name: "โรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย เพชรบุรี" },
    { school_id: "school-loei", school_name: "โรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย เลย" },
    { school_id: "school-unknown", school_name: null },
  ];
  const example = (n, school, creator, title, status, detail = "") => ({
    id: `00000000-0000-7000-8000-0000000001${String(n).padStart(2, "0")}`,
    school_id: school.school_id,
    school_name: school.school_name,
    title,
    detail,
    status,
    created_by: creator === USER.name ? USER.id : `00000000-0000-7000-8000-0000000002${String(n).padStart(2, "0")}`,
    creator_name: creator,
    created_at: NOW,
    updated_at: NOW,
  });
  const EXAMPLES = [
    example(1, SCHOOLS[0], USER.name, "ขออนุมัติจัดซื้อวัสดุห้องปฏิบัติการ", "draft", "วัสดุสิ้นเปลืองสำหรับภาคเรียนที่ 2"),
    example(2, SCHOOLS[0], USER.name, "รายงานผลการอบรมครูประจำปี", "done", "ส่งกลุ่มบริหารงานบุคคลแล้ว"),
    example(3, SCHOOLS[0], USER.name, "แผนกิจกรรมสัปดาห์วิทยาศาสตร์", "draft"),
    example(4, SCHOOLS[0], "นายสมชาย ผู้ดูแลระบบที่มีชื่อยาวมากเพื่อทดสอบการตัดข้อความ", "ขอใช้ห้องประชุมใหญ่สำหรับการประชุมผู้ปกครองภาคเรียนที่ 1 ประจำปีการศึกษา 2569", "done", "ได้รับอนุมัติแล้ว"),
    example(5, SCHOOLS[0], "นางสาวมาลี ใจดี", "สรุปผลการแข่งขันวิชาการระดับภูมิภาค", "draft"),
    example(6, SCHOOLS[1], "นายประสิทธิ์ ทดสอบระบบ", "แผนพัฒนาห้องสมุดประจำปี", "draft", "รอกลุ่มบริหารทั่วไปตรวจ"),
    example(7, SCHOOLS[1], "ครูสุดา ตัวอย่าง", "ขอเบิกครุภัณฑ์คอมพิวเตอร์", "done"),
    example(8, SCHOOLS[2], "ครูวิชัย ตัวอย่าง", "รายงานการใช้งบประมาณไตรมาสที่ 1", "done", "ตรวจแล้ว"),
    example(9, SCHOOLS[3], "ครูไม่ทราบสังกัด", "รายการทดสอบที่ไม่มีชื่อโรงเรียน", "draft"),
  ];
  // ตอบตาม query ของ GET /examples: scope (mine/school/all) status และ school_id (เฉพาะ all)
  const listExamples = (url) => {
    const scope = url.searchParams.get("scope") ?? "mine";
    const status = url.searchParams.get("status");
    const school_id = url.searchParams.get("school_id");
    const items = EXAMPLES.filter(
      (item) =>
        (scope === "all" ? !school_id || item.school_id === school_id : scope === "school" ? item.school_id === USER.school_id : item.created_by === USER.id) &&
        (!status || item.status === status),
    );
    return { items, page: 1, page_size: 20, total: items.length, total_pages: 1 };
  };
  const EXAMPLE_SCHOOLS = SCHOOLS.map((school) => ({ ...school, count: EXAMPLES.filter((item) => item.school_id === school.school_id).length }));
  return {
    "GET /examples": listExamples,
    "GET /examples/schools": { items: EXAMPLE_SCHOOLS },
  };
}
