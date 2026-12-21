// ถ่ายภาพทุกหน้าของเว็บที่รันอยู่ (npm run dev) ด้วย Chrome headless ทั้งจอ desktop และมือถือ เพื่อตรวจหน้าตาของงานตัวเองก่อนส่ง (ดู skill ui-dev)
// ตรวจด้วยว่าไม่ล้นจอและไม่มี error ใน console ภาพอยู่ที่ tools/e2e/.out/shots ไม่มีหน้าต่างเด้งขึ้นมา
//
//   node tools/e2e/shots.mjs                      ทุกหน้า
//   node tools/e2e/shots.mjs /dashboard/about     เฉพาะหน้าที่ระบุ (ใส่ได้หลาย path)
//   SHOTS_USER=teacher node tools/e2e/shots.mjs   ดูแบบผู้ใช้ทั่วไป (ค่าเริ่มต้น admin = เจ้าของระบบ)
//
// วิธีทำงาน: เบราว์เซอร์ทดสอบดักคำขอที่ไป API แล้วตอบด้วยข้อมูลตัวอย่างในไฟล์นี้ (FIXTURES) แทน
// จึงไม่ต้องเข้าสู่ระบบ ไม่แตะ PCSHS Data Center ฐานข้อมูล หรือ API จริง และไม่มีโค้ดจำลองอยู่ในตัวแอป
// ใช้ดู "หน้าตา" เท่านั้น ไม่ได้พิสูจน์ว่า API หรือสิทธิ์ทำงานถูก (เรื่องนั้นใช้ check.sh และการตรวจด้วยบัญชีจริง)
// API เปลี่ยนรูปคำตอบ หรือมีหน้าใหม่ที่เรียก endpoint ใหม่ ต้องเพิ่มข้อมูลตัวอย่างที่นี่ (endpoint ที่ไม่มีจะตอบ 404 และถูกรายงาน)
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

const WEB = process.env.WEB_ORIGIN ?? "http://localhost:3000";
const API = process.env.API_URL ?? "http://localhost:4000";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = 9333;
const OUT = "tools/e2e/.out/shots";
// เพิ่มหน้าใหม่ที่นี่
const PAGES = ["/login", "/dashboard", "/dashboard/examples", "/dashboard/school/examples", "/dashboard/group/examples", "/dashboard/account", "/dashboard/about", "/dashboard/settings/sso", "/dashboard/settings/server", "/dashboard/settings/server?tab=security", "/dashboard/settings/managers", "/dashboard/settings/menu-access", "/dashboard/components"];
const DEFAULT_VIEWPORTS = {
  desktop: { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false },
  mobile: { width: 390, height: 844, deviceScaleFactor: 2, mobile: true },
};
// SHOTS_SIZES = ขนาดจออื่นแทนค่าเริ่มต้น รูปแบบ ชื่อ:กว้างxสูง คั่นด้วยจุลภาค เช่น SHOTS_SIZES="laptop:1100x800,tablet:900x1000" (กว้างน้อยกว่า 600 นับเป็นมือถือ) ใช้ตรวจจุดตัดของ sidebar (lg = 1024px)
const VIEWPORTS = process.env.SHOTS_SIZES
  ? Object.fromEntries(
      process.env.SHOTS_SIZES.split(",").map((item) => {
        const [name, size] = item.split(":");
        const [width, height] = size.split("x").map(Number);
        return [name, { width, height, deviceScaleFactor: width < 600 ? 2 : 1, mobile: width < 600 }];
      }),
    )
  : DEFAULT_VIEWPORTS;

// ---- ข้อมูลตัวอย่าง (สมมติทั้งหมด) รูปตามชนิดใน packages/shared ----
const NOW = "2026-12-03T09:30:00.000Z";
// admin = เจ้าของระบบ (system_admin: read + update) มีครบทุกระดับ (school_manager + group_manager) · manager = Dev ทั่วไป (read อย่างเดียว) · newadmin = ผู้ติดตั้งที่ยังไม่เป็นผู้จัดการ (อีเมลอยู่ใน FIRST_MANAGER_EMAILS ใช้คู่กับ SHOTS_SETUP=1)
// teacher = ผู้ใช้ทั่วไป · devonly = Dev ที่ไม่มีเมนูงาน · schoolmgr = ผู้จัดการโรงเรียนอย่างเดียว · groupmgr = ผู้จัดการกลุ่มอย่างเดียว
const ALL_ACTIONS = ["create", "delete", "read", "update"];
const PERSONAS = {
  admin: { roles: ["personnel", "teacher"], access: { example: ALL_ACTIONS, app_settings: ["update"], system_admin: ["read", "update"], school_manager: ALL_ACTIONS, group_manager: ALL_ACTIONS, staff: ["read"] } },
  manager: { roles: ["personnel"], access: { example: ["read"], system_admin: ["read"], school_manager: ALL_ACTIONS, group_manager: ALL_ACTIONS }, via_dev: ["school_manager", "group_manager"] },
  newadmin: { roles: ["personnel", "teacher"], access: { example: ["read"] } },
  teacher: { roles: ["personnel", "teacher"], access: { example: ["read"] } },
  schoolmgr: { roles: ["personnel"], access: { example: ["create", "read", "update"], school_manager: ALL_ACTIONS } },
  groupmgr: { roles: ["personnel"], access: { example: ["read"], group_manager: ALL_ACTIONS } },
  // devonly = Dev ที่ไม่มีสิทธิ์ใช้ระบบงานเลย (หน้าแรกขึ้นสถานะว่าง เมนูมีแต่ส่วน DEV)
  devonly: { roles: ["personnel"], access: { system_admin: ["read", "update"], school_manager: ALL_ACTIONS, group_manager: ALL_ACTIONS }, via_dev: ["school_manager", "group_manager"] },
};
const persona = { via_dev: [], ...(PERSONAS[process.env.SHOTS_USER ?? "admin"] ?? PERSONAS.admin) };
const USER = {
  id: "00000000-0000-7000-8000-000000000001",
  sub: "preview-user",
  email: "somying@example.com",
  name: "นางสาวสมหญิง ตัวอย่าง",
  given_name: "สมหญิง",
  family_name: "ตัวอย่าง",
  school_id: "preview-school",
  school_code: "PREVIEW",
  school_name: "โรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย ตัวอย่าง",
  roles: persona.roles,
  last_login_at: NOW,
  created_at: NOW,
};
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
// ประวัติสถานะ 90 วัน: 20 วันแรกยังไม่มีข้อมูล มีวันติดขัดกระจายอยู่ เพื่อให้เห็นทุกสีของแถบ
const statusDays = (dips) =>
  Array.from({ length: 90 }, (_item, index) => ({
    date: new Date(Date.parse("2026-12-03T00:00:00Z") - (89 - index) * 86_400_000).toISOString().slice(0, 10),
    uptime_percent: index < 20 ? null : (dips[index] ?? 100),
  }));
const component = (key, state, uptime_percent, dips) => ({ key, state, uptime_percent, days: statusDays(dips) });
const log = (id, method, path, status, extra = {}) => ({
  id,
  created_at: new Date(Date.parse(NOW) - (60 - id) * 45_000).toISOString(),
  method,
  path,
  status,
  duration_ms: 3 + ((id * 7) % 40),
  user_name: status === 401 || extra.threat ? null : USER.name,
  ip: extra.threat ? "203.0.113.45" : "192.0.2.10",
  user_agent: "Mozilla/5.0",
  threat: null,
  detail: null,
  ...extra,
});
const LOGS = [
  log(60, "GET", "/examples", 200),
  log(59, "POST", "/examples", 201),
  log(58, "GET", "/wp-login.php", 404, { threat: "probe", detail: "/wp-login.php" }),
  log(57, "GET", "/examples", 401, { threat: "sql_injection", detail: "/examples?q=' or 1=1 --" }),
  log(56, "PUT", "/about", 200),
  log(55, "GET", "/files/..%2f..%2fetc/passwd", 404, { threat: "path_traversal", detail: "/files/../../etc/passwd" }),
  log(54, "GET", "/auth/me/access", 200),
  log(53, "POST", "/auth/refresh", 403, { threat: "cross_origin", detail: "origin: https://evil.example" }),
  log(52, "DELETE", "/examples/00000000-0000-7000-8000-000000000101", 403),
  log(51, "GET", "/settings/sso", 500),
];
// SHOTS_SETUP=1 = ยังไม่มีผู้จัดการระบบและบัญชีนี้ตั้งตัวเองเป็นคนแรกได้ (แบนเนอร์หน้าแรก) ใช้คู่กับ SHOTS_USER=newadmin
const SETUP = process.env.SHOTS_SETUP === "1";
const manager = (n, fields) => ({
  id: `00000000-0000-7000-8000-00000000030${n}`,
  user_id: null,
  name: null,
  email: null,
  school_name: null,
  is_owner: false,
  pending: false,
  added_by_name: null,
  created_at: "2026-12-01T03:00:00.000Z",
  ...fields,
});
const MANAGERS = [
  manager(1, { user_id: USER.id, name: USER.name, email: USER.email, school_name: USER.school_name, is_owner: true }),
  manager(2, { user_id: "00000000-0000-7000-8000-000000000002", name: "นายสมชาย ผู้ดูแลระบบที่มีชื่อยาวมากเพื่อทดสอบการตัดข้อความ", email: "somchai.long.address@example.com", school_name: "โรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย เพชรบุรี", added_by_name: USER.name, created_at: "2026-12-02T08:00:00.000Z" }),
  manager(3, { email: "newteacher@example.com", pending: true, added_by_name: USER.name, created_at: "2026-12-03T02:00:00.000Z" }),
];
const CANDIDATES = [
  { user_id: "00000000-0000-7000-8000-000000000011", name: "นางสาวมาลี ใจดี", email: "malee@example.com", school_name: "โรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย ตัวอย่าง" },
  { user_id: "00000000-0000-7000-8000-000000000012", name: "นายประสิทธิ์ ทดสอบระบบ", email: "prasit@example.com", school_name: "โรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย เพชรบุรี" },
  { user_id: "00000000-0000-7000-8000-000000000013", name: "ครูสุดา ไม่มีอีเมล", email: null, school_name: null },
];
// ผู้จัดการโรงเรียน/กลุ่ม (GET /app-managers): มีแถวที่ไม่สังกัดโรงเรียน (เตือน) และแถว pending
const appManager = (n, level, fields) => ({
  id: `00000000-0000-7000-8000-00000000040${n}`,
  level,
  user_id: null,
  name: null,
  email: null,
  school_name: null,
  pending: false,
  added_by_name: USER.name,
  created_at: "2026-12-02T03:00:00.000Z",
  ...fields,
});
const APP_MANAGERS = [
  appManager(1, "school", { user_id: "00000000-0000-7000-8000-000000000011", name: "นางสาวมาลี ใจดี", email: "malee@example.com", school_name: USER.school_name }),
  appManager(2, "school", { user_id: "00000000-0000-7000-8000-000000000012", name: "นายประสิทธิ์ ทดสอบระบบ", email: "prasit@example.com", school_name: "โรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย เพชรบุรี" }),
  appManager(3, "school", { user_id: "00000000-0000-7000-8000-000000000013", name: "ครูสุดา ไม่สังกัดโรงเรียน", email: "suda@example.com" }),
  appManager(4, "school", { email: "newprincipal@example.com", pending: true }),
  appManager(5, "group", { user_id: USER.id, name: USER.name, email: USER.email, school_name: USER.school_name, created_at: "2026-12-01T03:00:00.000Z" }),
  appManager(6, "group", { user_id: "00000000-0000-7000-8000-000000000014", name: "นายวิชัย ผู้ดูแลกลุ่ม", email: "wichai@example.com", school_name: "โรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย เลย" }),
];
// สิทธิ์การเข้าถึงเมนู (GET /menu-grants): มีบทบาทที่ไม่รู้จัก ระดับในแอป และบุคคลชื่อยาว
const MENU_GRANT = (id, resource, kind, code, actions, user = null) => ({
  id, resource, kind, code,
  user_id: user ? id : null,
  user_name: user?.name ?? null,
  user_email: user?.email ?? null,
  user_school_name: user?.school ?? null,
  actions,
  updated_at: "2026-12-04T03:00:00.000Z",
});
const MENU_GRANTS = [
  MENU_GRANT("019b0000-0000-7000-8000-000000000a01", "example", "role", "personnel", ["read", "create", "update"]),
  MENU_GRANT("019b0000-0000-7000-8000-000000000a02", "example", "role", "student", ["read"]),
  MENU_GRANT("019b0000-0000-7000-8000-000000000a03", "example", "role", "school_board", ["read"]),
  MENU_GRANT("019b0000-0000-7000-8000-000000000a04", "example", "level", "school", ["read", "create", "update", "delete"]),
  MENU_GRANT("019b0000-0000-7000-8000-000000000a05", "example", "user", null, ["read", "delete"], {
    name: "นางสาวตัวอย่าง ชื่อยาวมากเป็นพิเศษเพื่อทดสอบการตัดบรรทัด",
    email: "sample.long.name@example.ac.th",
    school: "โรงเรียนตัวอย่าง ทดสอบชื่อยาว",
  }),
  MENU_GRANT("019b0000-0000-7000-8000-000000000a06", "app_settings", "role", "staff", ["update"]),
];

const ago = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();
const NOTIFICATIONS_PAGE = {
  items: [
    { id: "019b0000-0000-7000-8000-000000000b01", kind: "test", title: "การแจ้งเตือนทดสอบ", body: "ข้อความนี้ส่งจากปุ่ม ส่งทดสอบ ถึงบัญชีของคุณเอง", url: null, created_at: ago(1), read_at: null },
    { id: "019b0000-0000-7000-8000-000000000b02", kind: "system", title: "มีรายการรอดำเนินการ 3 รายการ", body: "เปิดหน้าตัวอย่างเพื่อตรวจสอบรายการที่รออยู่", url: "/dashboard/examples", created_at: ago(75), read_at: null },
    { id: "019b0000-0000-7000-8000-000000000b03", kind: "future_kind", title: "ชื่อการแจ้งเตือนที่ยาวมากเป็นพิเศษเพื่อทดสอบการตัดบรรทัดของกล่องแจ้งเตือนบนจอมือถือ", body: "ข้อความรายละเอียดที่ยาวมากเช่นกัน ใช้ตรวจว่าตัดที่สองบรรทัดและไม่ทำให้กล่องล้นจอ ข้อความรายละเอียดที่ยาวมากเช่นกัน ใช้ตรวจว่าตัดที่สองบรรทัดและไม่ทำให้กล่องล้นจอ", url: "/dashboard/school/examples", created_at: ago(60 * 26), read_at: null },
    { id: "019b0000-0000-7000-8000-000000000b04", kind: "system", title: "สิทธิ์การใช้งานของคุณมีการเปลี่ยนแปลง", body: "", url: "/dashboard/account", created_at: ago(60 * 24 * 3), read_at: ago(60 * 24 * 3 - 30) },
    { id: "019b0000-0000-7000-8000-000000000b05", kind: "system", title: "ยินดีต้อนรับสู่ระบบ", body: "ลองดูเมนูทั้งหมดจากปุ่มค้นหาด้านบน", url: null, created_at: ago(60 * 24 * 12), read_at: ago(60 * 24 * 12 - 30) },
  ],
  next_cursor: "preview-next",
  unread_count: 3,
};

const FIXTURES = {
  // ทางลัดของเมนู (ดาว): path ตามลำดับที่ปัก (มีหนึ่งรายการที่ไม่มีเมนูนี้จริง ต้องไม่แสดง)
  "GET /menu/pins": { pinned: ["/dashboard/school/examples", "/dashboard/examples", "/dashboard/settings/server", "/dashboard/removed-page"] },
  "PUT /menu/pins": { pinned: ["/dashboard/school/examples", "/dashboard/examples", "/dashboard/settings/server", "/dashboard/removed-page"] },
  // กระดิ่งแจ้งเตือน: 5 รายการ (3 ยังไม่อ่าน) มีหนึ่งรายการ kind ที่ไม่รู้จัก หนึ่งรายการข้อความยาว หนึ่งรายการไม่มีลิงก์
  "GET /notifications": NOTIFICATIONS_PAGE,
  "GET /notifications/unread-count": { unread_count: NOTIFICATIONS_PAGE.unread_count },
  "POST /notifications/read-all": { updated: 3 },
  "POST /notifications/test": NOTIFICATIONS_PAGE.items[0],
  "GET /menu-grants": { items: MENU_GRANTS },
  "POST /menu-grants/candidates/search": { items: CANDIDATES },
  "GET /app-managers": { items: APP_MANAGERS },
  "POST /app-managers/candidates/search": { items: CANDIDATES },
  "GET /system-managers/setup": { has_manager: !SETUP, can_claim: SETUP },
  "POST /system-managers/claim": MANAGERS[0],
  "GET /system-managers": {
    items: MANAGERS,
    sso_developers: [
      { user_id: USER.id, name: USER.name, email: USER.email, school_name: USER.school_name },
      { user_id: "00000000-0000-7000-8000-000000000021", name: "นายผู้ดูแลเอสเอสโอ ที่มีชื่อยาวมากเพื่อทดสอบการตัดข้อความบนมือถือ", email: "sso.developer.long.address@example.com", school_name: "โรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย เพชรบุรี" },
    ],
    sso_developers_pending: 1,
    sso_developers_known: true,
  },
  "POST /system-managers/candidates/search": { items: CANDIDATES },
  // ข้อมูลตัวอย่างเป็นฟังก์ชันได้ (รับ URL ของคำขอ) เพื่อให้ตัวกรองมีผลในภาพ
  "GET /logs": (url) => {
    const filter = url.searchParams.get("filter");
    const items = LOGS.filter((item) => (filter === "threats" ? item.threat : filter === "errors" ? item.status >= 400 : true));
    return { items, next_before: filter === "threats" ? null : 51 };
  },
  "GET /logs/threats": {
    window_hours: 24,
    total: 137,
    by_type: [
      { type: "probe", count: 96 },
      { type: "sql_injection", count: 21 },
      { type: "xss", count: 4 },
      { type: "path_traversal", count: 11 },
      { type: "cross_origin", count: 5 },
      { type: "rate_limit", count: 0 },
    ],
    top_ips: [
      { ip: "203.0.113.45", count: 88, last_at: NOW, types: ["probe", "sql_injection", "path_traversal"] },
      { ip: "198.51.100.7", count: 34, last_at: NOW, types: ["probe", "xss"] },
      { ip: "2001:db8:85a3::8a2e:370:7334", count: 15, last_at: NOW, types: ["cross_origin"] },
    ],
    denied_ips: [{ ip: "203.0.113.45", count: 42, last_at: NOW }],
    daily: Array.from({ length: 14 }, (_item, index) => ({
      date: new Date(Date.parse("2026-12-03T00:00:00Z") - (13 - index) * 86_400_000).toISOString().slice(0, 10),
      count: [0, 3, 0, 12, 5, 0, 0, 41, 9, 2, 0, 18, 64, 137][index],
    })),
  },
  "GET /status/server": {
    checked_at: NOW,
    window_days: 90,
    usage: {
      host: { platform: "linux", arch: "x64", node_version: "v22.23.4", cpu_count: 4, cpu_model: "Intel(R) Xeon(R) Platinum 8259CL CPU @ 2.50GHz" },
      uptime: { system_seconds: 3_456_000, process_seconds: 275_400, started_at: "2026-11-30T05:00:00.000Z" },
      cpu: { usage_percent: 18.4, load_1: 0.7, load_5: 0.5, load_15: 0.4 },
      memory: { total_bytes: 8_589_934_592, used_bytes: 6_764_573_491, used_percent: 78.8, process_rss_bytes: 151_845_440, process_heap_used_bytes: 64_070_424 },
      disk: { total_bytes: 85_899_345_920, used_bytes: 79_027_398_246, used_percent: 92, },
      database: { size_bytes: 268_435_456, connections: 7, max_connections: 100, latency_ms: 4 },
    },
    components: [
      component("api", "ok", 99.87, { 41: 99.2, 66: 96.5 }),
      component("database", "ok", 99.95, { 66: 97.1 }),
      component("central", "ok", 99.62, { 30: 99.5, 52: 91, 66: 98.8, 80: 99.4 }),
    ],
  },
  "POST /auth/refresh": { user: USER, access_token: "preview-token" },
  "GET /auth/me/access": persona,
  "GET /status": { central: "ok", database: "ok", checked_at: NOW },
  "GET /status/central": { central: "ok", checked_at: NOW },
  "GET /about": {
    content: {
      description: "ระบบงานตัวอย่างสำหรับดูหน้าตาของเทมเพลต ข้อมูลในภาพนี้เป็นข้อมูลสมมติ",
      owner: "กลุ่มบริหารงานบุคคล",
      organization: "โรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย ตัวอย่าง",
      features: ["เข้าสู่ระบบด้วยบัญชีกลาง ไม่ต้องสมัครใหม่", "สิทธิ์การใช้งานกำหนดจากระบบกลาง", "ข้อมูลแยกตามโรงเรียนที่สังกัด"],
      audience: ["ครูและบุคลากรของโรงเรียน", "ผู้ดูแลระบบของโรงเรียน"],
      contacts: [{ role: "ผู้ดูแลระบบ", name: "ครูสมชาย ตัวอย่าง", email: "admin@example.com", phone: "032-000-000", line: "" }],
      links: [{ title: "คู่มือการใช้งาน", href: "https://example.com/manual", description: "ขั้นตอนการใช้งานสำหรับครู" }],
      releases: [
        { version: "1.1.0", date: "2026-12-01", changes: ["เพิ่มหน้าเกี่ยวกับ", "ปรับหน้าแรก"] },
        { version: "1.0.0", date: "2026-11-01", changes: ["เปิดใช้งานครั้งแรก"] },
      ],
    },
    updated_at: NOW,
    updated_by_name: USER.name,
  },
  "GET /examples": listExamples,
  "GET /examples/schools": { items: EXAMPLE_SCHOOLS },
  "GET /settings/sso": {
    redirect_uri: "https://api.example.com/auth/callback",
    issuer: "https://auth.example.com",
    client_id: "00000000-0000-4000-8000-000000000000",
    client_secret: "configured",
    web_origin: "https://app.example.com",
    scopes: ["openid", "profile", "email", "school", "roles", "permissions"],
    uses_mock: false,
    data_api_url: "https://api.datacenter.example.com/ext/v1",
    logins: { last_success_at: NOW, window_hours: 24, failures: [] },
  },
  // ผลตรวจ API ข้อมูล (ถ่ายด้วย SHOTS_DO ที่กดปุ่ม "ตรวจการเชื่อมต่อ API ข้อมูล")
  "POST /settings/sso/data-api/check": {
    status: "ok",
    checked_at: NOW,
    elapsed_ms: 84,
    client: {
      client_id: "00000000-0000-4000-8000-000000000000",
      name: "ระบบงานตัวอย่าง ชื่อยาวเพื่อทดสอบการตัดบรรทัดของหน้าตั้งค่า",
      school_id: "PREVIEW",
      // 19 ชุดข้อมูลครบ 4 หมวด: มีทั้งระดับ read / write / full ชุดอ่อนไหวทั้งชุด (grades attendance) กลุ่มช่องครบสามระดับความอ่อนไหว และชุดที่ไม่มีกลุ่มช่อง
      grants: [
        { dataset: "students", level: "write", fields: ["name", "name_en", "email", "student_code", "class", "status", "dormitory", "phone", "emergency_contact", "birth_date", "health", "family"] },
        { dataset: "personnel", level: "read", fields: ["name", "email", "line", "status", "position", "phone"] },
        { dataset: "schools", level: "read", fields: [] },
        { dataset: "calendar", level: "full", fields: [] },
        { dataset: "terms", level: "read", fields: [] },
        { dataset: "venues", level: "write", fields: [] },
        { dataset: "classrooms", level: "read", fields: [] },
        { dataset: "org_units", level: "read", fields: [] },
        { dataset: "courses", level: "write", fields: [] },
        { dataset: "exam_schedules", level: "full", fields: [] },
        { dataset: "timetable", level: "read", fields: [] },
        { dataset: "grades", level: "read", fields: [] },
        { dataset: "attendance", level: "read", fields: [] },
        { dataset: "projects", level: "read", fields: [] },
        { dataset: "offerings", level: "read", fields: [] },
        { dataset: "activity_events", level: "read", fields: [] },
        { dataset: "assignments", level: "read", fields: [] },
        { dataset: "licenses", level: "read", fields: [] },
        { dataset: "leave", level: "read", fields: ["period", "requester", "status", "contact", "leave_type"] },
      ],
      unknown_datasets: ["library_loans"],
    },
  },
};

// SHOTS_DO = โค้ด JS ที่รันในหน้าก่อนถ่าย (เช่น กดปุ่มเปิดเมนู) SHOTS_NAME = คำต่อท้ายชื่อไฟล์ ใช้ถ่ายสถานะที่ต้องกดก่อนจึงเห็น
//   SHOTS_NAME=usermenu SHOTS_DO='document.querySelector("[aria-label^=บัญชีของ]").click()' node tools/e2e/shots.mjs /dashboard
const ACTION = process.env.SHOTS_DO ?? "";
const SUFFIX = process.env.SHOTS_NAME ? `-${process.env.SHOTS_NAME}` : "";
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const pages = process.argv.slice(2).length > 0 ? process.argv.slice(2) : PAGES;
mkdirSync(OUT, { recursive: true });
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(tmpdir() + "/e2e-")}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
let failures = 0;
try {
  let target;
  for (let i = 0; i < 40 && !target; i++) {
    await sleep(250);
    target = await fetch(`http://127.0.0.1:${PORT}/json/list`)
      .then((response) => response.json())
      .then((list) => list.find((item) => item.type === "page"))
      .catch(() => undefined);
  }
  if (!target) throw new Error(`เปิด Chrome ไม่ได้ (${CHROME}) ตั้งตัวแปร CHROME ให้ชี้ไปที่ตัวโปรแกรม`);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((opened) => ws.addEventListener("open", opened));
  let id = 0;
  const pending = new Map();
  const problems = [];
  const send = (method, params = {}) =>
    new Promise((answered) => {
      const call = ++id;
      pending.set(call, answered);
      ws.send(JSON.stringify({ id: call, method, params }));
    });
  const cors = [
    { name: "Access-Control-Allow-Origin", value: WEB },
    { name: "Access-Control-Allow-Credentials", value: "true" },
    { name: "Access-Control-Allow-Headers", value: "authorization, content-type" },
    { name: "Access-Control-Allow-Methods", value: "GET, POST, PUT, PATCH, DELETE, OPTIONS" },
    { name: "Content-Type", value: "application/json" },
  ];
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) return void pending.get(message.id)(message);
    if (message.method === "Fetch.requestPaused") {
      const { requestId, request } = message.params;
      const key = `${request.method} ${new URL(request.url).pathname}`;
      const fixture = FIXTURES[key];
      const body = typeof fixture === "function" ? fixture(new URL(request.url)) : fixture;
      const status = request.method === "OPTIONS" ? 204 : body === undefined ? 404 : 200;
      if (status === 404) problems.push(`ไม่มีข้อมูลตัวอย่างของ ${key} (เพิ่มใน FIXTURES ของ tools/e2e/shots.mjs)`);
      const payload = status === 200 ? JSON.stringify(body) : status === 404 ? JSON.stringify({ title: "ไม่มีข้อมูลตัวอย่าง", code: "not_found", status: 404 }) : "";
      void send("Fetch.fulfillRequest", { requestId, responseCode: status, responseHeaders: cors, body: Buffer.from(payload).toString("base64") });
      return;
    }
    if (message.method === "Runtime.exceptionThrown") problems.push("exception: " + (message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text));
    if (message.method === "Log.entryAdded" && message.params.entry.level === "error") problems.push(`${message.params.entry.text} ${message.params.entry.url ?? ""}`);
  });
  const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result?.result?.value;
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Log.enable");
  await send("Fetch.enable", { patterns: [{ urlPattern: `${API}/*` }] });

  for (const [viewport, metrics] of Object.entries(VIEWPORTS)) {
    await send("Emulation.setDeviceMetricsOverride", metrics);
    for (const path of pages) {
      const before = problems.length;
      await send("Page.navigate", { url: WEB + path });
      await sleep(path === "/login" ? 6000 : 4500);
      if (ACTION) {
        await evaluate(ACTION);
        await sleep(1200);
      }
      const overflow = await evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1");
      const { result } = await send("Page.captureScreenshot", { format: "png" });
      const file = `${OUT}/${viewport}-${path.replace(/^\//, "").replaceAll("/", "-").replace(/[?=]/g, "-") || "root"}${SUFFIX}.png`;
      writeFileSync(file, Buffer.from(result.data, "base64"));
      const ok = !overflow && problems.length === before;
      if (!ok) failures++;
      console.log(`  ${ok ? "✓" : "✗"} ${viewport} ${path}${overflow ? "  ล้นจอ" : ""}${problems.length > before ? "  มีข้อผิดพลาด" : ""}  ${file}`);
    }
  }
  if (problems.length) console.log("ข้อผิดพลาด:\n" + [...new Set(problems)].map((line) => "  " + line).join("\n"));
} finally {
  chrome.kill();
}
process.exit(failures === 0 ? 0 : 1);
