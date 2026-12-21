import { existsSync, readFileSync } from "node:fs";
import { defineConfig } from "drizzle-kit";
import { config } from "dotenv";

config({ path: "../../.env" });

/**
 * schema ของระบบงานที่กลุ่มงานสร้างเอง: อ่านจาก tools/check/table-names.app.json (จุดต่อ ลงทะเบียนที่เดียว)
 * ไม่ต้องแก้ schemaFilter ด้านล่าง (path นับจาก packages/db เหมือน dotenv ด้านบน)
 */
const APP_REGISTRY = "../../tools/check/table-names.app.json";
const appSchemas: string[] = existsSync(APP_REGISTRY)
  ? Object.keys((JSON.parse(readFileSync(APP_REGISTRY, "utf8")) as { schemas?: Record<string, unknown> }).schemas ?? {})
  : [];

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  schemaFilter: ["public", "auth", ...appSchemas],
  dbCredentials: { url: process.env.DATABASE_URL! },
});
