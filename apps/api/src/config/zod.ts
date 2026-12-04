import { z } from "zod";

// ข้อความ validation ของ zod เป็นภาษาไทย (นำเข้าไฟล์นี้ก่อนใช้งาน schema ใน index.ts)
z.config(z.locales.th());
