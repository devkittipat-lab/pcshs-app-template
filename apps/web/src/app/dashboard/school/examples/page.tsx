import type { Metadata } from "next";
import { RequireAccess } from "@/components/dashboard/require-access";
import { ExamplesPage } from "@/components/examples/examples-page";
import { APP_NAME } from "@/lib/app-info";

export const metadata: Metadata = { title: `รายการของโรงเรียน - ${APP_NAME}` };

export default function Page() {
  return (
    <RequireAccess resource="school_manager" description="หน้านี้เปิดให้เฉพาะผู้จัดการโรงเรียน ถ้าต้องใช้ ให้ติดต่อ Dev ของระบบเพื่อขอสิทธิ์">
      <ExamplesPage scope="school" />
    </RequireAccess>
  );
}
