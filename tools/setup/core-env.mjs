#!/usr/bin/env node
// ย้ายค่าเชื่อมต่อ PCSHS-Core จากไฟล์คู่มือ (.md) ที่ระบบกลางออกให้ ไปใส่ใน .env แล้วลบ secret ออกจากไฟล์คู่มือ
// สคริปต์นี้ไม่พิมพ์ค่าใดออกมาเลย (พิมพ์แค่ชื่อ key และสถานะ) เพื่อให้ secret ไม่ไปอยู่ในหน้าจอหรือบทสนทนา
//
// ใช้:  node tools/setup/core-env.mjs "<path ของไฟล์ .md>" [--use-callback] [--force]
//   --use-callback  ใช้ callback ที่อยู่ในไฟล์คู่มือเป็น CORE_OIDC_REDIRECT_URI แม้ไม่ใช่ localhost (ใช้ตอนติดตั้งบนเซิร์ฟเวอร์จริง)
//   --force         เขียนทับ client secret จริงที่มีอยู่แล้วใน .env
//   --env <path>    ไฟล์ .env ปลายทาง (ค่าเริ่มต้นคือ .env ที่ root ของโปรเจกต์)
import { randomBytes } from "node:crypto";
import { chmodSync, copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const REDACTED = "<ย้ายไปไว้ใน .env แล้ว>";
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

if (!md_path) fail('ต้องระบุไฟล์คู่มือจากระบบกลาง เช่น node tools/setup/core-env.mjs "~/Downloads/sso-ระบบของฉัน.md"');
const md_file = resolve(md_path.replace(/^~(?=\/)/, process.env.HOME ?? "~"));
if (!existsSync(md_file)) fail("ไม่พบไฟล์คู่มือตาม path ที่ให้มา");

// ── 1. อ่านค่าจากไฟล์คู่มือ: บรรทัดแบบ OIDC_CLIENT_ID=... (มีหรือไม่มี CORE_ นำหน้าก็ได้) ──
let md = readFileSync(md_file, "utf8");
function readValue(name) {
  const match = md.match(new RegExp(`^\\s*(?:export\\s+)?(?:CORE_)?OIDC_${name}\\s*=\\s*["'\`]?([^\\s"'\`#]+)`, "m"));
  return match?.[1] ?? "";
}
const found = {
  issuer: readValue("ISSUER"),
  client_id: readValue("CLIENT_ID"),
  client_secret: readValue("CLIENT_SECRET"),
  callback: readValue("REDIRECT_URI"),
};
if (isPlaceholder(found.client_id)) fail("ไม่พบ OIDC_CLIENT_ID ในไฟล์คู่มือ (ต้องเป็นไฟล์ที่ดาวน์โหลดจากหน้า ระบบย่อย (SSO) ของ PCSHS-Core)");
if (isPlaceholder(found.client_secret)) {
  fail("ไม่พบ OIDC_CLIENT_SECRET ในไฟล์คู่มือ (อาจถูกย้ายออกไปแล้ว ถ้า .env มีค่าอยู่แล้วไม่ต้องทำซ้ำ ถ้าไม่มีให้ขอไฟล์ใหม่จากผู้ดูแลระบบกลาง)");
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

// callback: บนเครื่องพัฒนาใช้ localhost เสมอ เว้นแต่สั่ง --use-callback (ติดตั้งบนเซิร์ฟเวอร์จริง)
let callback_note = "";
if (found.callback && (LOCAL_CALLBACK.test(found.callback) || flag("--use-callback"))) {
  setEnv("CORE_OIDC_REDIRECT_URI", found.callback);
  done.push("CORE_OIDC_REDIRECT_URI");
} else if (found.callback) {
  callback_note =
    "callback ที่ลงทะเบียนในไฟล์คู่มือไม่ใช่ localhost จึงคง CORE_OIDC_REDIRECT_URI เดิมไว้ " +
    "การเข้าสู่ระบบบนเครื่องนี้จะผ่านเมื่อระบบกลางลงทะเบียน callback ที่ตรงกับค่าใน .env แล้วเท่านั้น (README 2.2) " +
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
console.log("! ถ้าไฟล์คู่มือเคยถูกส่งต่อ อัปโหลด หรือมีสำเนาอื่น (อีเมล แชต โฟลเดอร์ดาวน์โหลด) ให้ลบสำเนานั้นด้วย หรือขอสร้าง secret ใหม่ที่ระบบกลาง");
if (!saved || still_there) process.exit(1);
