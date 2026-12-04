/** รูปแบบวันเวลาไทยที่ใช้ทั้งแอป (แสดงเวลาประเทศไทยเสมอ ไม่ขึ้นกับเขตเวลาของเครื่อง) */
const DATE_TIME_FORMAT = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });

/** แปลงเวลา ISO 8601 จาก API เป็นข้อความไทย เช่น "3 ธ.ค. 2569 16:42" */
export function formatDateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : DATE_TIME_FORMAT.format(date);
}

const DATE_FORMAT = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeZone: "Asia/Bangkok" });

/** แปลงวันที่ (YYYY-MM-DD หรือ ISO 8601) เป็นข้อความไทยไม่มีเวลา เช่น "3 ธ.ค. 2569" */
export function formatDate(value: string): string {
  // วันที่ล้วนตีความเป็นเที่ยงวันเวลาไทย กันวันเลื่อนจากเขตเวลา
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00+07:00` : value);
  return Number.isNaN(date.getTime()) ? "-" : DATE_FORMAT.format(date);
}

/** ขนาดข้อมูลแบบอ่านง่าย เช่น "8.2 MB", "385 GB" */
export function formatBytes(bytes: number): string {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value >= 100 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

/** ระยะเวลาแบบอ่านง่าย เช่น "3 วัน 4 ชม.", "12 นาที" */
export function formatDuration(seconds: number): string {
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days} วัน ${hours} ชม.`;
  if (hours > 0) return `${hours} ชม. ${minutes} นาที`;
  return `${Math.max(1, minutes)} นาที`;
}

/** เว้นวรรคระหว่างคำภาษาอังกฤษ "Dev" กับตัวอักษรไทยที่ติดกัน (ใช้กับข้อความที่ประกอบจากชื่อระดับ เช่น "เพิ่ม" + "Dev" → "เพิ่ม Dev") */
export function spaceDev(text: string): string {
  return text.replace(/([฀-๿])Dev/g, "$1 Dev").replace(/Dev([฀-๿])/g, "Dev $1");
}
