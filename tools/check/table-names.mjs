#!/usr/bin/env node
// ตรวจชื่อตารางตามกติกาใน tools/check/table-names.json (ของเทมเพลต: auth, public) รวมกับ tools/check/table-names.app.json
// (จุดต่อของระบบงาน: schema ของกลุ่มงาน) ขั้นตอนอยู่ใน skill new-table
//   - table-names.app.json นิยาม auth หรือ public ซ้ำ หรือเปลี่ยนเป็นไม่ frozen ไม่ได้ (ไฟล์ของเทมเพลตชนะเสมอ ถือว่าผิด)
//   - existing: ตารางที่มีมาในเทมเพลต ใช้ชื่อเดิมต่อได้
//   - schema แบบ frozen (auth, public): ไม่รับตารางใหม่
//   - schema แบบ prefix: ตารางใหม่ต้องขึ้นต้นด้วยตัวย่อที่ลงทะเบียนไว้
//   - schema ที่ไม่ลงทะเบียน, pgTable ในโฟลเดอร์ที่ไม่ใช่ public, ชื่อยาวเกิน 63 ตัว, schema ที่ไม่อยู่ใน schemaFilter ของ drizzle.config.ts = ไม่ผ่าน
// ใช้:  node tools/check/table-names.mjs   (หรือ pnpm check:tables)  ผิด = รหัสออก 1
// ทดสอบตัวตรวจ: ตั้ง TABLE_NAMES_SCHEMA_DIR ชี้ไปโฟลเดอร์ schema ชั่วคราว
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SCHEMA_DIR = process.env.TABLE_NAMES_SCHEMA_DIR ? resolve(process.env.TABLE_NAMES_SCHEMA_DIR) : join(ROOT, "packages/db/src/schema");
const DRIZZLE_CONFIG = join(ROOT, "packages/db/drizzle.config.ts");
const APP_REGISTRY = join(ROOT, "tools/check/table-names.app.json");
const core = JSON.parse(readFileSync(join(ROOT, "tools/check/table-names.json"), "utf8"));
const app = existsSync(APP_REGISTRY) ? JSON.parse(readFileSync(APP_REGISTRY, "utf8")) : {};
const problems = [];
let total = 0;

// รวมสองไฟล์: schema ของเทมเพลตชนะเสมอ ไฟล์ของกลุ่มงานเพิ่มได้เฉพาะ schema ใหม่
const config = { ...core, schemas: { ...core.schemas }, existing: { ...core.existing } };
for (const name of Object.keys({ ...app.schemas, ...app.existing })) {
  if (name in core.schemas) {
    problems.push(`tools/check/table-names.app.json: schema "${name}"\n    เป็นของเทมเพลต (table-names.json) นิยามซ้ำหรือยกเลิก frozen ในไฟล์ของกลุ่มงานไม่ได้ ให้ลบออก (ตารางของระบบงานให้เปิด schema ของตัวเอง)`);
  }
}
for (const [name, rule] of Object.entries(app.schemas ?? {})) if (!(name in core.schemas)) config.schemas[name] = rule;
for (const [name, tables] of Object.entries(app.existing ?? {})) if (!(name in core.schemas)) config.existing[name] = tables;

/** ประกาศตารางสองแบบ: pgTable("ชื่อ" (ใน public) และ <ตัวแปร pgSchema>.table("ชื่อ" */
const TABLE_DECL = /(?<![\w.])(pgTable|[A-Za-z_]\w*\.table)\(\s*"([^"]+)"/g;
const PG_SCHEMA_DECL = /pgSchema\(\s*"([^"]+)"/g;

function sourceFiles(dir) {
  const files = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files.push(...sourceFiles(path));
    else if (name.endsWith(".ts")) files.push(path);
  }
  return files;
}

const filter = existsSync(DRIZZLE_CONFIG) ? (readFileSync(DRIZZLE_CONFIG, "utf8").match(/schemaFilter:\s*\[([^\]]*)\]/)?.[1] ?? "") : null;
const filtered = filter === null ? null : new Set([...filter.matchAll(/"([^"]+)"/g)].map((m) => m[1]));
// drizzle.config.ts ที่อ่านรายการ schema จาก table-names.app.json เองถือว่ามี schema ที่ลงทะเบียนไว้ครบ (ไม่ต้องเขียนซ้ำใน schemaFilter)
// ถ้าเอาส่วนอ่านไฟล์ออก schema ของกลุ่มงานต้องอยู่ใน schemaFilter เป็นตัวอักษรเหมือนเดิม
if (filtered && existsSync(DRIZZLE_CONFIG) && readFileSync(DRIZZLE_CONFIG, "utf8").includes("table-names.app.json")) {
  for (const name of Object.keys(app.schemas ?? {})) filtered.add(name);
}

for (const schema of readdirSync(SCHEMA_DIR)) {
  const dir = join(SCHEMA_DIR, schema);
  if (!statSync(dir).isDirectory()) continue;
  const rule = config.schemas[schema];
  const existing = new Set(config.existing?.[schema] ?? []);
  if (!rule) {
    problems.push(`โฟลเดอร์ ${schema}/\n    schema "${schema}" ยังไม่ได้ลงทะเบียนใน tools/check/table-names.app.json (เพิ่ม rule และ prefixes ก่อน)`);
  } else if (filtered && !filtered.has(schema)) {
    problems.push(`โฟลเดอร์ ${schema}/\n    ยังไม่ได้เพิ่ม "${schema}" ใน schemaFilter ของ packages/db/drizzle.config.ts (db:push / db:generate จะข้ามตารางนี้)`);
  }
  for (const file of sourceFiles(dir)) {
    const source = readFileSync(file, "utf8");
    for (const m of source.matchAll(PG_SCHEMA_DECL)) {
      if (m[1] !== schema) problems.push(`${relative(ROOT, file)}: pgSchema("${m[1]}")\n    ชื่อ schema ต้องตรงกับชื่อโฟลเดอร์ ${schema}/`);
    }
    for (const m of source.matchAll(TABLE_DECL)) {
      const [, kind, table] = m;
      total += 1;
      const where = `${relative(ROOT, file)}: ${schema}.${table}`;
      if (!/^[a-z][a-z0-9_]*$/.test(table) || table.length > 63) {
        problems.push(`${where}\n    ชื่อตารางต้องเป็นตัวเล็ก ตัวเลข ขีดล่าง ยาวไม่เกิน 63 ตัว`);
      } else if (kind === "pgTable" && schema !== "public") {
        problems.push(`${where}\n    pgTable สร้างตารางใน public: ตารางของ schema "${schema}" ต้องประกาศด้วย pgSchema("${schema}").table(...)`);
      } else if (!rule) {
        // รายงานที่โฟลเดอร์แล้ว
      } else if (existing.has(table)) {
        continue;
      } else if (rule.rule === "frozen") {
        problems.push(`${where}\n    schema "${schema}" ไม่รับตารางใหม่ (${rule.about})`);
      } else if (!Object.keys(rule.prefixes ?? {}).some((prefix) => table.startsWith(prefix))) {
        const list = Object.entries(rule.prefixes ?? {}).map(([prefix, about]) => `${prefix} (${about})`).join(" · ");
        problems.push(`${where}\n    ตารางใหม่ต้องขึ้นต้นด้วยตัวย่อของระบบย่อย: ${list}`);
      }
    }
  }
}

if (problems.length > 0) {
  console.error(`ชื่อตารางไม่ตรงกติกา ${problems.length} รายการ:\n`);
  for (const problem of problems) console.error(`  ${problem}\n`);
  console.error("ดูขั้นตอนที่ skill new-table (.claude/skills/new-table/SKILL.md)");
  process.exit(1);
}
console.log(`ชื่อตารางตรงกติกา: ${total} ตาราง`);
