"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@pcshs/shared";
import { ShieldCheck } from "@/components/ui/icons";
import { Loading } from "@/components/spinner";
import { ensureSession } from "@/lib/auth-client";
import { currentPath, loginPagePath } from "@/lib/login-links";

const MIN_SPINNER_MS = 800;

const SessionContext = createContext<User | null>(null);

/** ผู้ใช้ที่เข้าสู่ระบบอยู่ (ข้อมูลจากระบบกลาง ณ ตอนเข้าสู่ระบบ) ใช้ได้เฉพาะใน component ที่อยู่ใต้ AuthGate */
export function useSessionUser(): User {
  const user = useContext(SessionContext);
  if (!user) throw new Error("useSessionUser ต้องใช้ภายใต้ AuthGate");
  return user;
}

/**
 * ด่านตรวจเซสชันของหน้าหลังเข้าสู่ระบบ: มีเซสชัน (หรือต่ออายุจาก refresh cookie ได้) จึงแสดงเนื้อหา ไม่งั้นส่งไปหน้า login
 * พร้อมจำหน้าปัจจุบัน (return_to) เข้าสู่ระบบเสร็จแล้วกลับมาหน้าเดิม
 * การตรวจสิทธิ์จริงอยู่ที่ API เสมอ ด่านนี้แค่กันไม่ให้เห็นหน้าเปล่าตอนยังไม่ได้เข้าสู่ระบบ
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, set_user] = useState<User | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      // ถ้าเซสชันอยู่ในหน่วยความจำอยู่แล้ว ผลจะกลับมาทันที จึงหน่วงให้เห็น spinner ครู่หนึ่ง ไม่ให้หน้ากระตุกแว้บเดียว
      const [result] = await Promise.all([ensureSession(), new Promise((resolve) => window.setTimeout(resolve, MIN_SPINNER_MS))]);
      if (cancelled) return;
      if (result.ok) set_user(result.data.user);
      else router.replace(loginPagePath(currentPath()));
    }
    void check();
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (!user) {
    return (
      <Loading full message="กำลังตรวจสอบการเข้าสู่ระบบ" detail="เชื่อมต่อกับระบบและฐานข้อมูล" icon={<ShieldCheck aria-hidden="true" />} />
    );
  }

  return <SessionContext value={user}>{children}</SessionContext>;
}
