// สร้าง src/components/ui/brand-icons.data.ts จากแพ็กเกจ simple-icons (devDependency)
// คัดเฉพาะแบรนด์ในรายการ BRANDS ฝังเป็นข้อมูลในโปรเจกต์ หน้าเว็บจึงไม่ import simple-icons ตอนรัน
// เพิ่มแบรนด์: ใส่ slug (ดูที่ https://simpleicons.org) ในรายการนี้ แล้วรัน `pnpm --filter @pcshs/web brand-icons`
import { readFileSync, writeFileSync } from "node:fs";
import * as icons from "simple-icons";

const BRANDS = [
  "line",
  "gmail",
  "googledrive",
  "google",
  "googlecalendar",
  "googlemeet",
  "googleclassroom",
  "googledocs",
  "googlesheets",
  "googleforms",
  "googlemaps",
  "youtube",
  "facebook",
  "messenger",
  "instagram",
  "x",
  "tiktok",
  "threads",
  "telegram",
  "whatsapp",
  "wechat",
  "discord",
  "zoom",
  "github",
  "notion",
];

const version = JSON.parse(readFileSync(new URL("../node_modules/simple-icons/package.json", import.meta.url), "utf8")).version;
const by_slug = new Map(Object.values(icons).map((icon) => [icon.slug, icon]));
const missing = BRANDS.filter((slug) => !by_slug.has(slug));
if (missing.length) {
  console.error(`simple-icons ${version} ไม่มี: ${missing.join(", ")}`);
  process.exit(1);
}

const entries = BRANDS.map((slug) => {
  const icon = by_slug.get(slug);
  return `  ${JSON.stringify(slug)}: { title: ${JSON.stringify(icon.title)}, hex: "#${icon.hex}", path: ${JSON.stringify(icon.path)} },`;
});

const out = `// ไฟล์นี้สร้างอัตโนมัติด้วย scripts/gen-brand-icons.mjs จาก simple-icons ${version} ห้ามแก้ด้วยมือ
// เพิ่มแบรนด์: แก้รายการ BRANDS ในสคริปต์ แล้วรัน \`pnpm --filter @pcshs/web brand-icons\`
// รูปเป็นเครื่องหมายการค้าของเจ้าของแบรนด์ ใช้เพื่ออ้างถึงหรือลิงก์ไปบริการนั้นเท่านั้น

export const BRAND_ICONS = {
${entries.join("\n")}
} as const;
`;
writeFileSync(new URL("../src/components/ui/brand-icons.data.ts", import.meta.url), out);
console.log(`เขียน ${BRANDS.length} แบรนด์จาก simple-icons ${version}`);
