"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { hasAccess, type AccessAction, type AccessSnapshot, type PermissionMap, type Resource } from "@pcshs/shared";
import { Loading } from "@/components/spinner";
import { fetchAccess } from "@/lib/auth-client";
import { currentPath, loginPagePath } from "@/lib/login-links";

type AccessContextValue = {
  /** บทบาทจากระบบกลาง ณ ตอนเข้าสู่ระบบ */
  roles: readonly string[];
  /** สิทธิ์ทั้งหมดที่ได้ (รวมระบบที่แอปนี้ไม่ได้ใช้) ใช้แสดงผล */
  access: PermissionMap;
  /** มีสิทธิ์ทำการกระทำนี้กับระบบนี้ไหม (ใช้ซ่อน/แสดงเมนูและปุ่มเท่านั้น การตรวจจริงอยู่ที่ API เสมอ) */
  can: (resource: Resource, action: AccessAction) => boolean;
  /** บัญชีนี้เห็นระดับนี้เพราะเป็น Dev ไม่ได้ถูกตั้งเป็นผู้จัดการระดับนั้น ใช้ติดป้ายสีเทา "Dev" */
  viaDev: (resource?: Resource) => boolean;
  /** โหลดสิทธิ์ใหม่จากเซิร์ฟเวอร์ ใช้หลังสิทธิ์เปลี่ยนในแอปนี้เอง (เช่น ตั้งตัวเองเป็นผู้จัดการระบบ) เมนูและปุ่มอัปเดตทันทีโดยไม่โหลดหน้าใหม่ */
  refresh: () => Promise<void>;
};

const AccessContext = createContext<AccessContextValue | null>(null);

/** บทบาทและสิทธิ์ของผู้ใช้ ใช้ได้เฉพาะใต้ AccessProvider */
export function useAccess(): AccessContextValue {
  const value = useContext(AccessContext);
  if (!value) throw new Error("useAccess ต้องใช้ภายใต้ AccessProvider");
  return value;
}

/**
 * ถือสิทธิ์ที่ได้จริงของผู้ใช้ (GET /auth/me/access) ดึงครั้งเดียวต่อการเปิดหน้า
 * สิทธิ์จากระบบกลางเป็นค่า ณ ตอนเข้าสู่ระบบ จึงไม่เปลี่ยนระหว่าง session (ส่วนกลางเปลี่ยนแล้วมีผลเมื่อเข้าสู่ระบบใหม่)
 * ยกเว้นสิทธิ์ system_admin ที่มาจากรายชื่อผู้จัดการของแอปนี้เอง: หลังตั้งผู้จัดการคนแรกเรียก `refresh()` ให้เมนูขึ้นทันที
 * ต้องอยู่ใต้ AuthGate (มีเซสชันแล้ว)
 */
export function AccessProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [snapshot, set_snapshot] = useState<AccessSnapshot | null>(null);
  const [failed, set_failed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const result = await fetchAccess();
      if (cancelled) return;
      if (result.ok) return set_snapshot(result.data);
      if (result.unauthenticated) return router.replace(loginPagePath(currentPath()));
      set_failed(true);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  /** ไม่แตะ snapshot เดิมถ้าโหลดไม่สำเร็จ (หน้าไม่กลับไปขึ้นตัวโหลด) */
  const refresh = useCallback(async () => {
    const result = await fetchAccess();
    if (result.ok) set_snapshot(result.data);
    else if (result.unauthenticated) router.replace(loginPagePath(currentPath()));
  }, [router]);

  if (!snapshot) {
    if (!failed) return <Loading full message="กำลังโหลดสิทธิ์การใช้งาน" detail="เชื่อมต่อกับฐานข้อมูลของระบบงาน" />;
    return (
      <div className="grid min-h-dvh place-items-center bg-cream text-center" role="alert">
        <p className="max-w-sm px-6 text-muted-foreground">
          โหลดสิทธิ์การใช้งานไม่สำเร็จ กรุณาตรวจการเชื่อมต่อแล้ว
          <button type="button" className="ml-1 cursor-pointer underline" onClick={() => window.location.reload()}>
            ลองใหม่
          </button>
        </p>
      </div>
    );
  }

  const value: AccessContextValue = {
    roles: snapshot.roles,
    access: snapshot.access,
    can: (resource, action) => hasAccess(snapshot.access, resource, action),
    viaDev: (resource) => resource !== undefined && snapshot.via_dev.includes(resource),
    refresh,
  };
  return <AccessContext value={value}>{children}</AccessContext>;
}
