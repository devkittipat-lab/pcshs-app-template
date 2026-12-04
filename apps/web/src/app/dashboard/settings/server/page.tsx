import type { Metadata } from "next";
import { ServerStatusPage } from "@/components/settings/server-status-page";
import { RequireAccess } from "@/components/dashboard/require-access";
import { APP_NAME } from "@/lib/app-info";

export const metadata: Metadata = { title: `สถานะเซิร์ฟเวอร์ - ${APP_NAME}` };

/** ?tab=security เปิดแท็บการโจมตีโดยตรง (ค่าที่ไม่รู้จักใช้แท็บแรก ตรวจใน ServerStatusPage) */
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const { tab } = await searchParams;
  return (
    <RequireAccess resource="system_admin">
      <ServerStatusPage initial_tab={typeof tab === "string" ? tab : undefined} />
    </RequireAccess>
  );
}
