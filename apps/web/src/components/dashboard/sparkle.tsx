"use client";

import { useEffect, useRef } from "react";

// จุดระยิบเปลี่ยนความสว่างช้ามาก วาด 12 เฟรมต่อวินาทีก็ดูเหมือนเดิม (วาดทุกเฟรมของจอเปลืองเครื่องโดยไม่จำเป็น)
const FRAME_MS = 1000 / 12;

// ลายจุดระยิบระยับ: จุดเรียงตารางจางๆ บางจุดสว่างขึ้นแล้วหรี่ลง จังหวะและความเร็วต่างกันไม่ซ้ำ (มีแค่จุด ไม่มีแสงเรืองหรือแฉก)
const SPACING = 22; // ระยะห่างระหว่างจุด (พิกเซล)
const JITTER = 4; // สุ่มขยับจุดออกจากตารางเล็กน้อยให้ดูเป็นธรรมชาติ
const TWINKLE_SHARE = 0.1; // สัดส่วนของจุดที่ระยิบ ที่เหลือเป็นจุดนิ่งจางๆ
const STILL_COLOR = "255, 255, 255";
const TINT_COLORS = ["255, 255, 255", "214, 232, 255", "135, 212, 255"] as const;

type Dot = { x: number; y: number; twinkle: boolean; phase: number; speed: number; tint: number };

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildDots(width: number, height: number): Dot[] {
  const rand = mulberry32(777);
  const dots: Dot[] = [];
  for (let y = SPACING / 2; y < height; y += SPACING) {
    for (let x = SPACING / 2; x < width; x += SPACING) {
      dots.push({
        x: x + (rand() - 0.5) * JITTER * 2,
        y: y + (rand() - 0.5) * JITTER * 2,
        twinkle: rand() < TWINKLE_SHARE,
        phase: rand() * Math.PI * 2,
        speed: 0.3 + rand() * 0.9, // คาบประมาณ 5-20 วินาที
        tint: Math.floor(rand() * TINT_COLORS.length),
      });
    }
  }
  return dots;
}

type SparkleProps = {
  className?: string;
  /** true = ภาพนิ่ง: วาดครั้งเดียว (และเมื่อขนาดเปลี่ยน) ไม่มีลูปแอนิเมชัน ใช้กับพื้นหลังที่อยู่บนจอตลอดเวลา เช่น โครงหน้า dashboard */
  still?: boolean;
};

export function Sparkle({ className = "block", still = false }: SparkleProps) {
  const canvas_ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvas_ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduced_motion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let dots: Dot[] = [];
    let width = 0;
    let height = 0;
    let dpr = 1;
    let raf = 0;
    let last_draw = 0;

    function ensureSize() {
      // จอ retina วาดที่ 1.5 เท่าพอ (จุดเล็กๆ มองไม่ต่างจาก 2 เท่า แต่จำนวนพิกเซลลดเกือบครึ่ง)
      const next_dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const w = canvas!.clientWidth;
      const h = canvas!.clientHeight;
      if (w === width && h === height && next_dpr === dpr && dots.length) return;
      width = w;
      height = h;
      dpr = next_dpr;
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      dots = buildDots(w, h);
    }

    function draw(now: number) {
      ensureSize();
      const seconds = reduced_motion || still ? 0 : now / 1000;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, width, height);

      // จุดนิ่งทั้งหมดรวมเป็น path เดียว
      const still_dots = new Path2D();
      for (const dot of dots) {
        if (dot.twinkle) continue;
        still_dots.moveTo(dot.x + 1.1, dot.y);
        still_dots.arc(dot.x, dot.y, 1.1, 0, Math.PI * 2);
      }
      ctx!.fillStyle = `rgba(${STILL_COLOR}, 0.14)`;
      ctx!.fill(still_dots);

      ctx!.lineCap = "round";
      for (const dot of dots) {
        if (!dot.twinkle) continue;
        // ยกกำลังสูงให้ช่วงสว่างสั้นและคมเป็นประกาย ช่วงที่เหลือเกือบดับ
        const brightness = Math.pow(0.5 + 0.5 * Math.sin(seconds * dot.speed + dot.phase), 14);
        const color = TINT_COLORS[dot.tint]!;
        const alpha = 0.14 + 0.6 * brightness;
        ctx!.fillStyle = `rgba(${color}, ${alpha.toFixed(3)})`;
        ctx!.beginPath();
        ctx!.arc(dot.x, dot.y, 1.1 + 0.7 * brightness, 0, Math.PI * 2);
        ctx!.fill();
      }
    }

    // ภาพนิ่ง: วาดเมื่อขนาดเปลี่ยนเท่านั้น (ResizeObserver เรียกครั้งแรกทันทีที่เริ่มสังเกต)
    if (still || reduced_motion) {
      const observer = new ResizeObserver(() => {
        if (canvas.clientWidth && canvas.clientHeight) draw(0);
      });
      observer.observe(canvas);
      return () => observer.disconnect();
    }

    function frame(now: number) {
      raf = window.requestAnimationFrame(frame);
      if (now - last_draw < FRAME_MS - 2) return;
      if (!canvas!.offsetParent) return; // ไม่ได้แสดงอยู่ ไม่ต้องวาด
      last_draw = now;
      draw(now);
    }

    raf = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(raf);
  }, [still]);

  return (
    <canvas
      ref={canvas_ref}
      className={`pointer-events-none absolute inset-0 z-0 size-full [-webkit-mask-image:linear-gradient(to_bottom,#000_0%,rgba(0,0,0,0.5)_100%)] [mask-image:linear-gradient(to_bottom,#000_0%,rgba(0,0,0,0.5)_100%)] ${className}`}
      aria-hidden="true"
    />
  );
}
