import type { Metadata } from "next";
import { ComponentsPage } from "@/components/ui-kit/components-page";
import { RequireAccess } from "@/components/dashboard/require-access";
import { APP_NAME } from "@/lib/app-info";

export const metadata: Metadata = { title: `ชุด UI - ${APP_NAME}` };

export default function Page() {
  return (
    <RequireAccess resource="system_admin">
      <ComponentsPage />
    </RequireAccess>
  );
}
