"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { CircleAlert, ExternalLink, LifeBuoy, LogIn, LogOut, TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/spinner";
import { CENTRAL_NAME, CORE_PORTAL_URL } from "@/lib/app-info";
import { ssoLoginUrl } from "@/lib/login-links";
import { cn } from "@/lib/utils";

type SsoLoginCardProps = {
  /** ข้อความข้อผิดพลาดจาก /login?error=<รหัส> (หน้า page แปลงรหัสเป็นข้อความแล้ว) */
  error_message: string | null;
  /** มาจากการออกจากระบบ (logged_out=1 กดออกเอง, idle = ออกอัตโนมัติเพราะไม่มีการใช้งาน) */
  logged_out: "manual" | "idle" | null;
  /** path ในเว็บนี้ที่จะกลับไปหลังเข้าสู่ระบบ */
  return_to: string;
};

/**
 * กล่องเข้าสู่ระบบ: ปุ่มเดียวเป็นลิงก์ไปที่ API (/auth/login) ซึ่งส่งต่อไปหน้าเข้าสู่ระบบของระบบกลาง
 * แอปนี้ไม่มีฟอร์มรหัสผ่าน และไม่เห็นรหัสผ่านของผู้ใช้
 */
export function SsoLoginCard({ error_message, logged_out, return_to }: SsoLoginCardProps) {
  const [is_leaving, set_is_leaving] = useState(false);

  // กดปุ่มแล้วกด back กลับมาหน้านี้ (bfcache คืนหน้าเดิม) ต้องเลิกแสดงสถานะกำลังไป ไม่งั้นปุ่มค้าง
  useEffect(() => {
    const reset = (event: PageTransitionEvent) => {
      if (event.persisted) set_is_leaving(false);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    <div className="grid gap-5">
      <div className="grid gap-3 max-[900px]:text-center">
        <div>
          <h2 className="font-display text-[1.875rem] leading-tight font-bold tracking-tight text-brand-deep max-[900px]:text-[1.5rem]">เข้าสู่ระบบ</h2>
          <p className="mt-1 text-[0.9375rem] text-muted-foreground">เข้าสู่ระบบด้วยบัญชีกลาง</p>
        </div>
      </div>

      {error_message ? (
        <Alert variant="destructive" className="border-destructive/30">
          <CircleAlert aria-hidden="true" />
          <AlertTitle>เข้าสู่ระบบไม่สำเร็จ</AlertTitle>
          <AlertDescription>{error_message}</AlertDescription>
        </Alert>
      ) : null}

      {logged_out ? (
        // สีส้ม (warning): เตือนให้ไปออกจากระบบที่ระบบกลางด้วย ไม่ใช่แค่แจ้งให้ทราบ
        <Alert variant="warning">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>{logged_out === "idle" ? "ออกจากระบบให้แล้ว เพราะไม่ได้ใช้งานนาน" : "ออกจากระบบแล้ว"}</AlertTitle>
          <AlertDescription>
            {/* mb-0!: ปุ่มอยู่ชิดข้อความ (ค่าเริ่มต้นของ AlertDescription เว้นใต้ย่อหน้า 16px) */}
            <p className="mb-0!">ถ้าใช้เครื่องร่วมกับคนอื่น ให้ออกจากระบบที่ {CENTRAL_NAME} ด้วย ไม่อย่างนั้นคนถัดไปจะเข้าระบบนี้ด้วยบัญชีของคุณได้</p>
            {/* ระบบกลางยังไม่มีลิงก์ออกจากระบบโดยตรง (ไม่มี end_session_endpoint) ปุ่มนี้จึงเปิดหน้าเว็บของระบบกลางในแท็บใหม่ให้ผู้ใช้กดออกเอง แสดงเมื่อตั้ง NEXT_PUBLIC_CORE_PORTAL_URL */}
            {CORE_PORTAL_URL ? (
              <a
                href={CORE_PORTAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants({ size: "sm" }), "mt-2.5 border-0 bg-warning text-white no-underline! hover:bg-warning/90 hover:text-white!")}
              >
                <LogOut aria-hidden="true" />
                ออกจากระบบ {CENTRAL_NAME}
                <ExternalLink className="opacity-80" aria-hidden="true" />
              </a>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      <a
        href={ssoLoginUrl(return_to)}
        onClick={() => set_is_leaving(true)}
        aria-disabled={is_leaving}
        className={cn(
          buttonVariants({ size: "lg", animate: true }),
          // border-0: ขอบโปร่งใสของ Button เผยพื้นขาวของการ์ดเป็นเส้นขาวรอบปุ่มเมื่อมีเงาสีอยู่ด้านหลัง
          "h-14 w-full justify-center gap-2.5 rounded-xl border-0 px-5 text-[1.0625rem] font-semibold shadow-[0_10px_24px_-10px_var(--primary)]",
          is_leaving && "pointer-events-none opacity-80",
        )}
      >
        {is_leaving ? <Spinner className="text-xl" /> : <LogIn aria-hidden="true" />}
        {is_leaving ? "กำลังไปที่ระบบกลาง…" : `เข้าสู่ระบบผ่าน ${CENTRAL_NAME}`}
      </a>

      {/* ThaiD ไม่ใช่ช่องทางแยก: พาไปหน้าเข้าสู่ระบบของระบบกลางเหมือนปุ่มบน (คำขอ SSO เดียวกัน) ผู้ใช้เลือก ThaiD ที่หน้าของระบบกลาง แอปนี้ไม่ต่อกับ ThaiD เอง */}
      <div className="-my-1.5 flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
        <span className="h-px flex-1 bg-border" />
        หรือ
        <span className="h-px flex-1 bg-border" />
      </div>

      <a
        href={ssoLoginUrl(return_to)}
        onClick={() => set_is_leaving(true)}
        aria-disabled={is_leaving}
        className={cn(
          buttonVariants({ variant: "outline", size: "lg", animate: true }),
          // สูงเท่าปุ่มหลัก โลโก้ชิดซ้าย ข้อความอยู่กลางปุ่ม (ช่องว่างขวากว้างเท่าโลโก้เพื่อให้ข้อความอยู่กลางจริง)
          "h-14 w-full justify-between gap-3 rounded-xl bg-card pr-4 pl-3 text-[1.0625rem] font-semibold shadow-sm hover:bg-muted/60",
          is_leaving && "pointer-events-none opacity-60",
        )}
      >
        <Image src="/logo/thaid.png" alt="" width={36} height={36} className="size-9 rounded-lg" />
        เข้าสู่ระบบด้วย ThaiD
        <span className="size-9" aria-hidden="true" />
      </a>

      <p className="flex items-start gap-2 text-xs text-muted-foreground max-[900px]:justify-center max-[900px]:text-center">
        <LifeBuoy className="mt-0.5 size-3.5 shrink-0 max-[900px]:hidden" aria-hidden="true" />
        สิทธิ์การใช้งานกำหนดโดยผู้ดูแลระบบกลาง ถ้าเข้าไม่ได้หรือเมนูไม่ครบ ติดต่อผู้ดูแลระบบของโรงเรียน
      </p>
    </div>
  );
}
