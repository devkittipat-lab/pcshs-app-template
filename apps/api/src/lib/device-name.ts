/**
 * ชื่ออ่านง่ายของเครื่องจาก user agent เช่น "Chrome บน Windows" (ใช้แสดงให้ผู้ใช้ดูเท่านั้น ปลอมได้ ไม่ใช้เป็นหลักฐานระบุตัวตน)
 * ลำดับการตรวจสำคัญ: Edge/Opera มีคำว่า Chrome อยู่ด้วย และ Chrome มีคำว่า Safari อยู่ด้วย
 */
const BROWSERS: ReadonlyArray<[RegExp, string]> = [
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];

// iPhone/iPad ต้องตรวจก่อน macOS เพราะ UA ของ iOS มีคำว่า "like Mac OS X"
const SYSTEMS: ReadonlyArray<[RegExp, string]> = [
  [/iPhone|iPad|iPod/, "iOS"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];

const UNKNOWN_DEVICE_NAME = "อุปกรณ์ที่ไม่ทราบชนิด";
const MAX_USER_AGENT_LENGTH = 512;

export function describeDevice(user_agent: string | undefined): string {
  if (!user_agent) return UNKNOWN_DEVICE_NAME;
  const browser = BROWSERS.find(([pattern]) => pattern.test(user_agent))?.[1];
  const system = SYSTEMS.find(([pattern]) => pattern.test(user_agent))?.[1];
  if (browser && system) return `${browser} บน ${system}`;
  return browser ?? system ?? UNKNOWN_DEVICE_NAME;
}

/** ตัด user agent ที่ยาวผิดปกติก่อนเก็บลงฐานข้อมูล */
export function clampUserAgent(user_agent: string | undefined): string | null {
  return user_agent ? user_agent.slice(0, MAX_USER_AGENT_LENGTH) : null;
}
