import type { Metadata } from "next";
import { AboutPage } from "@/components/dashboard/about-page";
import { APP_NAME } from "@/lib/app-info";

export const metadata: Metadata = { title: `เกี่ยวกับ - ${APP_NAME}` };

export default function Page() {
  return <AboutPage />;
}
