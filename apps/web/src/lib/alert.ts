import Swal, { type SweetAlertIcon, type SweetAlertOptions } from "sweetalert2";
import { buttonVariants } from "@/components/ui/button";

/**
 * เครื่องมือกลางสำหรับแจ้งผลและถามยืนยัน (SweetAlert2) ทุกหน้าเรียกผ่านไฟล์นี้ ไม่ import sweetalert2 ตรงๆ
 * เพื่อให้หน้าตา ข้อความปุ่ม และพฤติกรรมเหมือนกันทั้งเว็บ (สีและความโค้งตั้งที่ globals.css หัวข้อ SweetAlert2)
 *
 *   alert.success("บันทึกแล้ว")                              แจ้งผลแบบ toast มุมขวาบน หายเอง
 *   alert.error("บันทึกไม่สำเร็จ", "กรุณาลองใหม่")
 *   if (await alert.confirmDelete("REQ-0013")) { ... }       ถามก่อนลบ คืน true เมื่อกดยืนยัน
 *   if (await alert.confirm({ title: "ส่งคำขอ?" })) { ... }
 *   await alert.message({ icon: "info", title: "...", text: "..." })   กล่องกลางจอ ต้องกดรับทราบ
 *   await alert.promise(save(), { loading: "กำลังบันทึก", success: "บันทึกแล้ว", error: "บันทึกไม่สำเร็จ" })
 *
 * ข้อความทั้งหมดแสดงเป็นตัวอักษรธรรมดา (ไม่ตีความ HTML) จึงใส่ข้อมูลที่ผู้ใช้พิมพ์ได้โดยไม่ต้อง escape
 * SweetAlert2 แสดงได้ทีละกล่อง: เรียกใหม่ขณะกล่องยืนยันเปิดอยู่จะปิดกล่องเดิม (ถือว่ายกเลิก)
 */

type Icon = Extract<SweetAlertIcon, "success" | "error" | "warning" | "info" | "question">;

const ICON_COLOR: Record<Icon, string> = {
  success: "var(--success-bright)",
  error: "var(--destructive)",
  warning: "var(--warning)",
  info: "var(--info)",
  question: "var(--primary)",
};

/** ค่าที่ใช้ร่วมกันของกล่องกลางจอ: ปุ่มใช้หน้าตาเดียวกับ Button ของชุด UI ยกเลิกอยู่ซ้าย ยืนยันอยู่ขวา */
function modalBase(danger = false): SweetAlertOptions {
  return {
    buttonsStyling: false,
    reverseButtons: true,
    customClass: {
      confirmButton: buttonVariants({ variant: danger ? "destructive" : "default", size: "lg", className: "min-w-24 cursor-pointer px-4" }),
      cancelButton: buttonVariants({ variant: "outline", size: "lg", className: "min-w-24 cursor-pointer px-4" }),
    },
  };
}

function toast(icon: Icon, title: string, text?: string, timer = 3000) {
  void Swal.fire({
    toast: true,
    position: "top-end",
    icon,
    iconColor: ICON_COLOR[icon],
    titleText: title,
    ...(text ? { text } : {}),
    showConfirmButton: false,
    timer,
    timerProgressBar: true,
    didOpen: (popup) => {
      // แถบนับเวลาถอยหลังใช้สีเดียวกับสถานะ (เขียว = สำเร็จ, แดง = ผิดพลาด, ส้ม = เตือน, ฟ้า = ข้อมูล)
      popup.style.setProperty("--swal2-timer-progress-bar-background", ICON_COLOR[icon]);
      // วางเมาส์ไว้เพื่ออ่านให้จบ เวลาไม่เดิน
      popup.addEventListener("mouseenter", Swal.stopTimer);
      popup.addEventListener("mouseleave", Swal.resumeTimer);
    },
  });
}

export type ConfirmOptions = {
  title: string;
  text?: string;
  /** ข้อความปุ่มยืนยัน (ค่าเริ่มต้น "ยืนยัน") ควรเป็นคำกริยาของสิ่งที่จะเกิด เช่น "ส่งคำขอ" */
  confirm_text?: string;
  cancel_text?: string;
  /** true = การกระทำที่ย้อนไม่ได้: ปุ่มยืนยันเป็นสีแดง และโฟกัสเริ่มที่ปุ่มยกเลิก */
  danger?: boolean;
  icon?: Icon;
};

async function confirm(options: ConfirmOptions): Promise<boolean> {
  const danger = options.danger ?? false;
  const icon = options.icon ?? (danger ? "warning" : "question");
  const result = await Swal.fire({
    ...modalBase(danger),
    icon,
    iconColor: danger ? ICON_COLOR.error : ICON_COLOR[icon],
    titleText: options.title,
    ...(options.text ? { text: options.text } : {}),
    showCancelButton: true,
    confirmButtonText: options.confirm_text ?? "ยืนยัน",
    cancelButtonText: options.cancel_text ?? "ยกเลิก",
    focusCancel: danger,
  });
  return result.isConfirmed;
}

export type MessageOptions = { title: string; text?: string; icon?: Icon; confirm_text?: string };

async function message(options: MessageOptions): Promise<void> {
  const icon = options.icon ?? "info";
  await Swal.fire({
    ...modalBase(),
    icon,
    iconColor: ICON_COLOR[icon],
    titleText: options.title,
    ...(options.text ? { text: options.text } : {}),
    confirmButtonText: options.confirm_text ?? "รับทราบ",
  });
}

/** กล่อง "กำลังทำงาน" กลางจอ ปิดเองไม่ได้ ต้องเรียก alert.close() หรือแจ้งผลต่อด้วย alert.success / alert.error */
function loading(title = "กำลังดำเนินการ", text?: string) {
  void Swal.fire({
    titleText: title,
    ...(text ? { text } : {}),
    allowOutsideClick: false,
    allowEscapeKey: false,
    showConfirmButton: false,
    didOpen: () => Swal.showLoading(),
  });
}

export type PromiseMessages<T> = {
  loading: string;
  success: string | ((value: T) => string);
  error: string | ((error: unknown) => string);
};

/** แสดงกล่องกำลังทำงานระหว่างรอ แล้วแจ้งผลเป็น toast คืน promise เดิม (ผู้เรียกยัง await / catch ได้ตามปกติ) */
function promise<T>(work: Promise<T>, messages: PromiseMessages<T>): Promise<T> {
  loading(messages.loading);
  work.then(
    (value) => toast("success", typeof messages.success === "function" ? messages.success(value) : messages.success),
    (error: unknown) => toast("error", typeof messages.error === "function" ? messages.error(error) : messages.error, undefined, 5000),
  );
  return work;
}

export const alert = {
  success: (title: string, text?: string) => toast("success", title, text),
  /** ข้อผิดพลาดค้างนานกว่า (5 วินาที) ให้อ่านทัน */
  error: (title: string, text?: string) => toast("error", title, text, 5000),
  warning: (title: string, text?: string) => toast("warning", title, text, 4000),
  info: (title: string, text?: string) => toast("info", title, text),
  confirm,
  /** ถามก่อนลบ: ส่งชื่อของสิ่งที่จะลบเพื่อให้ผู้ใช้เห็นว่ากำลังลบอะไร */
  confirmDelete: (name?: string, text = "ลบแล้วกู้คืนไม่ได้") =>
    confirm({ title: name ? `ลบ “${name}”?` : "ลบรายการนี้?", text, confirm_text: "ลบ", danger: true }),
  message,
  loading,
  promise,
  close: () => Swal.close(),
};
