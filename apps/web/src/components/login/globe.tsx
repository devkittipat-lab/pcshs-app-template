"use client";

import { useEffect, useRef } from "react";

type GlobeNode = { name: string; lon: number; lat: number; hub: boolean };
type GlobeData = {
  unit: number;
  world: number[];
  thai: number[];
  thai_lit: number[];
  nodes: GlobeNode[];
};
type Arc = { dirs: Float32Array; radii: Float32Array };

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const FOCUS = { lon: 101, lat: 13.2, zoom: 14 };
// เริ่มต้นซูมอยู่ที่ประเทศไทย (ดับเบิลคลิกเพื่อสลับกับมุมมองทั้งโลก)
const ARC_SAMPLES = 48;
const PULSE_SECONDS = 1.8; // ระยะเวลาที่ปลายทางสว่างแล้วดับ
const NEIGHBOR_RINGS = 1.5; // รัศมีจุดรอบปลายทางที่สว่างตาม เป็นเท่าของระยะห่างระหว่างจุด (~1 จุดโดยรอบ)
const NODE_TOP_RADIUS = 1.005;
// โอกาสที่แพ็กเก็ตซึ่งวิ่งถึง hub จะกระจายต่อไปตามเส้นย่อยของ hub นั้น
const HUB_SPREAD_CHANCE = 0.75;
// แพ็กเก็ตเส้นทางยาว (วิ่งผ่านหลาย hub เช่น เชียงราย -> สตูล) ปล่อยห่างกันแบบสุ่ม ROUTE_GAP_MIN ถึง MIN+RANGE วินาที
const ROUTE_GAP_MIN = 4;
const ROUTE_GAP_RANGE = 8;
// สีจุดเชื่อมต่อของแต่ละจังหวัด ตามสีเน้นของธีม (--theme-accent) ผสมขาวให้อ่อนลงเหมือน gold-soft
const FALLBACK_ACCENT_RGB = "222, 226, 234";
const ACCENT_MIX_WHITE = 0.55;

function readAccentRgb(): string {
  const hex = getComputedStyle(document.documentElement).getPropertyValue("--theme-accent").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return FALLBACK_ACCENT_RGB;
  const channels = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16);
    return Math.round(value * (1 - ACCENT_MIX_WHITE) + 255 * ACCENT_MIX_WHITE);
  });
  return channels.join(", ");
}
// เมืองปลายทางของเส้นข้ามทวีป (แสดงตอนซูมออก) เชื่อมจาก hub ทั้ง 4 แบบหมุนเวียน
const WORLD_CITIES: Array<{ lon: number; lat: number }> = [
  { lon: 103.82, lat: 1.35 }, // สิงคโปร์
  { lon: 139.69, lat: 35.68 }, // โตเกียว
  { lon: 151.21, lat: -33.87 }, // ซิดนีย์
  { lon: 55.27, lat: 25.2 }, // ดูไบ
  { lon: -0.13, lat: 51.51 }, // ลอนดอน
  { lon: -122.42, lat: 37.77 }, // ซานฟรานซิสโก
  { lon: -46.63, lat: -23.55 }, // เซาเปาลู
  { lon: 28.05, lat: -26.2 }, // โจฮันเนสเบิร์ก
  { lon: 72.88, lat: 19.08 }, // มุมไบ
  { lon: 8.68, lat: 50.11 }, // แฟรงก์เฟิร์ต
  { lon: -74.0, lat: 40.71 }, // นิวยอร์ก
  { lon: 114.17, lat: 22.32 }, // ฮ่องกง
];
// ซูมต่ำกว่านี้ = มุมมองโลก (เส้นข้ามทวีป) ; สูงกว่านี้ = มุมมองประเทศไทย (เส้นระหว่างจังหวัด)
const WORLD_VIEW_ZOOM = 2.5;
const THAILAND_VIEW_ZOOM = 6;
const NETWORK_COLOR = "135, 212, 255"; // สีเส้นโครงข่าย (ฟ้า)

function toUnit(lon: number, lat: number): [number, number, number] {
  const phi = lat * DEG;
  const lam = lon * DEG;
  return [Math.cos(phi) * Math.cos(lam), Math.cos(phi) * Math.sin(lam), Math.sin(phi)];
}

function toVectors(flat: number[], unit: number): Float32Array {
  const out = new Float32Array((flat.length / 2) * 3);
  for (let i = 0; i < flat.length / 2; i++) {
    const [x, y, z] = toUnit(flat[i * 2]! * unit, flat[i * 2 + 1]! * unit);
    out[i * 3] = x;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = z;
  }
  return out;
}

function normalize(v: [number, number, number]): [number, number, number] {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
}

function cross(a: [number, number, number], b: [number, number, number]): [number, number, number] {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/** เส้นโค้งระหว่างสองจังหวัด: วงใหญ่บนผิวโลก โก่งออกด้านข้าง และยกสูงเหนือผิว */
function buildArc(a: [number, number, number], b: [number, number, number], side: number, network = false): Arc {
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const omega = Math.acos(dot);
  const sin_omega = Math.sin(omega) || 1;
  const mid = normalize([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
  const east = normalize(cross([0, 0, 1], mid));
  const lateral = side * omega * (network ? 0.12 : 0.55);
  const height = network ? Math.min(0.14, omega * 0.45 + 0.008) : omega * 1.6 + 0.004;

  const dirs = new Float32Array((ARC_SAMPLES + 1) * 3);
  const radii = new Float32Array(ARC_SAMPLES + 1);
  for (let i = 0; i <= ARC_SAMPLES; i++) {
    const t = i / ARC_SAMPLES;
    const w_a = Math.sin((1 - t) * omega) / sin_omega;
    const w_b = Math.sin(t * omega) / sin_omega;
    const bend = lateral * Math.sin(Math.PI * t);
    const v = normalize([
      a[0] * w_a + b[0] * w_b + east[0] * bend,
      a[1] * w_a + b[1] * w_b + east[1] * bend,
      a[2] * w_a + b[2] * w_b + east[2] * bend,
    ]);
    dirs[i * 3] = v[0];
    dirs[i * 3 + 1] = v[1];
    dirs[i * 3 + 2] = v[2];
    radii[i] = NODE_TOP_RADIUS + height * 4 * t * (1 - t);
  }
  return { dirs, radii };
}

function shortestAngle(delta: number): number {
  return ((((delta + 180) % 360) + 360) % 360) - 180;
}

export function Globe() {
  const canvas_ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvas_ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduced_motion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // ขนาดเดียวกับ breakpoint max-[900px] ของ Tailwind ในหน้า login
    const mobile_query = window.matchMedia("(max-width: 900px)");
    let is_mobile = mobile_query.matches;
    const onMobileChange = () => {
      is_mobile = mobile_query.matches;
    };
    mobile_query.addEventListener("change", onMobileChange);

    // ตามสีเน้นของธีม: อ่านใหม่เมื่อ <html> เปลี่ยน style (ตัวสลับธีมตั้ง --theme-accent ที่นั่น)
    let gold = readAccentRgb();
    const accent_observer = new MutationObserver(() => {
      gold = readAccentRgb();
    });
    accent_observer.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });

    const view = { lon: FOCUS.lon, lat: FOCUS.lat, zoom: FOCUS.zoom };
    let zoom_target = FOCUS.zoom;
    let focus = true;
    let drag: { x: number; y: number } | null = null;
    let velocity_lon = 0;
    let velocity_lat = 0;

    let world: Float32Array | null = null;
    let thai: Float32Array | null = null;
    let thai_lit: Float32Array | null = null;
    let nodes: Array<GlobeNode & { dir: [number, number, number] }> = [];
    let arcs: Arc[] = [];
    let network_arcs: Arc[] = [];
    let arc_ends: Array<[number, number]> = []; // ดัชนี hub ที่เป็นต้นและปลายของแต่ละเส้นระหว่าง hub
    let network_hub: number[] = []; // ดัชนี hub เจ้าของเส้นย่อยแต่ละเส้น (hub ที่ใกล้จังหวัดนั้นที่สุด)
    let arc_lanes: Lane[] = [];
    let network_lanes: typeof arc_lanes = [];
    let world_arcs: Arc[] = [];
    let world_lanes: typeof arc_lanes = [];
    let world_two_way: boolean[] = []; // เส้นระหว่างเมืองวิ่งได้สองทิศ ส่วนเส้นจาก hub วิ่งทางเดียว
    let city_dirs: Array<[number, number, number]> = [];
    let next_route_at = 0; // เวลา (วินาที) ที่จะปล่อยแพ็กเก็ตเส้นทางยาวครั้งถัดไป
    let fetch_started = false;
    let dot_unit = 1; // ระยะห่างระหว่างจุดบนแผนที่ (องศา) ใช้หาจุดรอบปลายทางที่ต้องสว่างขึ้น
    // ปลายทางที่แพ็กเก็ตเพิ่งวิ่งถึง: จุดนั้นและจุดรอบๆ สว่างขึ้นแล้วค่อยๆ ดับ
    // scale = ความแรง, duration = ระยะเวลา (วินาที), rings = รัศมีจุดรอบปลายทางที่สว่างตาม (เท่าของระยะห่างจุด)
    type Pulse = {
      dir: [number, number, number];
      born: number;
      scale: number;
      duration: number;
      rings: number;
    };
    const pulses: Pulse[] = [];

    let width = 0;
    let height = 0;
    let dpr = 1;
    let raf = 0;
    let last_time = performance.now();

    // ค่าหมุนของมุมมองในแต่ละเฟรม
    let c0 = 1, s0 = 0, cp = 1, sp = 0;
    const out = { x: 0, y: 0, depth: 0 };
    function toView(x: number, y: number, z: number) {
      const x1 = x * c0 + y * s0;
      const y1 = -x * s0 + y * c0;
      out.x = y1;
      out.y = -x1 * sp + z * cp;
      out.depth = x1 * cp + z * sp;
    }

    function layout() {
      // มือถือ (แผงแบรนด์เต็มจอ): แผนที่ใหญ่ขึ้น เลื่อนขึ้นเหนือ card ด้านล่าง และอยู่กลางจอ ไม่ให้ขอบขวาของไทยถูกตัด
      const R = Math.min(width, height) * (is_mobile ? 0.36 : 0.26);
      return { R, cx: width * (is_mobile ? 0.56 : 0.64), cy: height * (is_mobile ? 0.45 : 0.5) };
    }

    function ensureSize() {
      // จอ retina วาดที่ 1.5 เท่า: จำนวนพิกเซลลดเกือบครึ่งเทียบกับ 2 เท่า
      const next_dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const w = canvas!.clientWidth;
      const h = canvas!.clientHeight;
      if (w === width && h === height && next_dpr === dpr) return;
      width = w;
      height = h;
      dpr = next_dpr;
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
    }

    function loadData() {
      if (fetch_started) return;
      fetch_started = true;
      fetch("/globe-dots.json")
        .then((response) => response.json() as Promise<GlobeData>)
        .then((data) => {
          dot_unit = data.unit;
          world = toVectors(data.world, data.unit);
          thai = toVectors(data.thai, data.unit);
          thai_lit = toVectors(data.thai_lit, data.unit);
          nodes = data.nodes.map((node) => ({ ...node, dir: toUnit(node.lon, node.lat) }));
          // hub เชื่อมถึงกันทุกคู่ (เส้นสีทอง) และจังหวัดอื่นเชื่อมเข้า hub ที่ใกล้ที่สุด (เส้นสีขาว)
          const hubs = nodes.filter((node) => node.hub);
          arcs = [];
          arc_ends = [];
          hubs.forEach((a, i) => {
            hubs.slice(i + 1).forEach((b, j) => {
              arcs.push(buildArc(a.dir, b.dir, (i + j) % 2 ? 1 : -1, true));
              arc_ends.push([i, i + 1 + j]);
            });
          });
          network_hub = [];
          network_arcs = nodes
            .filter((node) => !node.hub)
            .map((node, index) => {
              const nearest = hubs.reduce((best, hub) => {
                const d = (n: typeof node) => n.dir[0] * node.dir[0] + n.dir[1] * node.dir[1] + n.dir[2] * node.dir[2];
                return d(hub) > d(best) ? hub : best;
              }, hubs[0]!);
              network_hub.push(hubs.indexOf(nearest));
              return buildArc(nearest.dir, node.dir, index % 2 ? 1 : -1, true);
            });
          city_dirs = WORLD_CITIES.map((city) => toUnit(city.lon, city.lat));
          world_arcs = city_dirs.map((dir, index) =>
            buildArc(hubs[index % hubs.length]!.dir, dir, index % 2 ? 1 : -1, true),
          );
          world_two_way = world_arcs.map(() => false);
          // เมืองเชื่อมถึงกันเองกับเมืองที่ใกล้ที่สุด 2 เมือง ให้เป็นโครงข่ายใยแมงมุมทั้งโลก
          const city_links = new Set<string>();
          city_dirs.forEach((a, i) => {
            city_dirs
              .map((b, j) => ({ j, closeness: a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }))
              .filter((other) => other.j !== i)
              .sort((x, y) => y.closeness - x.closeness)
              .slice(0, 2)
              .forEach(({ j }) => {
                const key = i < j ? `${i}-${j}` : `${j}-${i}`;
                if (city_links.has(key)) return;
                city_links.add(key);
                world_arcs.push(buildArc(a, city_dirs[j]!, (i + j) % 2 ? 1 : -1, true));
                world_two_way.push(true);
              });
          });
          world_lanes = world_arcs.map(() => newLane());
          arc_lanes = arcs.map(() => newLane());
          network_lanes = network_arcs.map(() => newLane());
        })
        .catch(() => {
          // โหลดข้อมูลไม่ได้ก็วาดแค่ตัวลูกโลก
        });
    }

    function drawDots(vectors: Float32Array, color: string, base_alpha: number, dot_radius: number) {
      const { R, cx, cy } = layout();
      const rz = R * view.zoom;
      const buckets = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
      for (let i = 0; i < vectors.length; i += 3) {
        toView(vectors[i]!, vectors[i + 1]!, vectors[i + 2]!);
        if (out.depth <= 0) continue;
        const sx = cx + out.x * rz;
        const sy = cy - out.y * rz;
        if (sx < -10 || sx > width + 10 || sy < -10 || sy > height + 10) continue;
        const r = dot_radius * (0.5 + 0.5 * out.depth);
        const path = buckets[Math.min(3, Math.floor(out.depth * 4))]!;
        path.moveTo(sx + r, sy);
        path.arc(sx, sy, r, 0, TAU);
      }
      buckets.forEach((path, index) => {
        ctx!.fillStyle = `rgba(${color}, ${(base_alpha * (0.35 + 0.65 * ((index + 1) / 4))).toFixed(3)})`;
        ctx!.fill(path);
      });
    }

    function drawLine(points: Array<[number, number] | null>) {
      let open = false;
      ctx!.beginPath();
      for (const p of points) {
        if (!p) { open = false; continue; }
        if (open) ctx!.lineTo(p[0], p[1]);
        else { ctx!.moveTo(p[0], p[1]); open = true; }
      }
      ctx!.stroke();
    }

    function graticule() {
      const { R, cx, cy } = layout();
      const rz = R * view.zoom;
      ctx!.lineWidth = 1;
      ctx!.strokeStyle = "rgba(255,255,255,0.07)";
      const sample = (lon: number, lat: number): [number, number] | null => {
        const [x, y, z] = toUnit(lon, lat);
        toView(x, y, z);
        return out.depth > 0 ? [cx + out.x * rz, cy - out.y * rz] : null;
      };
      for (let lon = -180; lon < 180; lon += 30) {
        const points: Array<[number, number] | null> = [];
        for (let lat = -90; lat <= 90; lat += 4) points.push(sample(lon, lat));
        drawLine(points);
      }
      for (let lat = -60; lat <= 60; lat += 30) {
        const points: Array<[number, number] | null> = [];
        for (let lon = -180; lon <= 180; lon += 4) points.push(sample(lon, lat));
        drawLine(points);
      }
    }

    /** ตำแหน่งบนหน้าจอของจุดที่ยกสูง (ซ่อนถ้าอยู่หลังลูกโลก) */
    function screenOf(dx: number, dy: number, dz: number, radius: number): [number, number] | null {
      const { R, cx, cy } = layout();
      const rz = R * view.zoom;
      toView(dx, dy, dz);
      const px = out.x * radius;
      const py = out.y * radius;
      const pz = out.depth * radius;
      if (pz <= 0 && px * px + py * py < 1) return null;
      return [cx + px * rz, cy - py * rz];
    }

    function arcPoint(arc: Arc, t: number): [number, number] | null {
      const f = Math.min(ARC_SAMPLES, Math.max(0, t * ARC_SAMPLES));
      const i = Math.min(ARC_SAMPLES - 1, Math.floor(f));
      const a = screenOf(arc.dirs[i * 3]!, arc.dirs[i * 3 + 1]!, arc.dirs[i * 3 + 2]!, arc.radii[i]!);
      const b = screenOf(arc.dirs[i * 3 + 3]!, arc.dirs[i * 3 + 4]!, arc.dirs[i * 3 + 5]!, arc.radii[i + 1]!);
      if (!a || !b) return null;
      const k = f - i;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    }

    // แพ็กเก็ตวิ่งแบบสุ่ม: แต่ละเส้นปล่อยแพ็กเก็ตตามเวลาสุ่ม ความเร็วสุ่ม (เร็วบ้างช้าบ้าง)
    // บางครั้งปล่อยเป็นคู่ ไม่เป็นรอบตายตัว
    // route = เส้นทางที่เหลือของแพ็กเก็ตที่วิ่งผ่านหลายเส้น (เช่น จังหวัดต้นทาง -> hub -> hub -> จังหวัดปลายทาง)
    // พอถึงปลายเส้นปัจจุบันจะต่อออกไปเส้นถัดไปทันที
    type RouteStep = { lane: Lane; dir: 1 | -1; speed: number };
    type Packet = { t: number; speed: number; dir: 1 | -1; arrived: boolean; route?: RouteStep[] };
    type Lane = { packets: Packet[]; next_at: number };
    const newLane = (): Lane => ({ packets: [], next_at: 0.5 + Math.random() * 20 });

    function launchPacket(lane: Lane, two_way: boolean) {
      const duration = 0.4 + Math.pow(Math.random(), 1.3) * 2.4; // 0.4-2.8 วินาที (เร็วสุด 0.4 วินาทีต่อเส้น เดิม 0.7)
      const dir: 1 | -1 = two_way && Math.random() < 0.5 ? -1 : 1;
      lane.packets.push({ t: dir > 0 ? 0 : 1, speed: 1 / duration, dir, arrived: false });
    }

    /** แพ็กเก็ตที่วิ่งถึง hub บางดวงกระจายต่อไปตามเส้นย่อยทุกเส้นของ hub นั้น (วิ่งจาก hub ไปจังหวัด) */
    function spreadFromHub(hub_index: number | undefined) {
      if (hub_index === undefined || Math.random() > HUB_SPREAD_CHANCE) return;
      network_hub.forEach((owner, index) => {
        const lane = network_lanes[index];
        if (owner === hub_index && lane) launchPacket(lane, false);
      });
    }

    /**
     * ปล่อยแพ็กเก็ตที่วิ่งผ่านหลาย hub: จังหวัดต้นทาง -> hub ของมัน -> (บางครั้งแวะ hub กลาง) -> hub ปลายทาง -> จังหวัดปลายทาง
     * เช่น เชียงราย ไป สตูล คืน true ถ้าปล่อยได้ (ข้อมูลโหลดเสร็จแล้ว)
     */
    function launchRoute(): boolean {
      const hub_count = arc_ends.reduce((max, ends) => Math.max(max, ends[0] + 1, ends[1] + 1), 0);
      if (network_arcs.length < 2 || hub_count < 2) return false;

      const from = Math.floor(Math.random() * network_arcs.length);
      const candidates = network_hub.flatMap((owner, index) => (owner !== network_hub[from] ? [index] : []));
      const to = candidates[Math.floor(Math.random() * candidates.length)];
      const first_hub = network_hub[from];
      const last_hub = to === undefined ? undefined : network_hub[to];
      if (to === undefined || first_hub === undefined || last_hub === undefined) return false;

      const hub_path = [first_hub];
      if (hub_count > 2 && Math.random() < 0.5) {
        const others = Array.from({ length: hub_count }, (_, hub) => hub).filter((hub) => hub !== first_hub && hub !== last_hub);
        hub_path.push(others[Math.floor(Math.random() * others.length)]!);
      }
      hub_path.push(last_hub);

      const speed = 1 / (0.5 + Math.random() * 0.8);
      const steps: RouteStep[] = [];
      const from_lane = network_lanes[from];
      if (!from_lane) return false;
      steps.push({ lane: from_lane, dir: -1, speed }); // จังหวัด -> hub (เส้นย่อยลากจาก hub ไปจังหวัด จึงวิ่งย้อน)
      for (let i = 0; i + 1 < hub_path.length; i++) {
        const a = hub_path[i]!;
        const b = hub_path[i + 1]!;
        const index = arc_ends.findIndex((ends) => (ends[0] === a && ends[1] === b) || (ends[0] === b && ends[1] === a));
        const lane = arc_lanes[index];
        if (!lane) return false;
        steps.push({ lane, dir: arc_ends[index]![0] === a ? 1 : -1, speed });
      }
      const to_lane = network_lanes[to];
      if (!to_lane) return false;
      steps.push({ lane: to_lane, dir: 1, speed });

      const [start, ...rest] = steps;
      start!.lane.packets.push({
        t: start!.dir > 0 ? 0 : 1,
        speed: start!.speed,
        dir: start!.dir,
        arrived: false,
        route: rest,
      });
      return true;
    }

    function stepLane(
      lane: Lane,
      arc: Arc,
      dt: number,
      seconds: number,
      two_way: boolean,
      gap_scale = 1,
      on_arrive?: (at_end: boolean) => void,
    ) {
      if (reduced_motion) return;
      for (const packet of lane.packets) {
        packet.t += packet.dir * packet.speed * dt;
        // ถึงปลายทางครั้งแรก (ขาไปปลายเส้น หรือขากลับต้นเส้น) -> ปล่อยแสงที่ปลายทาง
        if (!packet.arrived && (packet.dir > 0 ? packet.t >= 1 : packet.t <= 0)) {
          packet.arrived = true;
          on_arrive?.(packet.dir > 0);
          const [next_step, ...rest_route] = packet.route ?? [];
          if (next_step) {
            next_step.lane.packets.push({
              t: next_step.dir > 0 ? 0 : 1,
              speed: next_step.speed,
              dir: next_step.dir,
              arrived: false,
              route: rest_route,
            });
          }
          const end = packet.dir > 0 ? ARC_SAMPLES : 0;
          pulses.push({
            dir: [arc.dirs[end * 3]!, arc.dirs[end * 3 + 1]!, arc.dirs[end * 3 + 2]!],
            born: seconds,
            scale: 1,
            duration: PULSE_SECONDS,
            rings: NEIGHBOR_RINGS,
          });
        }
      }
      lane.packets = lane.packets.filter((packet) => packet.t >= -0.05 && packet.t <= 1.05);
      if (seconds < lane.next_at) return;
      launchPacket(lane, two_way);
      if (Math.random() < 0.05) launchPacket(lane, two_way); // บางครั้งปล่อยคู่ (ความเร็วต่างกันจึงเหลื่อมกันเอง)
      lane.next_at = seconds + (12 + Math.random() * 55) * gap_scale; // เว้นช่วงสุ่ม 12-67 วินาทีต่อเส้น (ทั้งแผนที่เลยวิ่งทีละไม่กี่ดวง)
    }

    function drawPacket(arc: Arc, packet: Packet, heavy: boolean) {
      const t = Math.min(1, Math.max(0, packet.t));
      const head = arcPoint(arc, t);
      if (!head) return;
      // ค่อยๆ โผล่ตอนออกตัวและจางตอนถึงปลายทาง ; ตัวที่เร็วมีหางยาวกว่า
      const edge = Math.min(1, Math.min(t, 1 - t) * 10);
      const step = 0.012 + packet.speed * 0.022;
      const count = heavy ? 9 : 12;
      let previous = head;
      for (let k = 1; k <= count; k++) {
        const tail = arcPoint(arc, Math.min(1, Math.max(0, t - packet.dir * k * step)));
        if (!tail) break;
        const fade = (1 - k / (count + 1)) * edge;
        if (heavy) {
          ctx!.lineWidth = 6.5 * fade;
          ctx!.strokeStyle = `rgba(${NETWORK_COLOR}, ${(0.4 * fade).toFixed(3)})`;
          ctx!.beginPath(); ctx!.moveTo(previous[0], previous[1]); ctx!.lineTo(tail[0], tail[1]); ctx!.stroke();
        }
        ctx!.lineWidth = (heavy ? 2.6 : 2.4) * fade;
        ctx!.strokeStyle = `rgba(255, 255, 255, ${(0.95 * fade).toFixed(3)})`;
        ctx!.beginPath(); ctx!.moveTo(previous[0], previous[1]); ctx!.lineTo(tail[0], tail[1]); ctx!.stroke();
        previous = tail;
      }
      ctx!.fillStyle = `rgba(255, 255, 255, ${edge.toFixed(3)})`;
      ctx!.beginPath(); ctx!.arc(head[0], head[1], heavy ? 2.6 : 1.9, 0, TAU); ctx!.fill();
    }
    function arcLine(arc: Arc): Array<[number, number] | null> {
      const line: Array<[number, number] | null> = [];
      for (let i = 0; i <= ARC_SAMPLES; i++) {
        line.push(screenOf(arc.dirs[i * 3]!, arc.dirs[i * 3 + 1]!, arc.dirs[i * 3 + 2]!, arc.radii[i]!));
      }
      return line;
    }

    /** เส้นเข้าแต่ละจังหวัด (จาก hub ที่ใกล้ที่สุด): แพ็กเก็ตวิ่งได้ทั้งสองทิศ (hub ไปจังหวัด และจังหวัดมาหา hub) */
    function drawNetworkArcs(seconds: number, dt: number) {
      ctx!.lineCap = "round";
      ctx!.lineJoin = "round";
      network_arcs.forEach((arc, index) => {
        ctx!.lineWidth = 1;
        ctx!.strokeStyle = `rgba(${NETWORK_COLOR}, 0.6)`;
        drawLine(arcLine(arc));
        const lane = network_lanes[index];
        if (!lane) return;
        stepLane(lane, arc, dt, seconds, true);
        lane.packets.forEach((packet) => drawPacket(arc, packet, false));
      });
    }

    /** เส้นข้ามทวีปจาก hub ไปเมืองใหญ่ทั่วโลก (มุมมองซูมออก): แพ็กเก็ตวิ่งทางเดียวจาก hub */
    function drawWorldArcs(seconds: number, dt: number) {
      ctx!.lineCap = "round";
      ctx!.lineJoin = "round";
      world_arcs.forEach((arc, index) => {
        ctx!.lineWidth = 1;
        ctx!.strokeStyle = `rgba(${NETWORK_COLOR}, 0.6)`;
        drawLine(arcLine(arc));
        const lane = world_lanes[index];
        if (!lane) return;
        stepLane(lane, arc, dt, seconds, world_two_way[index] ?? false, 0.9);
        lane.packets.forEach((packet) => drawPacket(arc, packet, false));
      });
      // จุดเรืองแสงที่เมืองปลายทาง
      city_dirs.forEach((dir) => {
        const p = screenOf(dir[0], dir[1], dir[2], 1);
        if (!p) return;
        const glow = ctx!.createRadialGradient(p[0], p[1], 0, p[0], p[1], 6);
        glow.addColorStop(0, `rgba(${NETWORK_COLOR}, 0.85)`);
        glow.addColorStop(1, `rgba(${NETWORK_COLOR}, 0)`);
        ctx!.fillStyle = glow;
        ctx!.beginPath(); ctx!.arc(p[0], p[1], 6, 0, TAU); ctx!.fill();
        ctx!.fillStyle = "#fff";
        ctx!.beginPath(); ctx!.arc(p[0], p[1], 1.4, 0, TAU); ctx!.fill();
      });
    }

    /** เส้นระหว่าง hub: แพ็กเก็ตวิ่งได้ทั้งสองทิศทาง */
    function drawArcs(seconds: number, dt: number) {
      ctx!.lineCap = "round";
      ctx!.lineJoin = "round";
      arcs.forEach((arc, index) => {
        const line = arcLine(arc);
        ctx!.lineWidth = 6;
        ctx!.strokeStyle = `rgba(${NETWORK_COLOR}, 0.12)`;
        drawLine(line);
        ctx!.lineWidth = 1.4;
        ctx!.strokeStyle = `rgba(${NETWORK_COLOR}, 0.65)`;
        drawLine(line);
        const lane = arc_lanes[index];
        if (!lane) return;
        stepLane(lane, arc, dt, seconds, true, 1, (at_end) => spreadFromHub(arc_ends[index]?.[at_end ? 1 : 0]));
        lane.packets.forEach((packet) => drawPacket(arc, packet, true));
      });
    }

    /** จุดเชื่อมต่อของแต่ละจังหวัด: จังหวัดละหนึ่งจุดสีทอง นิ่ง ไม่มี flare */
    function drawNodes(domestic: number) {
      nodes.forEach((node) => {
        const p = screenOf(node.dir[0], node.dir[1], node.dir[2], NODE_TOP_RADIUS);
        if (!p) return;
        // ซูมออก: เหลือแค่ hub 4 จุด จังหวัดอื่นจางหาย
        ctx!.globalAlpha = node.hub ? 1 : domestic;
        if (ctx!.globalAlpha < 0.01) return;
        const glow_r = 7;
        const glow = ctx!.createRadialGradient(p[0], p[1], 0, p[0], p[1], glow_r);
        glow.addColorStop(0, `rgba(${gold}, 1)`);
        glow.addColorStop(1, `rgba(${gold}, 0)`);
        ctx!.fillStyle = glow;
        ctx!.beginPath(); ctx!.arc(p[0], p[1], glow_r, 0, TAU); ctx!.fill();
        ctx!.fillStyle = `rgb(${gold})`;
        ctx!.beginPath(); ctx!.arc(p[0], p[1], 2.3, 0, TAU); ctx!.fill();
      });
      ctx!.globalAlpha = 1;
    }
    /** แสงที่ปลายทางเมื่อแพ็กเก็ตวิ่งถึง: จุดปลายทางและจุดรอบๆ ในระยะ ~1 จุด สว่างวาบขึ้นแล้วค่อยๆ ดับ */
    function drawPulses(seconds: number) {
      for (let i = pulses.length - 1; i >= 0; i--) {
        if (seconds - pulses[i]!.born > pulses[i]!.duration) pulses.splice(i, 1);
      }
      if (pulses.length === 0) return;

      const { R, cx, cy } = layout();
      const rz = R * view.zoom;
      const world_radius = Math.min(1.5, Math.max(0.5, rz * 0.0026));
      const thai_radius = Math.min(1.4, Math.max(0.45, rz * 0.0011));

      for (const pulse of pulses) {
        const age = (seconds - pulse.born) / pulse.duration;
        // สว่างขึ้นเร็วแล้วดับช้าลง
        const intensity = Math.min(1, age / 0.08) * Math.pow(1 - age, 1.6) * pulse.scale;
        if (intensity <= 0.01) continue;
        const reach_angle = dot_unit * pulse.rings * DEG;
        const reach_cos = Math.cos(reach_angle);
        const [px, py, pz] = pulse.dir;
        toView(px, py, pz);
        if (out.depth <= 0) continue; // อยู่หลังลูกโลก

        const glow_point = screenOf(px, py, pz, NODE_TOP_RADIUS);
        if (glow_point) {
          const glow_r = 18;
          const glow = ctx!.createRadialGradient(glow_point[0], glow_point[1], 0, glow_point[0], glow_point[1], glow_r);
          glow.addColorStop(0, `rgba(255, 255, 255, ${(0.55 * intensity).toFixed(3)})`);
          glow.addColorStop(1, "rgba(255, 255, 255, 0)");
          ctx!.fillStyle = glow;
          ctx!.beginPath(); ctx!.arc(glow_point[0], glow_point[1], glow_r, 0, TAU); ctx!.fill();
        }

        const layers: Array<[Float32Array | null, number]> = [
          [world, world_radius],
          [thai, thai_radius],
          [thai_lit, thai_radius],
        ];
        for (const [vectors, base_radius] of layers) {
          if (!vectors) continue;
          for (let k = 0; k < vectors.length; k += 3) {
            const dot = vectors[k]! * px + vectors[k + 1]! * py + vectors[k + 2]! * pz;
            if (dot < reach_cos) continue;
            toView(vectors[k]!, vectors[k + 1]!, vectors[k + 2]!);
            if (out.depth <= 0) continue;
            const sx = cx + out.x * rz;
            const sy = cy - out.y * rz;
            // ยิ่งใกล้ปลายทางยิ่งสว่าง (จุดปลายทางเองสว่างที่สุด)
            const closeness = 1 - Math.acos(Math.min(1, dot)) / reach_angle;
            const strength = intensity * (0.35 + 0.65 * closeness);
            ctx!.fillStyle = `rgba(255, 255, 255, ${strength.toFixed(3)})`;
            ctx!.beginPath();
            ctx!.arc(sx, sy, base_radius * (1 + 0.9 * strength), 0, TAU);
            ctx!.fill();
          }
        }
      }
    }

    function frame(now: number) {
      raf = window.requestAnimationFrame(frame);
      // หมุนเองวาด 30 เฟรมต่อวินาทีพอ (ลดงานของเครื่องลงครึ่งหนึ่งขึ้นไป) ระหว่างผู้ใช้ลากโลกวาดเต็มอัตราของจอให้ลื่นมือ
      if (!drag && now - last_time < 31) return;
      const dt = Math.min(0.05, (now - last_time) / 1000);
      last_time = now;
      if (!canvas!.offsetParent) return; // ไม่ได้แสดงอยู่ ไม่ต้องวาด
      // มือถือที่ sheet เปิดอยู่: โลกถูกบังด้วยฉากมืด หยุดวาดชั่วคราวเพื่อให้ sheet เลื่อนลื่น (ภาพสุดท้ายค้างไว้ แล้ววาดต่อเมื่อปิด sheet)
      if (is_mobile && canvas!.closest("main")?.getAttribute("data-sheet-open") === "true") return;

      ensureSize();
      loadData();

      // ปรับมุมมอง
      const k = 1 - Math.exp(-dt * 4);
      view.zoom += (zoom_target - view.zoom) * k;
      if (focus) {
        view.lon += shortestAngle(FOCUS.lon - view.lon) * k;
        view.lat += (FOCUS.lat - view.lat) * k;
      } else if (!drag) {
        view.lon += velocity_lon;
        view.lat = Math.max(-85, Math.min(85, view.lat + velocity_lat));
        velocity_lon *= 0.94;
        velocity_lat *= 0.94;
      }
      view.lon = shortestAngle(view.lon);

      c0 = Math.cos(view.lon * DEG);
      s0 = Math.sin(view.lon * DEG);
      cp = Math.cos(view.lat * DEG);
      sp = Math.sin(view.lat * DEG);

      const { R, cx, cy } = layout();
      const rz = R * view.zoom;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, width, height);

      // ไม่ถมสีตัวลูกโลก ให้เห็นพื้นหลังไล่สีของแผงเหมือนลายอื่น เหลือแค่เส้นขอบบางๆ
      ctx!.lineWidth = 1.2;
      ctx!.strokeStyle = "rgba(255,255,255,0.18)";
      ctx!.beginPath(); ctx!.arc(cx, cy, rz, 0, TAU); ctx!.stroke();

      graticule();
      const seconds = now / 1000;
      if (world) drawDots(world, "255,255,255", 0.6,Math.min(1.5, Math.max(0.5, R * view.zoom * 0.0026)));
      if (thai) drawDots(thai, "214, 232, 255", 0.58, Math.min(1.4, Math.max(0.45, rz * 0.0011)));
      if (thai_lit) drawDots(thai_lit, "214, 232, 255", 0.58, Math.min(1.4, Math.max(0.45, rz * 0.0011)));
      drawPulses(seconds);
      // ผสมสองมุมมองตามระดับซูม: domestic 1 = เส้นในประเทศ, 0 = เส้นข้ามทวีป
      const blend = Math.min(1, Math.max(0, (view.zoom - WORLD_VIEW_ZOOM) / (THAILAND_VIEW_ZOOM - WORLD_VIEW_ZOOM)));
      const domestic = blend * blend * (3 - 2 * blend);
      if (domestic > 0.5 && !reduced_motion && seconds >= next_route_at && launchRoute()) {
        next_route_at = seconds + ROUTE_GAP_MIN + Math.random() * ROUTE_GAP_RANGE;
      }
      if (domestic > 0.01) {
        ctx!.globalAlpha = domestic;
        drawNetworkArcs(seconds, dt);
        drawArcs(seconds, dt);
        ctx!.globalAlpha = 1;
      }
      if (domestic < 0.99) {
        ctx!.globalAlpha = 1 - domestic;
        drawWorldArcs(seconds, dt);
        ctx!.globalAlpha = 1;
      }
      drawNodes(domestic);
    }

    function onPointerDown(event: PointerEvent) {
      drag = { x: event.clientX, y: event.clientY };
      focus = false;
      velocity_lon = 0;
      velocity_lat = 0;
      canvas!.setPointerCapture(event.pointerId);
      canvas!.style.cursor = "grabbing";
    }
    function onPointerMove(event: PointerEvent) {
      if (!drag) return;
      const { R } = layout();
      const per_px = 1 / (R * view.zoom * DEG);
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag = { x: event.clientX, y: event.clientY };
      velocity_lon = -dx * per_px;
      velocity_lat = dy * per_px;
      view.lon -= dx * per_px;
      view.lat = Math.max(-85, Math.min(85, view.lat + dy * per_px));
    }
    function onPointerUp(event: PointerEvent) {
      drag = null;
      if (canvas!.hasPointerCapture(event.pointerId)) canvas!.releasePointerCapture(event.pointerId);
      canvas!.style.cursor = "grab";
    }
    function onWheel(event: WheelEvent) {
      event.preventDefault();
      zoom_target = Math.min(40, Math.max(0.8, zoom_target * Math.exp(-event.deltaY * 0.0015)));
    }
    function onDoubleClick() {
      focus = !focus;
      zoom_target = focus ? FOCUS.zoom : 1;
      velocity_lon = 0;
      velocity_lat = 0;
    }

    canvas.style.cursor = "grab";
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("dblclick", onDoubleClick);
    raf = window.requestAnimationFrame(frame);

    return () => {
      accent_observer.disconnect();
      mobile_query.removeEventListener("change", onMobileChange);
      window.cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("dblclick", onDoubleClick);
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvas_ref}
        className="absolute inset-0 z-0 size-full touch-none [-webkit-mask-image:linear-gradient(to_bottom,#000_0%,rgba(0,0,0,0.45)_100%)] [mask-image:linear-gradient(to_bottom,#000_0%,rgba(0,0,0,0.45)_100%)] animate-[rise_0.9s_ease_0.3s_both] max-[900px]:animate-none max-[900px]:opacity-35"
        aria-hidden="true"
      />
    </>
  );
}
