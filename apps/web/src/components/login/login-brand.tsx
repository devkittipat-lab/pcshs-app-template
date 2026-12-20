import Image from "next/image";
import { Tag } from "@/components/ui/icons";
import { APP_NAME, CENTRAL_NAME } from "@/lib/app-info";
import { CentralStatus } from "./central-status";
import { Globe } from "./globe";

type LoginBrandProps = { version: string };

const BRAND_CLASSES = [
  "group/brand relative sticky top-0 flex h-dvh flex-col justify-between self-start overflow-hidden px-14 py-12 text-white",
  "bg-[image:radial-gradient(900px_520px_at_0%_0%,rgba(255,255,255,0.14),transparent_60%),radial-gradient(700px_500px_at_100%_100%,color-mix(in_srgb,var(--color-panel-bottom)_55%,transparent),transparent_65%),linear-gradient(160deg,var(--color-panel-top)_0%,var(--color-panel-mid)_48%,var(--color-panel-bottom)_100%)]",
  "max-[1080px]:px-9 max-[1080px]:py-10",
  "max-[900px]:relative max-[900px]:h-dvh max-[900px]:justify-start max-[900px]:px-6 max-[900px]:pt-8 max-[900px]:pb-64",
].join(" ");

/** แผงแบรนด์ฝั่งซ้ายของหน้า login (ไม่มี state จึงเป็น server component) ชื่อแอปมาจาก NEXT_PUBLIC_APP_NAME */
export function LoginBrand({ version }: LoginBrandProps) {
  return (
    // พื้นหลังมีลายเดียวคือลูกโลก (ทั้งจอกว้างและมือถือ)
    <aside className={BRAND_CLASSES}>
      <span
        className="absolute top-0 right-0 bottom-0 w-1 bg-[linear-gradient(to_bottom,transparent,var(--color-gold)_20%,var(--color-gold-soft)_50%,var(--color-gold)_80%,transparent)] opacity-85 max-[900px]:top-auto max-[900px]:left-0 max-[900px]:h-1 max-[900px]:w-auto max-[900px]:bg-[linear-gradient(90deg,transparent,var(--color-gold)_20%,var(--color-gold-soft)_50%,var(--color-gold)_80%,transparent)]"
        aria-hidden="true"
      />
      <Globe />

      {/* ส่วนที่ทับบนลูกโลกเป็น pointer-events-none เพื่อให้เมาส์ลาก/ซูมโลกทะลุไปถึง canvas ได้ ปุ่มที่ต้องกดจริงเปิดกลับด้วย pointer-events-auto */}
      <div className="pointer-events-none relative z-1 flex animate-[rise_0.7s_ease_both] items-center gap-[18px] max-[900px]:justify-center max-[900px]:gap-3">
        <Image
          src="/logo/pcshs.png"
          alt="ตราโรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย"
          width={253}
          height={384}
          priority
          className="block h-[104px] w-auto shrink-0 drop-shadow-[0_8px_16px_rgba(3,10,35,0.5)] max-[900px]:h-14"
        />
        <div>
          <div className="font-display text-[1.375rem] font-bold tracking-[0.2px] max-[900px]:text-base max-[900px]:leading-snug">โรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย</div>
          <div className="mt-0.5 text-[0.8125rem] font-medium text-gold-soft uppercase max-[900px]:hidden">
            Princess Chulabhorn Science High Schools
          </div>
        </div>
      </div>

      <div className="pointer-events-none relative z-1 max-w-[520px] animate-[rise_0.7s_ease_0.1s_both] max-[900px]:m-auto max-[900px]:text-center">
        <div className="mb-[18px] inline-flex items-center gap-2.5 text-sm font-medium tracking-[1.6px] text-gold-soft uppercase max-[900px]:hidden before:h-0.5 before:w-9 before:rounded-sm before:bg-gold before:content-['']">
          Welcome
        </div>
        <h1 className="font-display text-[clamp(2.375rem,4.2vw,3.5rem)] leading-[1.18] font-bold tracking-[-0.5px]">
          {APP_NAME}
        </h1>
        <p className="mt-[18px] text-lg leading-[1.7] font-light text-white/85 max-[900px]:hidden">
          ระบบงานในเครือโรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย
          <br />
          เข้าสู่ระบบด้วยบัญชี {CENTRAL_NAME}
        </p>
        {/* มือถือ: แสดงแค่ชื่อระบบกับแถบสถานะระบบกลาง (แถวล่างของแผงที่มีเวอร์ชัน + สถานะถูกซ่อนบนจอเล็ก) */}
        <div className="mt-4 hidden justify-center max-[900px]:flex">
          <CentralStatus />
        </div>
      </div>

      <div className="pointer-events-none relative z-1 flex animate-[rise_0.7s_ease_0.2s_both] flex-wrap items-center justify-between gap-4 text-[0.8125rem] text-white/70 max-[900px]:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-soft/45 bg-black/18 px-3.5 py-[5px] font-medium text-white">
            <Tag className="size-4" aria-hidden="true" />
            เวอร์ชัน {version}
          </span>
          <CentralStatus />
        </div>
        <span>&copy; 2026 PCSHS</span>
      </div>
    </aside>
  );
}
