#!/usr/bin/env node
// ตรวจว่านิยามตาราง (packages/db/src/schema) เก็บข้อมูลซ้ำกับที่ระบบกลางส่งมาใน scope หรือไม่ (CONVENTIONS 6.6.5)
// ข้อมูลจาก scope (รหัสผู้ใช้ ชื่อ อีเมล โรงเรียน บทบาท สิทธิ์) อยู่ที่ตาราง users ที่เดียว ตารางอื่นต้องอ้าง users.id / school_id
//
// ใช้:  node tools/check/core-duplicates.mjs      (หรือ npm run check:dup)
// พบ = จบด้วยรหัส 1 และพิมพ์รายการ file:line ให้ผู้ช่วย AI แจ้งเตือนผู้ใช้ในแชท
// ข้อยกเว้นที่เจ้าของโปรเจกต์อนุมัติแล้ว: ใส่คอมเมนต์ `core-dup-ok: <เหตุผล>` ในบรรทัดเดียวกันหรือบรรทัดก่อนหน้า
// เป็นการตรวจจากชื่อ จึงจับไม่ได้ทุกกรณี (เช่น เก็บชื่อไว้ในช่อง jsonb หรือตั้งชื่อช่องแปลกๆ) ตอนออกแบบตารางยังต้องเทียบกับ 6.6.5 เอง
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SCHEMA_DIR = join(ROOT, "packages/db/src/schema");
/** ที่เก็บเดียวของข้อมูลจาก scope */
const OWNER_FILE = "packages/db/src/schema/public/users.ts";
const OK_MARK = "core-dup-ok:";

/** ชื่อตารางที่เป็นทะเบียนของสิ่งที่ระบบกลางเป็นเจ้าของ */
const TABLE_WORDS =
  /(^|_)(users?|persons?|people|personnel|staffs?|employees?|teachers?|students?|parents?|guardians?|alumni|members?|profiles?|accounts?|schools?|roles?|permissions?|passwords?|credentials?)(_|$)/;
/** ชื่อคอลัมน์ที่ซ้ำกับข้อมูลใน scope */
const COLUMN_EXACT = new Set([
  "sub", "email", "name", "full_name", "fullname", "first_name", "last_name", "given_name", "family_name", "display_name", "nickname",
  "school_name", "school_code", "role", "roles", "permissions", "password", "password_hash",
]);
const COLUMN_PATTERN = /(_email|_(full|first|last|given|family|display)_name|^(user|teacher|student|person|staff|personnel|employee|creator|owner|author|parent|school)_name)$/;

function walk(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? walk(path) : path.endsWith(".ts") ? [path] : [];
  });
}

const findings = [];
for (const file of walk(SCHEMA_DIR)) {
  const rel = relative(ROOT, file);
  if (rel === OWNER_FILE) continue;
  const lines = readFileSync(file, "utf8").split("\n");
  const allowed = (index) => lines[index]?.includes(OK_MARK) || lines[index - 1]?.includes(OK_MARK);
  lines.forEach((line, index) => {
    // ชื่อตาราง: pgTable("x", ...) หรือ <schema>.table("x", ...) (ชื่ออาจอยู่บรรทัดถัดไป)
    const opens_table = /(pgTable|\.table)\(\s*$/.test(line) || /(pgTable|\.table)\(\s*["']/.test(line);
    if (opens_table) {
      const table = (line.match(/(?:pgTable|\.table)\(\s*["']([a-z0-9_]+)["']/) ?? lines[index + 1]?.match(/^\s*["']([a-z0-9_]+)["']/))?.[1];
      if (table && TABLE_WORDS.test(table) && !allowed(index) && !allowed(index + 1)) {
        findings.push({ rel, line: index + 1, what: `ตาราง "${table}"`, why: "ชื่อเหมือนทะเบียนของข้อมูลที่ระบบกลางเป็นเจ้าของ" });
      }
    }
    // คอลัมน์: `  ชื่อ: text()...` (ชนิดข้อมูลของ drizzle ตามด้วยวงเล็บ)
    const column = line.match(/^\s*([a-z][a-z0-9_]*)\s*:\s*(text|varchar|char|citext|jsonb|json)\(/)?.[1];
    if (column && (COLUMN_EXACT.has(column) || COLUMN_PATTERN.test(column)) && !allowed(index)) {
      findings.push({ rel, line: index + 1, what: `คอลัมน์ "${column}"`, why: "ซ้ำกับข้อมูลใน scope ของระบบกลาง (เก็บ users.id หรือ school_id แล้ว join แทน)" });
    }
  });
}

if (findings.length === 0) {
  console.log("✓ ไม่พบตารางหรือคอลัมน์ที่ซ้ำกับข้อมูลจากระบบกลาง (ตรวจจากชื่อใน packages/db/src/schema)");
  process.exit(0);
}
console.log(`✗ พบ ${findings.length} จุดที่อาจเก็บข้อมูลซ้ำกับระบบกลาง (CONVENTIONS 6.6.5):`);
for (const item of findings) console.log(`  - ${item.rel}:${item.line}  ${item.what}: ${item.why}`);
console.log(`ถ้าเป็นข้อยกเว้นที่เจ้าของโปรเจกต์อนุมัติแล้ว ใส่คอมเมนต์ "${OK_MARK} <เหตุผล>" ที่บรรทัดนั้น`);
process.exit(1);
