import { redirect } from "next/navigation";

/** หน้าตรวจจับการโจมตีย้ายไปเป็นแท็บ "การโจมตี" ของหน้าสถานะเซิร์ฟเวอร์ (ลิงก์/บุ๊กมาร์กเดิมยังใช้ได้) */
export default function Page() {
  redirect("/dashboard/settings/server?tab=security");
}
