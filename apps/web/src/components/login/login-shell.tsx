import type { ReactNode } from "react";

type LoginShellProps = {
  brand: ReactNode;
  children: ReactNode;
  /** เนื้อหาใต้การ์ดเข้าสู่ระบบ (นอกการ์ด) แสดงเฉพาะจอกว้าง */
  below?: ReactNode;
};

/**
 * โครงหน้า login: จอกว้างแสดงแผงแบรนด์กับกล่องเข้าสู่ระบบเคียงข้างกัน
 * จอมือถือแสดงแผงแบรนด์เต็มจอ และกล่องเข้าสู่ระบบเป็น card ติดขอบล่างของจอ (มีปุ่มเดียว จึงไม่ต้องมี sheet)
 */
export function LoginShell({ brand, children, below }: LoginShellProps) {
  return (
    <main className="grid min-h-dvh grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] bg-cream font-sans text-foreground antialiased max-[900px]:grid-cols-1 motion-reduce:**:animate-none motion-reduce:**:transition-none">
      {brand}
      <section className="relative flex items-center justify-center overflow-hidden bg-cream px-8 py-10 max-[900px]:fixed max-[900px]:inset-x-0 max-[900px]:bottom-0 max-[900px]:z-50 max-[900px]:max-h-[calc(100dvh-0.75rem)] max-[900px]:overflow-y-auto max-[900px]:rounded-t-3xl max-[900px]:bg-card max-[900px]:px-5 max-[900px]:pt-6 max-[900px]:pb-6 max-[900px]:shadow-[0_-16px_48px_-12px_rgba(0,0,0,0.45)]">
        {/* ลายพื้นฝั่งขวา (จอกว้าง): วงกลมสีหลักจางๆ สองมุม กับจุดตารางจางๆ ให้การ์ดสีขาวลอยเด่น */}
        <div aria-hidden className="pointer-events-none absolute inset-0 max-[900px]:hidden">
          <div className="absolute -top-40 -right-32 size-[30rem] rounded-full bg-primary/8" />
          <div className="absolute -bottom-48 -left-36 size-[26rem] rounded-full bg-primary/6" />
          <div className="absolute inset-0 bg-[radial-gradient(color-mix(in_oklab,var(--primary)_16%,transparent)_1px,transparent_1px)] bg-size-[22px_22px] [mask-image:radial-gradient(ellipse_at_center,transparent_30%,#000_100%)]" />
        </div>
        <div className="relative flex w-full max-w-[460px] flex-col gap-4 min-[901px]:animate-[rise_0.7s_ease_0.15s_both]">
          <div className="min-[901px]:rounded-3xl min-[901px]:bg-card min-[901px]:p-9 min-[901px]:shadow-[0_24px_60px_-24px_color-mix(in_oklab,var(--primary)_45%,transparent)] min-[901px]:ring-1 min-[901px]:ring-foreground/6">
            {children}
          </div>
          {below ? <div className="max-[900px]:hidden">{below}</div> : null}
        </div>
      </section>
    </main>
  );
}
