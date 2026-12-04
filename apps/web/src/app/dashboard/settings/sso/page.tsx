import type { Metadata } from "next";
import { SsoSettingsPage } from "@/components/settings/sso-settings-page";
import { APP_NAME } from "@/lib/app-info";

export const metadata: Metadata = { title: `ตั้งค่า Callback (SSO) - ${APP_NAME}` };

export default function Page() {
  return <SsoSettingsPage />;
}
