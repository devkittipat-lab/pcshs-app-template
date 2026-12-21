#!/usr/bin/env node
// ย้ายค่าเชื่อมต่อ PCSHS Data Center จากไฟล์คู่มือ (.md) ไปใส่ใน .env แล้วลบ secret ออกจากไฟล์คู่มือ
// ไฟล์คู่มือ = ไฟล์ที่ผู้พัฒนาระบบนี้ดาวน์โหลดจากเมนู "SSO และ API Access" ของ PCSHS Data Center (ชื่อประมาณ sso-<ชื่อระบบ>.md)
// สคริปต์นี้ไม่พิมพ์ค่าใดออกมาเลย (พิมพ์แค่ชื่อ key และสถานะ) เพื่อให้ secret ไม่ไปอยู่ในหน้าจอหรือบทสนทนา
//
// บรรทัดที่อ่านจากไฟล์คู่มือ → ตัวแปรใน .env
//   OIDC_ISSUER → CORE_OIDC_ISSUER · OIDC_CLIENT_ID → CORE_OIDC_CLIENT_ID · OIDC_CLIENT_SECRET → CORE_OIDC_CLIENT_SECRET
//   OIDC_REDIRECT_URI → CORE_OIDC_REDIRECT_URI (เฉพาะ localhost หรือเมื่อสั่ง --use-callback ไม่เขียน localhost ทับ callback https ที่มีอยู่) · DATA_API_URL → CORE_API_URL
//
// ใช้:  node tools/setup/core-env.mjs "<path ของไฟล์ .md>" [--use-callback] [--force]
//   --use-callback  ใช้ callback ที่อยู่ในไฟล์คู่มือเป็น CORE_OIDC_REDIRECT_URI แม้ไม่ใช่ localhost (ใช้ตอนติดตั้งบนเซิร์ฟเวอร์จริง)
//   --force         เขียนทับ client secret จริงที่มีอยู่แล้วใน .env
//   --env <path>    ไฟล์ .env ปลายทาง (ค่าเริ่มต้นคือ .env ที่ root ของโปรเจกต์)
import { randomBytes } from "node:crypto";
import { chmodSync, copyFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const REDACTED = "<ย้ายไปไว้ใน .env แล้ว>";
/** ส่วนต้นของ REDACTED ที่อ่านได้จากบรรทัด (ค่าหยุดที่ช่องว่าง) ใช้รู้ว่าไฟล์นี้เคยถูกย้าย secret ไปแล้ว */
const REDACTED_PREFIX = REDACTED.split(" ")[0];
const ACCESS_MENU = 'เมนู "SSO และ API Access" ของ PCSHS Data Center';
const LOCAL_CALLBACK = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//;

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const env_index = args.indexOf("--env");
const env_path = env_index >= 0 ? resolve(args[env_index + 1] ?? "") : resolve(ROOT, ".env");
const md_path = args.find((arg, index) => !arg.startsWith("--") && args[index - 1] !== "--env");

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

/** ค่าที่ยังเป็นตัวอย่าง ไม่ใช่ค่าจริง */
function isPlaceholder(value) {
  return !value || /^(\.\.\.|<.*|change-me.*|ใส่-.*|xxx+|your[-_].*)$/i.test(value);
}

/**
 * ไม่ระบุไฟล์: หาไฟล์คู่มือ sso-*.md เองในโฟลเดอร์โปรเจกต์ แล้วในโฟลเดอร์ดาวน์โหลด
 * ดูแค่ชื่อไฟล์และว่ามีบรรทัด OIDC_CLIENT_ID หรือไม่ ไม่พิมพ์เนื้อหา ต้องเจอไฟล์เดียวจึงใช้
 */
function findGuide() {
  const folders = [ROOT, join(process.env.HOME ?? process.env.USERPROFILE ?? "", "Downloads")];
  for (const folder of folders) {
    let names = [];
    try {
      names = readdirSync(folder);
    } catch {
      continue;
    }
    const guides = names
      .filter((name) => /^sso-.*\.md$/i.test(name))
      .map((name) => join(folder, name))
      .filter((file) => {
        try {
          return /^\s*(?:CORE_)?OIDC_CLIENT_ID\s*=/m.test(readFileSync(file, "utf8"));
        } catch {
          return false;
        }
      });
    if (guides.length === 1) return guides[0];
    if (guides.length > 1) {
      fail(`พบไฟล์คู่มือมากกว่าหนึ่งไฟล์ใน ${folder} ให้ระบุไฟล์ที่จะใช้ เช่น node tools/setup/core-env.mjs "<path ของไฟล์>"`);
    }
  }
  return "";
}

const guide_path = md_path ?? findGuide();
if (!guide_path) {
  fail(
    'ไม่พบไฟล์คู่มือ ให้วางไฟล์ sso-<ชื่อระบบ>.md ที่ดาวน์โหลดจาก PCSHS Data Center ไว้ในโฟลเดอร์โปรเจกต์นี้ ' +
      'หรือระบุที่อยู่ เช่น node tools/setup/core-env.mjs "~/Downloads/sso-ระบบของฉัน.md"',
  );
}
if (!md_path) console.log(`✓ พบไฟล์คู่มือ: ${guide_path}`);
const md_file = resolve(guide_path.replace(/^~(?=\/)/, process.env.HOME ?? "~"));
if (!existsSync(md_file)) fail("ไม่พบไฟล์คู่มือตาม path ที่ให้มา");

// ── 1. อ่านค่าจากไฟล์คู่มือ: บรรทัดแบบ OIDC_CLIENT_ID=... (มีหรือไม่มี CORE_ นำหน้าก็ได้) ──
let md = readFileSync(md_file, "utf8");
function readLine(pattern) {
  const match = md.match(new RegExp(`^\\s*(?:export\\s+)?(?:${pattern})\\s*=\\s*["'\`]?([^\\s"'\`#]+)`, "m"));
  return match?.[1] ?? "";
}
function readValue(name) {
  return readLine(`(?:CORE_)?OIDC_${name}`);
}
const found = {
  issuer: readValue("ISSUER"),
  client_id: readValue("CLIENT_ID"),
  client_secret: readValue("CLIENT_SECRET"),
  callback: readValue("REDIRECT_URI"),
  // ที่อยู่ API ข้อมูล (ลงท้ายด้วย /ext/v1) ไฟล์คู่มือเขียนเป็น DATA_API_URL ยอมรับ CORE_API_URL ด้วย
  data_api_url: readLine("DATA_API_URL|CORE_API_URL"),
};
if (isPlaceholder(found.client_id)) fail(`ไม่พบ OIDC_CLIENT_ID ในไฟล์คู่มือ (ต้องเป็นไฟล์ .md ที่ดาวน์โหลดจาก${ACCESS_MENU})`);
if (found.client_secret.startsWith(REDACTED_PREFIX)) {
  fail(
    "ไฟล์คู่มือนี้ถูกย้าย secret ไปไว้ใน .env แล้วจากการรันครั้งก่อน ถ้า .env มีค่าครบอยู่แล้วไม่ต้องทำซ้ำ " +
      `ถ้าไม่มี ให้กด "สร้าง secret ใหม่" ที่${ACCESS_MENU} แล้วดาวน์โหลดไฟล์คู่มือจากหน้าต่างนั้นมารันใหม่`,
  );
}
if (found.client_secret.startsWith("<")) {
  fail(
    `ไฟล์คู่มือนี้ดาวน์โหลดมาแบบไม่มี secret ให้กด "สร้าง secret ใหม่" ที่${ACCESS_MENU} ` +
      "แล้วดาวน์โหลดไฟล์คู่มือจากหน้าต่างนั้น (secret แสดงครั้งเดียว และค่าเดิมจะใช้ไม่ได้ทันที เครื่องอื่นที่ใช้ค่าเดิมต้องติดตั้งค่าใหม่ด้วย)",
  );
}
if (isPlaceholder(found.client_secret)) {
  fail(`ไม่พบ OIDC_CLIENT_SECRET ในไฟล์คู่มือ ให้กด "สร้าง secret ใหม่" ที่${ACCESS_MENU} แล้วดาวน์โหลดไฟล์คู่มือจากหน้าต่างนั้น`);
}

// ── 2. เตรียม .env ──
if (!existsSync(env_path)) {
  const example = resolve(dirname(env_path), ".env.example");
  if (!existsSync(example)) fail("ไม่พบ .env และ .env.example");
  copyFileSync(example, env_path);
  console.log("✓ สร้าง .env จาก .env.example");
}
let env = readFileSync(env_path, "utf8");
function getEnv(key) {
  return env.match(new RegExp(`^${key}=(.*)$`, "m"))?.[1]?.trim() ?? "";
}
function setEnv(key, value) {
  const line = new RegExp(`^${key}=.*$`, "m");
  env = line.test(env) ? env.replace(line, () => `${key}=${value}`) : `${env.replace(/\n*$/, "\n")}${key}=${value}\n`;
}

const current_secret = getEnv("CORE_OIDC_CLIENT_SECRET");
if (!isPlaceholder(current_secret) && current_secret !== found.client_secret && !flag("--force")) {
  fail(".env มี client secret จริงอยู่แล้วและไม่ตรงกับไฟล์คู่มือ ยังไม่ได้แก้อะไร ถ้าต้องการเขียนทับให้เพิ่ม --force");
}

const done = [];
if (found.issuer) {
  setEnv("CORE_OIDC_ISSUER", found.issuer);
  done.push("CORE_OIDC_ISSUER");
}
setEnv("CORE_OIDC_CLIENT_ID", found.client_id);
setEnv("CORE_OIDC_CLIENT_SECRET", found.client_secret);
done.push("CORE_OIDC_CLIENT_ID", "CORE_OIDC_CLIENT_SECRET");

// API ข้อมูล: ไม่มีในไฟล์ = แอปยังเข้าสู่ระบบได้ แต่ดึงข้อมูลจาก Data Center ไม่ได้
let data_api_note = "";
if (!isPlaceholder(found.data_api_url) && /^https?:\/\//.test(found.data_api_url)) {
  setEnv("CORE_API_URL", found.data_api_url);
  done.push("CORE_API_URL");
} else {
  data_api_note =
    "ไม่พบ DATA_API_URL ในไฟล์คู่มือ จึงไม่ได้ตั้ง CORE_API_URL เข้าสู่ระบบได้ตามปกติ แต่ดึงข้อมูลจาก PCSHS Data Center ไม่ได้ " +
    `ดาวน์โหลดไฟล์คู่มือรุ่นใหม่จาก${ACCESS_MENU} หรือใส่ค่าเองใน .env`;
}

// callback: บนเครื่องพัฒนาใช้ localhost เสมอ เว้นแต่สั่ง --use-callback (ติดตั้งบนเซิร์ฟเวอร์จริง)
// ไฟล์คู่มือของ Data Center ใส่ callback ของ localhost ใน OIDC_REDIRECT_URI ก่อนเสมอถ้า Profile มี จึงไม่เขียนทับ
// callback ของเซิร์ฟเวอร์ที่ตั้งไว้แล้วใน .env ด้วย localhost (รันซ้ำบนเซิร์ฟเวอร์ตอนเปลี่ยน secret แล้วเข้าสู่ระบบไม่ได้)
let callback_note = "";
const current_callback = getEnv("CORE_OIDC_REDIRECT_URI");
const has_server_callback = /^https:\/\//.test(current_callback);
const guide_is_local = LOCAL_CALLBACK.test(found.callback);
if (found.callback && guide_is_local && has_server_callback) {
  callback_note =
    "callback ในไฟล์คู่มือเป็น localhost แต่ .env ตั้ง callback ของเซิร์ฟเวอร์ไว้แล้ว จึงคง CORE_OIDC_REDIRECT_URI เดิมไว้ " +
    `ตรวจว่าค่านั้นอยู่ในรายการ Callback ของ${ACCESS_MENU}`;
} else if (found.callback && (guide_is_local || flag("--use-callback"))) {
  setEnv("CORE_OIDC_REDIRECT_URI", found.callback);
  done.push("CORE_OIDC_REDIRECT_URI");
  if (guide_is_local && flag("--use-callback")) {
    callback_note =
      "ไฟล์คู่มือให้ callback ของ localhost มา (Profile นี้มี callback ของเครื่องพัฒนาด้วย) " +
      "ถ้ากำลังติดตั้งบนเซิร์ฟเวอร์จริง ให้แก้ CORE_OIDC_REDIRECT_URI ใน .env เป็น https://<โดเมนของ API>/auth/callback เอง";
  }
} else if (found.callback) {
  callback_note =
    "callback ในไฟล์คู่มือไม่ใช่ localhost จึงคง CORE_OIDC_REDIRECT_URI เดิมไว้ " +
    `การเข้าสู่ระบบบนเครื่องนี้จะผ่านเมื่อเพิ่ม callback ที่ตรงกับค่าใน .env ใน${ACCESS_MENU} แล้วเท่านั้น (README 2.2) ` +
    "ถ้ากำลังติดตั้งบนเซิร์ฟเวอร์จริง ให้รันซ้ำพร้อม --use-callback";
}

// กุญแจ session ของแอปนี้: สุ่มใหม่ถ้ายังเป็นค่าตัวอย่าง
for (const key of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"]) {
  if (isPlaceholder(getEnv(key))) {
    setEnv(key, randomBytes(48).toString("base64url"));
    done.push(`${key} (สุ่มใหม่)`);
  }
}

writeFileSync(env_path, env);
try {
  chmodSync(env_path, 0o600);
} catch {
  // Windows ไม่มีสิทธิ์ไฟล์แบบนี้ ข้ามได้
}

// ── 3. ลบ secret ออกจากไฟล์คู่มือ (ทุกที่ที่ค่านี้ปรากฏ) หลังเขียน .env สำเร็จแล้วเท่านั้น ──
md = md.split(found.client_secret).join(REDACTED);
writeFileSync(md_file, md);
const still_there = readFileSync(md_file, "utf8").includes(found.client_secret);
const saved = getEnvFromFile(env_path, "CORE_OIDC_CLIENT_SECRET") === found.client_secret;

function getEnvFromFile(path, key) {
  return readFileSync(path, "utf8").match(new RegExp(`^${key}=(.*)$`, "m"))?.[1]?.trim() ?? "";
}

console.log(`✓ ใส่ค่าใน .env แล้ว: ${done.join(", ")}`);
console.log(saved ? "✓ ตรวจแล้ว: client secret อยู่ใน .env" : "✗ client secret ใน .env ไม่ตรงกับที่อ่านได้");
console.log(still_there ? "✗ ยังพบ secret ในไฟล์คู่มือ" : "✓ ลบ client secret ออกจากไฟล์คู่มือแล้ว (client_id ไม่ใช่ความลับ จึงคงไว้)");
if (callback_note) console.log(`! ${callback_note}`);
if (/Callback ที่ลงทะเบียน[^\n]*ยังไม่ได้ตั้ง/.test(md)) {
  console.log(
    `! Profile นี้ยังไม่ได้ลงทะเบียน callback จะเข้าสู่ระบบไม่ได้จนกว่าจะเพิ่ม ${getEnvFromFile(env_path, "CORE_OIDC_REDIRECT_URI")} ที่${ACCESS_MENU} (เจ้าของ Profile ทำเอง ไม่ต้องดาวน์โหลดไฟล์ใหม่)`,
  );
}
if (data_api_note) console.log(`! ${data_api_note}`);
console.log(`! ถ้าไฟล์คู่มือเคยถูกส่งต่อ อัปโหลด หรือมีสำเนาอื่น (อีเมล แชต โฟลเดอร์ดาวน์โหลด) ให้ลบสำเนานั้นด้วย หรือกดสร้าง secret ใหม่ที่${ACCESS_MENU}`);
if (!saved || still_there) process.exit(1);
