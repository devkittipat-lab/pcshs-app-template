import { redirect } from "next/navigation";

/** หน้าแรก = dashboard (ถ้ายังไม่เข้าสู่ระบบ AuthGate ใน /dashboard จะส่งต่อไป /login เอง) */
export default function Home() {
  redirect("/dashboard");
}
