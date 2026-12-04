import { redirect } from "next/navigation";

/** ทางลัดไปหน้ารวม UI ของเทมเพลต (อยู่ในโครงหน้าหลังเข้าสู่ระบบ) */
export default function Page() {
  redirect("/dashboard/components");
}
