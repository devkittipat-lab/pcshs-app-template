#!/usr/bin/env node
// บอกว่าโปรเจกต์นี้ใช้เทมเพลตรุ่นไหน และเทมเพลตต้นทางออกรุ่นไหนล่าสุด (อ่านอย่างเดียว ไม่แก้อะไร)
// ใช้:  node tools/update/template-status.mjs   ขั้นตอนอัปเดตอยู่ที่ docs/template-update.md
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const TEMPLATE_URL = "https://github.com/devkittipat-lab/pcshs-app-template.git";

function git(...args) {
  try {
    return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

/** "v1.2.10" → [1, 2, 10] (ไม่ใช่รูปนี้ = null) */
function parse(tag) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(tag.trim());
  return match ? match.slice(1).map(Number) : null;
}
function compare(a, b) {
  for (let i = 0; i < 3; i += 1) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

const version_file = resolve(ROOT, ".template-version");
const current = existsSync(version_file) ? readFileSync(version_file, "utf8").trim() : "";
console.log(current ? `รุ่นของเทมเพลตที่โปรเจกต์นี้ใช้อยู่: ${current}` : "ไม่พบไฟล์ .template-version (โปรเจกต์เริ่มจากเทมเพลตก่อนรุ่น 1.0.0)");

const remotes = (git("remote", "-v") ?? "").split("\n");
const template_remote = remotes.find((line) => line.includes("pcshs-app-template"))?.split(/\s+/)[0] ?? null;
console.log(template_remote ? `remote ของเทมเพลต: ${template_remote}` : `ยังไม่ได้เพิ่ม remote ของเทมเพลต (git remote add template ${TEMPLATE_URL})`);

const listed = git("ls-remote", "--tags", "--refs", TEMPLATE_URL);
if (listed === null) {
  console.log("! ถามรุ่นล่าสุดจาก GitHub ไม่ได้ (ไม่มีอินเทอร์เน็ต หรือ git ใช้ไม่ได้)");
  process.exit(0);
}
const tags = listed
  .split("\n")
  .map((line) => line.split("refs/tags/")[1] ?? "")
  .filter((tag) => parse(tag))
  .sort((a, b) => compare(parse(a), parse(b)));
const latest = tags.at(-1);
if (!latest) {
  console.log("เทมเพลตต้นทางยังไม่มีรุ่นที่ติดป้าย");
  process.exit(0);
}
console.log(`รุ่นล่าสุดของเทมเพลต: ${latest.replace(/^v/, "")}`);

const now = parse(current);
if (!now) {
  console.log("→ อ่าน docs/template-update.md หัวข้อ \"เริ่มจากเทมเพลตก่อนรุ่น 1.0.0\"");
} else if (compare(now, parse(latest)) >= 0) {
  console.log("✓ ใช้รุ่นล่าสุดอยู่แล้ว");
} else {
  const newer = tags.filter((tag) => compare(parse(tag), now) > 0).map((tag) => tag.replace(/^v/, ""));
  console.log(`→ มีรุ่นใหม่กว่า ${newer.length} รุ่น: ${newer.join(", ")}`);
  console.log("  อ่าน CHANGELOG.md ของเทมเพลตต้นทางตั้งแต่รุ่นถัดจากที่ใช้อยู่ แล้วทำตาม docs/template-update.md");
}

// ประวัติ Git เชื่อมกับเทมเพลตหรือไม่ (สร้างจากปุ่ม Use this template = ไม่เชื่อม ต้องทำขั้น "ผูกประวัติ" หนึ่งครั้ง)
if (template_remote && now) {
  const base_tag = `v${current}`;
  const has_tag = git("rev-parse", "-q", "--verify", `refs/tags/${base_tag}`) !== null;
  if (!has_tag) console.log(`! ยังไม่มีป้าย ${base_tag} ในเครื่อง รัน: git fetch ${template_remote} --tags`);
  else if (git("merge-base", "HEAD", base_tag) === null) console.log(`! ประวัติยังไม่ผูกกับเทมเพลต ทำขั้น "ผูกประวัติครั้งแรก" ใน docs/template-update.md ก่อน`);
  else console.log("✓ ประวัติ Git ผูกกับเทมเพลตแล้ว อัปเดตด้วย git merge ได้");
}
