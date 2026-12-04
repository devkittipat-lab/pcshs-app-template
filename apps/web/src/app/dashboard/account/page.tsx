import type { Metadata } from "next";
import { AccountPage } from "@/components/dashboard/account-page";
import { APP_NAME } from "@/lib/app-info";

export const metadata: Metadata = { title: `บัญชีและสิทธิ์ของฉัน - ${APP_NAME}` };

export default function Page() {
  return <AccountPage />;
}
