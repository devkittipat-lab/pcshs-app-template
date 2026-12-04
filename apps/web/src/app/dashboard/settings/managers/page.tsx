import type { Metadata } from "next";
import { RequireAccess } from "@/components/dashboard/require-access";
import { ManagersPage } from "@/components/settings/managers-page";
import { APP_NAME } from "@/lib/app-info";

export const metadata: Metadata = { title: `กำหนดผู้ดูแล - ${APP_NAME}` };

export default function Page() {
  return (
    <RequireAccess resource="system_admin">
      <ManagersPage />
    </RequireAccess>
  );
}
