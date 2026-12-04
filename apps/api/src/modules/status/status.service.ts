import type { CentralStatus, ConnectionState, SystemStatus } from "@pcshs/shared";
import { auth_service } from "../auth/auth.service";
import { status_repository as repo } from "./status.repository";

/** ฐานข้อมูลไม่ตอบภายในเวลานี้ถือว่าขัดข้อง (ไม่ให้แถบสถานะบนหน้าเว็บค้างรอ) */
const DATABASE_TIMEOUT_MS = 3000;

async function databaseState(): Promise<ConnectionState> {
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      repo.ping(),
      new Promise((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error("database ping timeout")), DATABASE_TIMEOUT_MS);
      }),
    ]);
    return "ok";
  } catch (error) {
    console.error("[status] ต่อฐานข้อมูลไม่ได้:", error instanceof Error ? error.message : error);
    return "down";
  } finally {
    clearTimeout(timer);
  }
}

export const status_service = {
  /** สถานะระบบกลางอย่างเดียว (หน้า login): ใช้ผล discovery ที่แคชไว้ ไม่แตะฐานข้อมูล */
  async getCentral(): Promise<CentralStatus> {
    const central_ok = await auth_service.isCentralReachable();
    return { central: central_ok ? "ok" : "down", checked_at: new Date().toISOString() };
  },

  /** สถานะการเชื่อมต่อระบบกลางและฐานข้อมูล (ตรวจพร้อมกัน ไม่ throw: ส่วนที่ขัดข้องตอบเป็น "down") */
  async get(): Promise<SystemStatus> {
    const [central_ok, database] = await Promise.all([auth_service.isCentralReachable(), databaseState()]);
    return { central: central_ok ? "ok" : "down", database, checked_at: new Date().toISOString() };
  },
};
