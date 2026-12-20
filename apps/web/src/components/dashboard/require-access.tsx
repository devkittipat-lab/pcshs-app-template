"use client";

import type { ReactNode } from "react";
import { CircleAlert } from "@/components/ui/icons";
import type { AccessAction, Resource } from "@pcshs/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAccess } from "./access-provider";

/**
 * กันการเปิดหน้าตรงด้วย URL: ไม่มีสิทธิ์ = แสดงข้อความ "ไม่มีสิทธิ์" แทนหน้า และไม่เรียก API ของหน้านั้นเลย
 * เป็นเรื่องหน้าตาเท่านั้น การตรวจจริงอยู่ที่ API เสมอ ใช้ห่อหน้าใน page.tsx ของแต่ละเส้นทาง
 * `children` เป็นหน้าที่ยังไม่ถูกสร้างจนกว่าจะมีสิทธิ์ (ไม่ทำงานและไม่ยิง API ก่อนผ่านการตรวจ)
 */
export function RequireAccess({
  resource,
  action = "read",
  title = "ไม่มีสิทธิ์ดูหน้านี้",
  description = "หน้านี้เปิดให้เฉพาะผู้จัดการระบบ ถ้าต้องใช้ ให้ติดต่อเจ้าของระบบ",
  children,
}: {
  resource: Resource;
  action?: AccessAction;
  title?: string;
  description?: string;
  children: ReactNode;
}) {
  const { can } = useAccess();
  if (can(resource, action)) return children;
  return (
    <Alert variant="warning">
      <CircleAlert aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{description}</AlertDescription>
    </Alert>
  );
}
