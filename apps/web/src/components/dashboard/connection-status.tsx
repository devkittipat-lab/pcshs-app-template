"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/spinner";
import { CENTRAL_NAME } from "@/lib/app-info";
import { fetchSystemStatus } from "@/lib/status-client";

/**
 * สถานะการเชื่อมต่อของแอป (GET /status): บริการเข้าสู่ระบบของระบบกลาง PCSHS Data Center และข้อมูลของระบบงานนี้ (ฐานข้อมูล)
 * ตอนเข้าหน้าเว็บ แถบเล็กเลื่อนลงมาจากขอบบน (ConnectionStatusBar) บอกผลแล้วเลื่อนกลับ
 * จากนั้นสถานะย้ายไปแสดงท้าย sidebar เหนือเลขเวอร์ชัน (SidebarConnectionStatus) ตรวจซ้ำเป็นระยะ ถ้าสถานะเปลี่ยน แถบบนเลื่อนลงมาบอกอีกครั้ง
 */

/** ok = ใช้ได้ · down = ขัดข้อง · checking = กำลังตรวจครั้งแรก · unknown = ถาม API ไม่ได้ จึงไม่รู้ */
type ItemState = "ok" | "down" | "checking" | "unknown";
type Connection = { central: ItemState; data: ItemState };

type ConnectionContextValue = {
  connection: Connection;
  /** แถบบนกำลังแสดงอยู่ (sidebar ยังไม่แสดงสถานะจนกว่าแถบบนจะเลื่อนกลับ) */
  bar_visible: boolean;
};

const ConnectionContext = createContext<ConnectionContextValue | null>(null);

/** ตรวจซ้ำทุกเท่านี้ขณะแท็บเปิดอยู่ */
const RECHECK_MS = 60_000;
/** แถบบนค้างไว้นานเท่านี้ก่อนเลื่อนกลับ: ปกติสั้น มีปัญหาค้างนานกว่าให้อ่านทัน */
const BAR_OK_MS = 3200;
const BAR_PROBLEM_MS = 9000;

const DATA_NAME = "ข้อมูลระบบงาน";

function isHealthy(connection: Connection): boolean {
  return connection.central === "ok" && connection.data === "ok";
}

export function ConnectionStatusProvider({ children }: { children: ReactNode }) {
  const [connection, set_connection] = useState<Connection>({ central: "checking", data: "checking" });
  // เริ่มจากซ่อนไว้เหนือขอบจอ แล้วเลื่อนลงมาหลัง render แรก (ให้เห็นจังหวะโผล่ลงมา)
  const [bar_visible, set_bar_visible] = useState(false);
  const last_signature = useRef("");

  useEffect(() => {
    let cancelled = false;
    let hide_timer: number | undefined;

    async function check() {
      if (document.visibilityState === "hidden") return;
      const result = await fetchSystemStatus();
      if (cancelled) return;
      // ถาม API ไม่ได้ (เครือข่ายหรือเซิร์ฟเวอร์ล่ม): ข้อมูลระบบงานใช้ไม่ได้แน่ ส่วนระบบกลางไม่รู้
      const next: Connection = result.ok ? { central: result.data.central, data: result.data.database } : { central: "unknown", data: "down" };
      const signature = `${next.central}/${next.data}`;
      set_connection(next);
      // แสดงแถบบนเฉพาะครั้งแรกและเมื่อสถานะเปลี่ยน ไม่เด้งทุกรอบที่ตรวจซ้ำ
      if (signature === last_signature.current) return;
      last_signature.current = signature;
      set_bar_visible(true);
      window.clearTimeout(hide_timer);
      hide_timer = window.setTimeout(() => set_bar_visible(false), isHealthy(next) ? BAR_OK_MS : BAR_PROBLEM_MS);
    }

    const show_frame = window.requestAnimationFrame(() => set_bar_visible(true));
    void check();
    const interval = window.setInterval(() => void check(), RECHECK_MS);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(show_frame);
      window.clearInterval(interval);
      window.clearTimeout(hide_timer);
    };
  }, []);

  return <ConnectionContext value={{ connection, bar_visible }}>{children}</ConnectionContext>;
}

function useConnection(): ConnectionContextValue {
  const value = useContext(ConnectionContext);
  if (!value) throw new Error("ใช้ได้เฉพาะใต้ ConnectionStatusProvider");
  return value;
}

const STATE_TEXT: Record<ItemState, string> = { ok: "เชื่อมต่อแล้ว", down: "ขัดข้อง", checking: "กำลังตรวจ", unknown: "ไม่ทราบสถานะ" };

/** จุดสีบอกสถานะ (มีข้อความกำกับเสมอ ไม่ใช้สีอย่างเดียว) on_dark = วางบนพื้นน้ำเงินเข้มของ sidebar */
function StateDot({ state, on_dark = false }: { state: ItemState; on_dark?: boolean }) {
  const color =
    state === "ok"
      ? on_dark
        ? "bg-green-400"
        : "bg-success-bright"
      : state === "down"
        ? on_dark
          ? "bg-red-400"
          : "bg-destructive"
        : on_dark
          ? "bg-white/50"
          : "bg-muted-foreground/50";
  return (
    <span className="relative flex size-2 shrink-0">
      <span className={cn("relative size-2 rounded-full", color, state === "checking" && "animate-pulse")} />
    </span>
  );
}

/** การ์ดสถานะการเชื่อมต่อสำหรับหน้าแรก: ระบบกลางและข้อมูลระบบงาน (ใช้ผลตรวจชุดเดียวกับแถบบนและ sidebar ไม่เรียก API เพิ่ม) */
export function ConnectionStatusList() {
  const { connection } = useConnection();
  const items: Array<{ name: string; state: ItemState }> = [
    { name: CENTRAL_NAME, state: connection.central },
    { name: DATA_NAME, state: connection.data },
  ];
  return (
    <ul className="grid gap-2">
      {items.map((item) => (
        <li key={item.name} className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2 text-sm">
          <span className="flex min-w-0 items-center gap-2">
            <StateDot state={item.state} />
            <span className="truncate font-medium">{item.name}</span>
          </span>
          <span className={cn("shrink-0 text-xs", item.state === "down" ? "font-medium text-destructive" : "text-muted-foreground")}>{STATE_TEXT[item.state]}</span>
        </li>
      ))}
    </ul>
  );
}

/** แถบเล็กที่เลื่อนลงมาจากขอบบนของจอ: ผลการเชื่อมต่อระบบกลางและข้อมูลระบบงาน */
export function ConnectionStatusBar() {
  const { connection, bar_visible } = useConnection();
  const checking = connection.central === "checking";
  const items: Array<{ name: string; state: ItemState }> = [
    { name: CENTRAL_NAME, state: connection.central },
    { name: DATA_NAME, state: connection.data },
  ];

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3">
      <div
        role="status"
        aria-live="polite"
        aria-hidden={!bar_visible}
        className={cn(
          "flex h-8 max-w-full items-center gap-3 rounded-b-xl border border-t-0 bg-background px-3.5 text-xs shadow-lg transition-transform duration-500 ease-out motion-reduce:transition-none",
          bar_visible ? "translate-y-0" : "-translate-y-[200%]",
        )}
      >
        {checking ? (
          <span className="flex items-center gap-2 text-muted-foreground">
            <Spinner className="text-sm text-primary" />
            กำลังตรวจการเชื่อมต่อ
          </span>
        ) : (
          items.map((item, index) => (
            <span key={item.name} className={cn("flex min-w-0 items-center gap-1.5", index > 0 && "border-l pl-3")}>
              <StateDot state={item.state} />
              <span className="truncate font-medium">{item.name}</span>
              <span className={cn("shrink-0", item.state === "down" ? "font-medium text-destructive" : "text-muted-foreground")}>
                {STATE_TEXT[item.state]}
              </span>
            </span>
          ))
        )}
      </div>
    </div>
  );
}

/** สถานะการเชื่อมต่อท้าย sidebar เหนือเลขเวอร์ชัน: ค่อยๆ ปรากฏหลังแถบบนเลื่อนกลับ ก่อนหน้านั้นแสดงข้อความ fallback */
export function SidebarConnectionStatus({ fallback }: { fallback: ReactNode }) {
  const { connection, bar_visible } = useConnection();
  if (bar_visible || connection.central === "checking") return <span className="truncate text-xs text-sidebar-foreground/75">{fallback}</span>;

  const items: Array<{ name: string; label: string; state: ItemState }> = [
    { name: CENTRAL_NAME, label: "Core", state: connection.central },
    { name: DATA_NAME, label: "ข้อมูล", state: connection.data },
  ];
  return (
    <span className="flex animate-[fade-in_0.5s_ease_both] items-center gap-2.5 pl-0.5 text-xs whitespace-nowrap text-sidebar-foreground/85">
      {items.map((item) => (
        <span key={item.name} className="flex items-center gap-1.5" title={`${item.name}: ${STATE_TEXT[item.state]}`}>
          <StateDot state={item.state} on_dark />
          <span className={item.state === "down" ? "font-medium text-red-200" : undefined}>
            {item.label}
            <span className="sr-only"> {STATE_TEXT[item.state]}</span>
            {item.state === "down" ? " ขัดข้อง" : null}
          </span>
        </span>
      ))}
    </span>
  );
}
