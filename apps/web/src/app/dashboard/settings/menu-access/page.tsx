import type { Metadata } from "next";
import { RequireAccess } from "@/components/dashboard/require-access";
import { MenuAccessPage } from "@/components/settings/menu-access-page";
import { APP_NAME } from "@/lib/app-info";

export const metadata: Metadata = { title: `สิทธิ์การเข้าถึงเมนู - ${APP_NAME}` };

export default function Page() {
  return (
    <RequireAccess resource="system_admin">
      <MenuAccessPage />
    </RequireAccess>
  );
}
