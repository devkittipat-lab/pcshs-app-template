import type { Metadata } from "next";
import { SSO_ERROR_MESSAGES, isSsoErrorCode, return_to_schema } from "@pcshs/shared";
import { LoginBrand } from "@/components/login/login-brand";
import { LoginShell } from "@/components/login/login-shell";
import { LoginSteps } from "@/components/login/login-steps";
import { SsoLoginCard } from "@/components/login/sso-login-card";
import { APP_NAME } from "@/lib/app-info";
import pkg from "../../../package.json";

export const metadata: Metadata = { title: `เข้าสู่ระบบ - ${APP_NAME}` };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * หน้าเข้าสู่ระบบ: ปุ่มเดียว ไปเข้าสู่ระบบที่ระบบกลาง
 * query: error = รหัสข้อผิดพลาดที่ API ส่งกลับมา · logged_out = 1 | idle · return_to = หน้าที่จะกลับไปหลังเข้าสู่ระบบ
 */
export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const error = first(query.error);
  const logged_out = first(query.logged_out);

  return (
    <LoginShell brand={<LoginBrand version={pkg.version} />} below={<LoginSteps />}>
      <SsoLoginCard
        error_message={isSsoErrorCode(error) ? SSO_ERROR_MESSAGES[error] : null}
        logged_out={logged_out === "idle" ? "idle" : logged_out ? "manual" : null}
        // ตรวจรูปแบบเหมือนฝั่ง API (path ในเว็บนี้เท่านั้น) ค่าผิดรูปแบบกลับหน้าแรก
        return_to={return_to_schema.parse(first(query.return_to))}
      />
    </LoginShell>
  );
}
