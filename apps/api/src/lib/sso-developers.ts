import { SSO_DEVELOPERS_TTL_MS } from "@pcshs/shared";
import { core_data } from "./core-data";

/**
 * รายการ sub ของผู้ดูแล SSO ของระบบนี้ (ExtClientInfo.developer_subs จาก GET /me ของ API ข้อมูล) จำไว้ในหน่วยความจำของ process
 * ใช้ตัดสินว่าใครเป็นผู้จัดการระบบระดับเจ้าของอัตโนมัติ (สัญญาที่ packages/shared/src/system-managers.ts)
 *
 *   - ไม่เก็บลงฐานข้อมูลหรือ log ไม่ส่งค่า sub ออกนอกไฟล์นี้ นอกจากผ่านฟังก์ชัน ssoDeveloperSubs
 *   - ครั้งแรกที่ยังไม่เคยได้ค่า: รอ Data Center ไม่เกิน FIRST_FETCH_WAIT_MS (คำขอของผู้ใช้ต้องไม่ค้างตาม timeout 15 วินาทีของ core_data)
 *   - หลังจากนั้นค่าเก่าเกิน SSO_DEVELOPERS_TTL_MS: คืนค่าล่าสุดทันทีแล้วรีเฟรชเบื้องหลัง (ครั้งละหนึ่งคำขอ)
 *   - ล้มเหลวทุกแบบ (ไม่ได้ตั้ง API, เครือข่าย, 4xx/5xx, รูปคำตอบ): คงค่าล่าสุดที่ได้ ไม่โยนข้อผิดพลาด ไม่ลองใหม่ถี่กว่า RETRY_AFTER_FAILURE_MS
 *     log สั้นๆ หนึ่งบรรทัดต่อช่วงที่ล้มติดกัน (ชื่อ/รหัสข้อผิดพลาดเท่านั้น)
 */

const FIRST_FETCH_WAIT_MS = 5_000;
const RETRY_AFTER_FAILURE_MS = 30_000;

type SsoDevelopers = { subs: ReadonlySet<string>; known: boolean };

let subs: ReadonlySet<string> = new Set();
let known = false;
let fetched_at = 0;
/** เวลาที่ล้มเหลวล่าสุด (0 = ไม่ได้ล้ม) ใช้กันการลองใหม่ถี่ */
let failed_at = 0;
/** log บรรทัดของช่วงที่ล้มติดกันนี้ไปแล้ว */
let failure_logged = false;
let in_flight: Promise<void> | null = null;

function noteFailure(reason: string): void {
  failed_at = Date.now();
  if (failure_logged) return;
  failure_logged = true;
  console.warn(`[sso-developers] ถามรายชื่อผู้ดูแล SSO จาก Data Center ไม่สำเร็จ (${reason}) ใช้รายการล่าสุดที่เคยได้`);
}

function refresh(): Promise<void> {
  if (in_flight) return in_flight;
  const run = (async () => {
    try {
      const info = await core_data.me();
      subs = new Set(info.developer_subs);
      known = true;
      fetched_at = Date.now();
      failed_at = 0;
      failure_logged = false;
    } catch (error) {
      const name = error instanceof Error ? error.name : "unknown";
      const code = typeof (error as { code?: unknown })?.code === "string" ? ` ${(error as { code: string }).code}` : "";
      noteFailure(`${name}${code}`);
    }
  })().finally(() => {
    in_flight = null;
  });
  in_flight = run;
  return run;
}

export async function ssoDeveloperSubs(): Promise<SsoDevelopers> {
  try {
    // ยังไม่ได้ตั้ง CORE_API_URL: ไม่มีอะไรให้ถาม ไม่นับเป็นความล้มเหลว
    if (!core_data.isConfigured()) return { subs, known };
    const now = Date.now();
    const stale = !known || now - fetched_at >= SSO_DEVELOPERS_TTL_MS;
    const backing_off = failed_at !== 0 && now - failed_at < RETRY_AFTER_FAILURE_MS;
    if (!stale || backing_off) return { subs, known };

    const pending = refresh();
    if (known) return { subs, known }; // ค่าเก่าใช้ไปก่อน รีเฟรชเบื้องหลัง
    // ยังไม่เคยได้ค่าเลย: รอแบบมีเพดานเวลา
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timed_out = await Promise.race([
      pending.then(() => false),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(true), FIRST_FETCH_WAIT_MS);
      }),
    ]);
    if (timer) clearTimeout(timer);
    if (timed_out) noteFailure("timeout"); // คำขอถัดไปไม่ต้องรอซ้ำ ถ้าคำขอเดิมสำเร็จทีหลังจะล้างสถานะนี้เอง
    return { subs, known };
  } catch {
    return { subs, known };
  }
}
