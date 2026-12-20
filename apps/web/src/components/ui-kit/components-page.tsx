"use client";

import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import {
  Bell,
  CalendarDays,
  ChartColumn,
  Check,
  Copy,
  CircleCheck,
  ClipboardList,
  Clock,
  Layers,
  LayoutPanelTop,
  ListChecks,
  MousePointerClick,
  Palette,
  Shapes,
  SwatchBook,
  Type,
  Table2,
  TextCursorInput,
  TriangleAlert,
  ChevronDown,
  CircleAlert,
  Download,
  Info,
  LogOut,
  Pencil,
  NotebookPen,
  Plus,
  Search,
  Settings,
  Share2,
  Trash2,
  User,
  type AppIcon,
} from "@/components/ui/icons";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, XAxis, YAxis } from "recharts";
import { Loading, Spinner } from "@/components/spinner";
import { PageHeader } from "@/components/page-header";
import { PageHero } from "@/components/page-hero";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Autocomplete, type AutocompleteItem } from "@/components/ui/autocomplete";
import { Avatar, AvatarFallback, AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { BRAND_NAMES, BrandIcon, brandTitle } from "@/components/ui/brand-icon";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox, MultiCombobox, type ComboboxItem } from "@/components/ui/combobox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FilterPanel } from "@/components/ui/filter-panel";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { ImageViewer } from "@/components/ui/image-viewer";
import { Input } from "@/components/ui/input";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { DatePicker } from "@/components/ui/date-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { TimePicker } from "@/components/ui/time-picker";
import { WeekStrip, type WeekStripDot } from "@/components/ui/week-strip";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { alert } from "@/lib/alert";

/**
 * หน้ารวม UI ของเทมเพลต (/dashboard/components): ทุกหน้าของทุกกลุ่มงานต้องประกอบจากชิ้นส่วนในหน้านี้
 * เพื่อให้เว็บของทุกกลุ่มงานหน้าตาเดียวกัน (สีหลักน้ำเงิน ฟอนต์ IBM Plex Sans Thai มุมโค้ง 10px ไม่มีโหมดมืด)
 * ต้องการชิ้นส่วนที่ยังไม่มี: เพิ่มด้วย `pnpm dlx shadcn@latest add <ชื่อ>` ใน apps/web แล้วใส่ตัวอย่างในหน้านี้ด้วย
 * ข้อมูลในหน้านี้เป็นข้อมูลสมมติทั้งหมด ไม่เรียก API
 */

/** สีของไทล์ไอคอนหัวข้อ (พื้นอ่อน + ไอคอนสีเดียวกัน) ใช้สีกราฟ 5 สีวนตามลำดับ */
const TONES = [
  "bg-chart-1/12 text-chart-1",
  "bg-chart-2/14 text-chart-2",
  "bg-chart-3/16 text-chart-3",
  "bg-chart-4/12 text-chart-4",
  "bg-chart-5/14 text-chart-5",
] as const;

const SECTIONS = [
  { id: "tokens", title: "สี ตัวอักษร ความโค้ง", icon: Palette },
  { id: "button", title: "ปุ่ม", icon: MousePointerClick },
  { id: "icons", title: "ไอคอนและโลโก้แบรนด์", icon: Share2 },
  { id: "input", title: "กล่องข้อความ", icon: TextCursorInput },
  { id: "select", title: "Dropdown", icon: ChevronDown },
  { id: "choice", title: "Radio / Checkbox / Switch", icon: ListChecks },
  { id: "date", title: "วันที่ เวลา และ Slider", icon: CalendarDays },
  { id: "overlay", title: "หน้าต่างซ้อน", icon: Layers },
  { id: "feedback", title: "แจ้งเตือนและสถานะ", icon: Bell },
  { id: "layout", title: "Card / Tabs / Accordion", icon: LayoutPanelTop },
  { id: "table", title: "ตาราง", icon: Table2 },
  { id: "chart", title: "กราฟ", icon: ChartColumn },
] as const satisfies ReadonlyArray<{ id: string; title: string; icon: AppIcon }>;

function toneOf(id: string): string {
  const index = SECTIONS.findIndex((section) => section.id === id);
  return TONES[Math.max(0, index) % TONES.length] ?? TONES[0];
}

/** บล็อกโค้ด import ท้ายหัวข้อ: พื้นน้ำเงินเข้ม ตัวอักษรขาว กดคัดลอกทั้งบล็อกได้ */
function ImportBlock({ lines }: { lines: ReadonlyArray<string> }) {
  const [copied, set_copied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      set_copied(true);
      window.setTimeout(() => set_copied(false), 1800);
    } catch {
      alert.error("คัดลอกไม่ได้");
    }
  }

  return (
    <div className="overflow-hidden rounded-xl bg-brand-night text-white">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 py-1.5 pr-1.5 pl-3.5">
        <span className="text-xs font-medium text-white/70">นำไปใช้</span>
        <button
          type="button"
          onClick={copy}
          className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium text-white/85 outline-none hover:bg-white/12 focus-visible:ring-2 focus-visible:ring-white/60"
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? "คัดลอกแล้ว" : "คัดลอก"}
        </button>
      </div>
      <pre className="overflow-x-auto px-3.5 py-3 font-mono text-xs leading-relaxed">
        {lines.map((line) => (
          <code key={line} className="block whitespace-pre">
            {line}
          </code>
        ))}
      </pre>
    </div>
  );
}

function Section({
  id,
  title,
  description,
  imports,
  children,
}: {
  id: (typeof SECTIONS)[number]["id"];
  title: string;
  description: string;
  /** path ที่ import (แสดงให้ลอกไปใช้) */
  imports: ReadonlyArray<string>;
  children: ReactNode;
}) {
  const index = SECTIONS.findIndex((section) => section.id === id);
  const SectionIcon = SECTIONS[index]?.icon ?? Palette;
  return (
    <Card id={id} className="scroll-mt-4">
      <CardHeader className="grid-cols-[auto_1fr] gap-x-3.5 border-b">
        <span className={`row-span-2 grid size-11 place-items-center self-start rounded-xl ${toneOf(id)}`}>
          <SectionIcon className="size-5" />
        </span>
        <CardTitle className="flex items-center gap-2 text-lg">
          {title}
          <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[0.6875rem] font-normal text-muted-foreground tabular-nums">
            {String(index + 1).padStart(2, "0")}
          </span>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {children}
        <ImportBlock lines={imports} />
      </CardContent>
    </Card>
  );
}

/** กลุ่มตัวอย่างย่อยในหัวข้อ: กรอบมีแถบป้ายกำกับด้านบน ตัวอย่างวางบนพื้นขาวด้านล่าง */
function Demo({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className="overflow-hidden rounded-xl border">
      <p className="flex items-center gap-2 border-b bg-muted/60 px-3.5 py-2 text-xs font-medium text-muted-foreground">
        <span aria-hidden className="size-1.5 rounded-full bg-primary/60" />
        {label}
      </p>
      <div className={`p-4 ${className ?? "flex flex-wrap items-center gap-2"}`}>{children}</div>
    </div>
  );
}

const COLOR_TOKENS = [
  { name: "primary", class_name: "bg-primary", note: "สีหลัก ปุ่มหลัก ลิงก์" },
  { name: "secondary", class_name: "bg-secondary", note: "พื้นปุ่มรอง" },
  { name: "muted", class_name: "bg-muted", note: "พื้นรอง แถบสลับ" },
  { name: "accent", class_name: "bg-accent", note: "พื้นตอน hover" },
  { name: "destructive", class_name: "bg-destructive", note: "ลบ ข้อผิดพลาด" },
  { name: "success", class_name: "bg-success", note: "สำเร็จ อนุมัติ" },
  { name: "success-bright", class_name: "bg-success-bright", note: "จุดสถานะ ไอคอน พื้นป้ายสำเร็จ" },
  { name: "warning", class_name: "bg-warning", note: "เตือน รอดำเนินการ (ส้ม)" },
  { name: "warning-bright", class_name: "bg-warning-bright", note: "จุดสถานะ ไอคอน พื้นป้ายเตือน" },
  { name: "caution", class_name: "bg-caution", note: "เตือนเบา ควรรู้ ยังไม่ต้องรีบ (เหลือง)" },
  { name: "info", class_name: "bg-info", note: "ข้อมูลเพิ่มเติม" },
  { name: "card", class_name: "bg-card", note: "การ์ด ช่องกรอก" },
  { name: "page", class_name: "bg-page", note: "พื้นหลังของหน้า (การ์ดขาวลอยขึ้นมา)" },
  { name: "group", class_name: "bg-group", note: "ของระดับกลุ่ม จภ. (ม่วง)" },
  { name: "bone", class_name: "bg-bone", note: "แท่งโครงร่างระหว่างโหลด (Skeleton)" },
  { name: "border", class_name: "bg-border", note: "เส้นขอบ" },
  { name: "foreground", class_name: "bg-foreground", note: "ตัวอักษรหลัก" },
  { name: "muted-foreground", class_name: "bg-muted-foreground", note: "ตัวอักษรรอง" },
] as const;

const PEOPLE: readonly AutocompleteItem[] = [
  { value: "p1", label: "สมชาย ใจดี", description: "ครูกลุ่มสาระคณิตศาสตร์" },
  { value: "p2", label: "สมหญิง รักเรียน", description: "ครูกลุ่มสาระวิทยาศาสตร์" },
  { value: "p3", label: "ประเสริฐ มั่นคง", description: "เจ้าหน้าที่ธุรการ" },
];

function person_suggestions(text: string): readonly AutocompleteItem[] {
  const query = text.trim();
  return query ? PEOPLE.filter((item) => item.label.includes(query)) : PEOPLE;
}

/** จุดสถานะใต้วันของ WeekStrip (วันที่ฐานเป็นวันนี้ ตัวอย่างสมมติ) */
const WEEK_DOTS: Readonly<Record<string, WeekStripDot>> = (() => {
  const today = Date.now() + 7 * 3600_000;
  const day = (offset: number) => new Date(today + offset * 86_400_000).toISOString().slice(0, 10);
  return { [day(-2)]: "done", [day(-1)]: "pending", [day(0)]: "has", [day(1)]: "has" };
})();

/** ภาพตัวอย่างของ ImageViewer (SVG แบบ data URL ไม่ต้องมีไฟล์) */
const VIEWER_SAMPLE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#dbe6fb"/><circle cx="320" cy="200" r="110" fill="#1d4fd8" opacity=".85"/></svg>');

const CHART_TOKENS = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] as const;

const DEPARTMENTS = [
  { value: "academic", label: "กลุ่มบริหารวิชาการ" },
  { value: "personnel", label: "กลุ่มบริหารงานบุคคล" },
  { value: "budget", label: "กลุ่มบริหารงบประมาณ" },
  { value: "general", label: "กลุ่มบริหารทั่วไป" },
] as const;

const TERMS = [
  { value: "1", label: "ภาคเรียนที่ 1" },
  { value: "2", label: "ภาคเรียนที่ 2" },
] as const;

const ROWS = [
  { id: "REQ-0012", title: "ขออนุมัติจัดซื้อวัสดุห้องปฏิบัติการ", owner: "ครูสมชาย", status: "อนุมัติแล้ว", amount: 12500 },
  { id: "REQ-0013", title: "ขอใช้ห้องประชุมใหญ่", owner: "ครูวิภา", status: "รอตรวจ", amount: 0 },
  { id: "REQ-0014", title: "ขออนุมัติไปราชการ", owner: "ครูธนพล", status: "รอตรวจ", amount: 3200 },
  { id: "REQ-0015", title: "ขอซ่อมเครื่องฉายภาพ อาคาร 2", owner: "ครูกมล", status: "ไม่อนุมัติ", amount: 4800 },
] as const;

const STATUS_VARIANT: Record<(typeof ROWS)[number]["status"], "success" | "warning" | "destructive"> = {
  อนุมัติแล้ว: "success",
  รอตรวจ: "warning",
  ไม่อนุมัติ: "destructive",
};

const MONTHLY = [
  { month: "พ.ค.", submitted: 42, approved: 35 },
  { month: "มิ.ย.", submitted: 58, approved: 49 },
  { month: "ก.ค.", submitted: 51, approved: 47 },
  { month: "ส.ค.", submitted: 67, approved: 55 },
  { month: "ก.ย.", submitted: 73, approved: 66 },
  { month: "ต.ค.", submitted: 39, approved: 36 },
];

const MONTHLY_CONFIG = {
  submitted: { label: "ยื่นคำขอ", color: "var(--chart-1)" },
  approved: { label: "อนุมัติ", color: "var(--chart-2)" },
} satisfies ChartConfig;

const BY_GROUP = [
  { key: "academic", count: 128 },
  { key: "personnel", count: 86 },
  { key: "budget", count: 64 },
  { key: "general", count: 52 },
];

const BY_GROUP_CONFIG = {
  count: { label: "จำนวนคำขอ" },
  academic: { label: "วิชาการ", color: "var(--chart-1)" },
  personnel: { label: "งานบุคคล", color: "var(--chart-2)" },
  budget: { label: "งบประมาณ", color: "var(--chart-3)" },
  general: { label: "บริหารทั่วไป", color: "var(--chart-4)" },
} satisfies ChartConfig;

const BY_GROUP_TOTAL = BY_GROUP.reduce((sum, item) => sum + item.count, 0);

function groupLabel(key: unknown): string {
  return typeof key === "string" && key in BY_GROUP_CONFIG ? String(BY_GROUP_CONFIG[key as keyof typeof BY_GROUP_CONFIG].label) : "";
}

const TOTAL_PAGES = 5;

/** รายการตัวอย่างของ Combobox (ข้อมูลสมมติ): keywords คือคำค้นเพิ่มที่ไม่แสดงบนจอ */
const SCHOOLS: ComboboxItem[] = [
  { value: "cr", label: "โรงเรียนตัวอย่าง เชียงราย", description: "ภาคเหนือ", keywords: "chiang rai" },
  { value: "pl", label: "โรงเรียนตัวอย่าง พิษณุโลก", description: "ภาคเหนือ", keywords: "phitsanulok" },
  { value: "lb", label: "โรงเรียนตัวอย่าง ลพบุรี", description: "ภาคกลาง", keywords: "lopburi" },
  { value: "pt", label: "โรงเรียนตัวอย่าง ปทุมธานี", description: "ภาคกลาง", keywords: "pathum thani" },
  { value: "pb", label: "โรงเรียนตัวอย่าง เพชรบุรี", description: "ภาคกลาง", keywords: "phetchaburi" },
  { value: "cb", label: "โรงเรียนตัวอย่าง ชลบุรี", description: "ภาคตะวันออก", keywords: "chonburi" },
  { value: "le", label: "โรงเรียนตัวอย่าง เลย", description: "ภาคตะวันออกเฉียงเหนือ", keywords: "loei" },
  { value: "md", label: "โรงเรียนตัวอย่าง มุกดาหาร", description: "ภาคตะวันออกเฉียงเหนือ", keywords: "mukdahan" },
  { value: "br", label: "โรงเรียนตัวอย่าง บุรีรัมย์", description: "ภาคตะวันออกเฉียงเหนือ", keywords: "buriram" },
  { value: "ns", label: "โรงเรียนตัวอย่าง นครศรีธรรมราช", description: "ภาคใต้", keywords: "nakhon si thammarat" },
  { value: "tr", label: "โรงเรียนตัวอย่าง ตรัง", description: "ภาคใต้", keywords: "trang" },
  { value: "st", label: "โรงเรียนตัวอย่าง สตูล", description: "ภาคใต้ (ปิดรับ)", keywords: "satun", disabled: true },
];

/** รายการเดียวกันแบบจัดกลุ่มตามภาค: ใส่ group แทน description */
const SCHOOLS_BY_REGION: ComboboxItem[] = SCHOOLS.map((item) => ({
  value: item.value,
  label: item.label,
  group: (item.description ?? "").replace(" (ปิดรับ)", ""),
  ...(item.keywords ? { keywords: item.keywords } : {}),
  ...(item.disabled ? { disabled: true } : {}),
}));

const HERO_FACTS = [
  { icon: Shapes, label: `${SECTIONS.length} หมวดชิ้นส่วน` },
  { icon: SwatchBook, label: "สีหลักน้ำเงิน ไม่มีโหมดมืด" },
  { icon: Type, label: "IBM Plex Sans Thai" },
] as const;

export function ComponentsPage() {
  const [notify, set_notify] = useState(true);
  const [volume, set_volume] = useState(60);
  const [date, set_date] = useState("");
  const [date_end, set_date_end] = useState("");
  const [time, set_time] = useState("08:30");
  const [school, set_school] = useState<string | null>(null);
  const [school_filter, set_school_filter] = useState<string | null>("pb");
  const [schools, set_schools] = useState<string[]>(["pb", "cb"]);
  const [school_grouped, set_school_grouped] = useState<string | null>(null);
  const [schools_grouped, set_schools_grouped] = useState<string[]>([]);
  const [schools_limited, set_schools_limited] = useState<string[]>([]);
  const [page, set_page] = useState(2);
  const [person, set_person] = useState("");
  const [person_open, set_person_open] = useState(false);
  const [week_day, set_week_day] = useState(() => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10));
  const [viewer_open, set_viewer_open] = useState(false);
  const [show_done, set_show_done] = useState(true);
  const [sort, set_sort] = useState("newest");

  function goToPage(event: MouseEvent, next: number) {
    event.preventDefault();
    set_page(Math.min(TOTAL_PAGES, Math.max(1, next)));
  }

  function demoSave() {
    void alert.promise(new Promise((resolve) => setTimeout(resolve, 1200)), {
      loading: "กำลังบันทึก",
      success: "บันทึกแล้ว",
      error: "บันทึกไม่สำเร็จ",
    });
  }

  // หัวข้อที่กำลังอ่านอยู่ (เน้นในสารบัญด้านข้าง): หัวข้อที่อยู่ใกล้ขอบบนของจอที่สุด
  const [active, set_active] = useState<string>(SECTIONS[0].id);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) set_active(visible.target.id);
      },
      { rootMargin: "-10% 0px -70% 0px" },
    );
    for (const section of SECTIONS) {
      const element = document.getElementById(section.id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <div className="flex w-full flex-col gap-4">
      <PageHero
        eyebrow="สำหรับนักพัฒนา"
        title="ชุด UI ของเทมเพลต"
        description={
          <>
            ชิ้นส่วนทั้งหมดที่ใช้สร้างหน้าในระบบนี้ ทุกกลุ่มงานประกอบหน้าจากชิ้นส่วนเหล่านี้เพื่อให้หน้าตาเหมือนกันทั้งระบบ ไฟล์อยู่ที่{" "}
            <code className="rounded bg-white/15 px-1 font-mono text-xs">apps/web/src/components/ui</code> ข้อมูลในหน้านี้เป็นข้อมูลสมมติ
          </>
        }
      >
        <div className="mt-2 flex flex-wrap gap-2">
          {HERO_FACTS.map((fact) => (
            <span key={fact.label} className="flex items-center gap-1.5 rounded-full bg-white/14 py-1 pr-3 pl-2 text-xs font-medium ring-1 ring-white/20 ring-inset">
              <fact.icon className="size-3.5" aria-hidden="true" />
              {fact.label}
            </span>
          ))}
        </div>
      </PageHero>

      {/* จอแคบ: สารบัญเป็นแถวป้ายเลื่อนแนวนอน · จอกว้าง (xl): สารบัญติดด้านขวา เน้นหัวข้อที่กำลังอ่าน */}
      <nav aria-label="หัวข้อในหน้านี้" className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5 xl:hidden">
        {SECTIONS.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border bg-card pr-3 pl-1 text-sm font-medium outline-none hover:border-primary/40 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className={`grid size-6 place-items-center rounded-full ${toneOf(section.id)}`}>
              <section.icon className="size-3.5" />
            </span>
            {section.title}
          </a>
        ))}
      </nav>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_15rem]">
        <aside className="sticky top-4 order-last hidden xl:block">
          <Card size="sm">
            <CardContent>
              <p className="px-2 pb-2 text-xs font-medium text-muted-foreground">หัวข้อในหน้านี้</p>
              <nav aria-label="หัวข้อในหน้านี้" className="flex flex-col gap-0.5">
                {SECTIONS.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    aria-current={active === section.id ? "location" : undefined}
                    className="flex h-9 items-center gap-2.5 rounded-lg px-2 text-sm text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-primary/8 aria-[current]:font-medium aria-[current]:text-primary"
                  >
                    <span className={`grid size-6 shrink-0 place-items-center rounded-md ${toneOf(section.id)}`}>
                      <section.icon className="size-3.5" />
                    </span>
                    <span className="truncate">{section.title}</span>
                  </a>
                ))}
              </nav>
            </CardContent>
          </Card>
        </aside>

        {/* จอกว้างมาก (2000px ขึ้นไป): หัวข้อเรียงสองคอลัมน์แบบ masonry ใช้พื้นที่เต็มจอ · แคบกว่านั้นเรียงคอลัมน์เดียว */}
        <div className="min-w-0 *:mb-4 *:break-inside-avoid min-[2000px]:columns-2 min-[2000px]:gap-4">
      <Section
        id="tokens"
        title="สี ตัวอักษร ความโค้ง"
        description="ใช้ชื่อสีผ่านคลาส Tailwind (bg-primary, text-muted-foreground, border-border) ห้ามเขียนรหัสสีตรงๆ ในหน้า ค่าทั้งหมดกำหนดที่ src/app/globals.css"
        imports={["bg-primary", "text-muted-foreground", "rounded-lg", "var(--chart-1)"]}
      >
        <Demo label="สีของระบบ (สีหลักน้ำเงิน ไม่มีโหมดมืด)" className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {COLOR_TOKENS.map((token) => (
            <div key={token.name} className="flex flex-col gap-1.5">
              <div className={`h-14 rounded-xl border shadow-xs ${token.class_name}`} />
              <div>
                <p className="font-mono text-xs">{token.name}</p>
                <p className="text-xs text-muted-foreground">{token.note}</p>
              </div>
            </div>
          ))}
        </Demo>
        <Demo label="สีกราฟ (ใช้ตามลำดับ 1 → 5 เสมอ)" className="grid grid-cols-5 gap-3">
          {CHART_TOKENS.map((token) => (
            <div key={token} className="flex flex-col gap-1.5">
              <div className="h-10 rounded-xl shadow-xs" style={{ background: `var(--${token})` }} />
              <p className="font-mono text-xs">{token}</p>
            </div>
          ))}
        </Demo>
        <Demo label="ตัวอักษร IBM Plex Sans Thai (ขนาดฐาน 100% = 16px)" className="flex flex-col gap-1.5">
          <p className="text-2xl font-semibold">หัวข้อหน้า text-2xl font-semibold</p>
          <p className="text-lg font-medium">หัวข้อย่อย text-lg font-medium</p>
          <p className="text-sm">เนื้อหาทั่วไป text-sm: โรงเรียนวิทยาศาสตร์จุฬาภรณราชวิทยาลัย 0123456789</p>
          <p className="text-xs text-muted-foreground">คำอธิบายเล็ก text-xs text-muted-foreground</p>
        </Demo>
        <Demo label="ความโค้ง (ค่าเริ่มต้น --radius = 10px ใช้ rounded-lg กับปุ่ม ช่องกรอก และกล่องทั่วไป)" className="flex flex-wrap gap-3">
          {(["rounded-sm", "rounded-md", "rounded-lg", "rounded-xl", "rounded-full"] as const).map((radius) => (
            <div key={radius} className={`flex h-14 w-28 items-center justify-center border bg-secondary font-mono text-xs ${radius}`}>
              {radius}
            </div>
          ))}
        </Demo>
      </Section>

      <Section
        id="button"
        title="ปุ่ม"
        description="หนึ่งหน้ามีปุ่มหลัก (default) ได้ปุ่มเดียว งานรองใช้ outline งานลบใช้ destructive ปุ่มที่มีแต่ไอคอนต้องใส่ aria-label"
        imports={['import { Button } from "@/components/ui/button"']}
      >
        <Demo label="variant">
          <Button>บันทึก</Button>
          <Button variant="outline">ยกเลิก</Button>
          <Button variant="secondary">ดูรายละเอียด</Button>
          <Button variant="ghost">ข้าม</Button>
          <Button variant="destructive">ลบรายการ</Button>
          <Button variant="link">เปิดคู่มือ</Button>
        </Demo>
        <Demo label="size">
          <Button size="xs">xs</Button>
          <Button size="sm">sm</Button>
          <Button>default</Button>
          <Button size="lg">lg</Button>
          <Separator orientation="vertical" className="mx-1 data-vertical:h-6 data-vertical:self-auto" />
          <Button size="icon-xs" variant="outline" aria-label="แก้ไข">
            <Pencil />
          </Button>
          <Button size="icon-sm" variant="outline" aria-label="แก้ไข">
            <Pencil />
          </Button>
          <Button size="icon" variant="outline" aria-label="แก้ไข">
            <Pencil />
          </Button>
          <Button size="icon-lg" variant="outline" aria-label="แก้ไข">
            <Pencil />
          </Button>
        </Demo>
        <Demo label="มีไอคอน / animate / ปิดใช้งาน / กำลังทำงาน">
          <Button>
            <Plus data-icon="inline-start" />
            เพิ่มรายการ
          </Button>
          <Button variant="outline">
            ส่งออก
            <Download data-icon="inline-end" />
          </Button>
          <Button animate>
            <Plus data-icon="inline-start" />
            animate
          </Button>
          <Button disabled>ปิดใช้งาน</Button>
          <Button disabled>
            <Spinner />
            กำลังบันทึก
          </Button>
        </Demo>
      </Section>

      <Section
        id="icons"
        title="ไอคอนและโลโก้แบรนด์"
        description="ไอคอนของระบบใช้ Solar Icons ผ่านไฟล์เดียว @/components/ui/icons เท่านั้น (ห้าม import จาก @solar-icons/react หรือ lucide-react ตรงๆ) BrandIcon ใช้เฉพาะเมื่ออ้างถึงหรือลิงก์ไปบริการภายนอก (LINE, Gmail, Google Drive, Social) ไม่ใช้แทนไอคอนของฟังก์ชันในระบบ"
        imports={['import { Pencil, Trash2 } from "@/components/ui/icons"', 'import { BrandIcon, type BrandName } from "@/components/ui/brand-icon"']}
      >
        <Demo label="ไอคอนของระบบ: Solar (Linear) ขนาดตามปุ่มอัตโนมัติ หรือกำหนดด้วย size-*">
          <Plus className="size-5" />
          <Pencil className="size-5" />
          <Trash2 className="size-5 text-destructive" />
          <Search className="size-5" />
          <Download className="size-5" />
          <Settings className="size-5" />
          <User className="size-5" />
          <Bell className="size-5 text-primary" />
          <span className="text-sm text-muted-foreground">เลือกเพิ่มจาก solar-icons.dev/icons แล้วเพิ่มบรรทัดใน icons.tsx (ไอคอนเมนูและหัวหน้าห่อด้วย withActive)</span>
        </Demo>
        <Demo label={`BrandIcon: โลโก้แบรนด์ ${BRAND_NAMES.length} รายการ (ชื่อใต้รูปคือค่าที่ใส่ใน name)`} className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7 min-[1700px]:grid-cols-9">
          {BRAND_NAMES.map((name) => (
            <div key={name} className="flex flex-col items-center gap-1.5 rounded-lg border border-border px-2 py-3 text-center">
              <BrandIcon name={name} className="size-7" />
              <span className="text-xs font-medium">{brandTitle(name)}</span>
              <code className="font-mono text-[0.6875rem] text-muted-foreground">{name}</code>
            </div>
          ))}
        </Demo>
        <Demo label="ใช้ในปุ่มและลิงก์ (mono = สีตามตัวอักษร ใช้บนพื้นสีเข้ม / label = ชื่อสำหรับไอคอนที่ไม่มีข้อความ)">
          <Button variant="outline">
            <BrandIcon name="line" className="size-4" />
            เข้ากลุ่ม LINE
          </Button>
          <Button variant="outline">
            <BrandIcon name="googledrive" className="size-4" />
            เปิดใน Google Drive
          </Button>
          <Button variant="outline">
            <BrandIcon name="gmail" className="size-4" />
            ส่งอีเมล
          </Button>
          <Button>
            <BrandIcon name="facebook" mono className="size-4" />
            แชร์ไป Facebook
          </Button>
          <Button variant="outline" size="icon" aria-label="YouTube">
            <BrandIcon name="youtube" className="size-4" />
          </Button>
          <Button variant="outline" size="icon" aria-label="Instagram">
            <BrandIcon name="instagram" className="size-4" />
          </Button>
          <Button variant="outline" size="icon" aria-label="X">
            <BrandIcon name="x" className="size-4" />
          </Button>
          <Button variant="outline" size="icon" aria-label="TikTok">
            <BrandIcon name="tiktok" className="size-4" />
          </Button>
        </Demo>
      </Section>

      <Section
        id="input"
        title="กล่องข้อความ"
        description="ทุกช่องกรอกอยู่ใน Field และมี FieldLabel เสมอ ข้อความผิดพลาดใช้ FieldError ใต้ช่อง พร้อม aria-invalid ที่ช่องนั้น"
        imports={[
          'import { Input } from "@/components/ui/input"',
          'import { Textarea } from "@/components/ui/textarea"',
          'import { Autocomplete } from "@/components/ui/autocomplete"',
          'import { FilterPanel } from "@/components/ui/filter-panel"',
          'import { Field, FieldLabel, FieldDescription, FieldError, FieldGroup } from "@/components/ui/field"',
        ]}
      >
        <FieldGroup className="grid gap-5 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="kit-name">ชื่อรายการ</FieldLabel>
            <Input id="kit-name" placeholder="เช่น ขอใช้ห้องประชุม" />
            <FieldDescription>ไม่เกิน 120 ตัวอักษร</FieldDescription>
          </Field>
          <Field data-invalid>
            <FieldLabel htmlFor="kit-email">อีเมล</FieldLabel>
            <Input id="kit-email" type="email" defaultValue="somchai@" aria-invalid />
            <FieldError>รูปแบบอีเมลไม่ถูกต้อง</FieldError>
          </Field>
          <Field>
            <FieldLabel htmlFor="kit-search">ค้นหา (มีไอคอน)</FieldLabel>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input id="kit-search" type="search" placeholder="ค้นหาจากชื่อหรือเลขที่" className="pl-8" />
            </div>
          </Field>
          <Field>
            <FieldLabel htmlFor="kit-amount">จำนวนเงิน (บาท)</FieldLabel>
            <Input id="kit-amount" type="number" inputMode="decimal" min={0} placeholder="0.00" />
          </Field>
          <Field>
            <FieldLabel htmlFor="kit-disabled">ปิดใช้งาน</FieldLabel>
            <Input id="kit-disabled" defaultValue="แก้ไขไม่ได้" disabled />
          </Field>
          <Field>
            <FieldLabel htmlFor="kit-file">แนบไฟล์</FieldLabel>
            <Input id="kit-file" type="file" />
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="kit-detail">รายละเอียด</FieldLabel>
            <Textarea id="kit-detail" rows={3} placeholder="อธิบายเพิ่มเติม" />
          </Field>
        </FieldGroup>
        <Demo label="Autocomplete: พิมพ์อิสระ มีรายการแนะนำ (ต่างจาก Combobox ที่ต้องเลือกจากรายการ) ลองพิมพ์ “สม”" className="grid items-start gap-5 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="kit-person">ชื่อผู้ติดต่อ</FieldLabel>
            <Autocomplete
              id="kit-person"
              value={person}
              onChange={set_person}
              items={person_suggestions(person)}
              onPick={(item) => set_person(item.label)}
              onOpenChange={set_person_open}
              status={person_suggestions(person).length === 0 && person_open ? "ไม่พบรายชื่อที่ตรงกัน" : null}
              placeholder="พิมพ์ชื่อ"
            />
            <FieldDescription>ค่าในช่องคือข้อความที่พิมพ์ เลือกรายการแล้วผู้เรียกเติมช่องเองผ่าน onPick</FieldDescription>
          </Field>
        </Demo>
        <Demo label="FilterPanel: แผงตัวกรองของรายการ วางในการ์ด (ช่องเลือกข้างในใช้ size=&quot;lg&quot; ช่องค้นหาใส่ h-10)" className="block">
          <FilterPanel className="sm:grid-cols-3">
            <Select items={TERMS} defaultValue="1">
              <SelectTrigger size="lg" className="w-full" aria-label="ภาคเรียน">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TERMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DatePicker value={date} onChange={set_date} size="lg" />
            <Input type="search" placeholder="ค้นหาจากชื่อหรือเลขที่" className="h-10" aria-label="ค้นหา" />
          </FilterPanel>
        </Demo>
      </Section>

      <Section
        id="select"
        title="Dropdown"
        description="Select ใช้เลือกค่าเดียวจากรายการสั้น (ส่งรายการเข้า items เพื่อให้แสดงชื่อภาษาไทย) Combobox คือ Dropdown ที่พิมพ์ค้นหาได้ ใช้เมื่อรายการยาว DropdownMenu ใช้เป็นเมนูคำสั่งของปุ่ม"
        imports={[
          'import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select"',
          'import { Combobox, MultiCombobox, type ComboboxItem } from "@/components/ui/combobox"',
          'import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu"',
        ]}
      >
        <FieldGroup className="grid gap-5 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="kit-department">กลุ่มงาน</FieldLabel>
            <Select items={DEPARTMENTS} defaultValue={null}>
              <SelectTrigger id="kit-department" className="w-full">
                <SelectValue placeholder="เลือกกลุ่มงาน" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>กลุ่มบริหาร</SelectLabel>
                  {DEPARTMENTS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="kit-term">ภาคเรียน (ขนาด sm มีค่าเริ่มต้น)</FieldLabel>
            <Select items={TERMS} defaultValue="1">
              <SelectTrigger id="kit-term" size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TERMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </FieldGroup>
        <Demo label="Combobox: Dropdown แบบพิมพ์ค้นหาได้ (ลองพิมพ์ “บุรี”, “ภาคใต้” หรือ “trang”)" className="grid items-start gap-5 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="kit-school">โรงเรียน</FieldLabel>
            <Combobox id="kit-school" items={SCHOOLS} value={school} onChange={set_school} placeholder="เลือกโรงเรียน" search_placeholder="พิมพ์ชื่อโรงเรียนหรือภาค" />
            <FieldDescription>ค่าที่เลือก: {school ?? "ยังไม่เลือก"}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="kit-school-filter">ตัวกรอง (clearable มีปุ่มล้างค่า)</FieldLabel>
            <Combobox id="kit-school-filter" items={SCHOOLS} value={school_filter} onChange={set_school_filter} placeholder="ทุกโรงเรียน" clearable />
            <FieldDescription>ล้างค่าแล้วได้ null ใช้แทน “ทั้งหมด” ในตัวกรอง</FieldDescription>
          </Field>
        </Demo>
        <Demo label="MultiCombobox: เลือกได้หลายค่า (แผ่นรายการเปิดค้างให้ติ๊กต่อ รายการที่เลือกแสดงครบใต้ช่อง เอาออกด้วย × บนป้ายหรือกดรายการซ้ำ)" className="grid items-start gap-5 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="kit-schools">โรงเรียนที่เข้าร่วม</FieldLabel>
            <MultiCombobox id="kit-schools" items={SCHOOLS} value={schools} onChange={set_schools} placeholder="เลือกโรงเรียน" search_placeholder="พิมพ์ชื่อโรงเรียนหรือภาค" />
            <FieldDescription>ค่าที่เลือก: {schools.length ? schools.join(", ") : "ยังไม่เลือก"}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="kit-schools-limited">เลือกได้ไม่เกิน 2 (max_selected)</FieldLabel>
            <MultiCombobox id="kit-schools-limited" items={SCHOOLS} value={schools_limited} onChange={set_schools_limited} placeholder="เลือกโรงเรียน" max_selected={2} />
            <FieldDescription>ครบจำนวนแล้วรายการที่เหลือกดไม่ได้</FieldDescription>
          </Field>
        </Demo>
        <Demo label="จัดกลุ่มรายการ: ใส่ group ในแต่ละรายการ (ค้นด้วยชื่อกลุ่มได้ เช่น “ภาคกลาง”)" className="grid items-start gap-5 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="kit-school-grouped">โรงเรียน (Combobox)</FieldLabel>
            <Combobox id="kit-school-grouped" items={SCHOOLS_BY_REGION} value={school_grouped} onChange={set_school_grouped} placeholder="เลือกโรงเรียน" clearable />
          </Field>
          <Field>
            <FieldLabel htmlFor="kit-schools-grouped">โรงเรียน (MultiCombobox)</FieldLabel>
            <MultiCombobox id="kit-schools-grouped" items={SCHOOLS_BY_REGION} value={schools_grouped} onChange={set_schools_grouped} placeholder="เลือกโรงเรียน" />
          </Field>
        </Demo>
        <Demo label="DropdownMenu: เมนูคำสั่ง / ตัวเลือกแบบติ๊ก / ตัวเลือกแบบเลือกหนึ่ง">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              จัดการ
              <ChevronDown data-icon="inline-end" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuGroup>
                <DropdownMenuLabel>บัญชีของฉัน</DropdownMenuLabel>
                <DropdownMenuItem>
                  <User />
                  โปรไฟล์
                  <DropdownMenuShortcut>⌘P</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Settings />
                  ตั้งค่า
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">
                <LogOut />
                ออกจากระบบ
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              ตัวกรอง
              <ChevronDown data-icon="inline-end" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
              <DropdownMenuCheckboxItem checked={show_done} onCheckedChange={set_show_done}>
                แสดงรายการที่เสร็จแล้ว
              </DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>เรียงตาม</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={sort} onValueChange={(value) => set_sort(String(value))}>
                  <DropdownMenuRadioItem value="newest">ใหม่สุดก่อน</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="oldest">เก่าสุดก่อน</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="title">ชื่อรายการ</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </Demo>
      </Section>

      <Section
        id="choice"
        title="Radio / Checkbox / Switch"
        description="Radio = เลือกได้ข้อเดียว Checkbox = เลือกได้หลายข้อหรือยอมรับเงื่อนไข Switch = เปิด/ปิดที่มีผลทันที ทุกตัวต้องมีป้ายที่กดได้"
        imports={[
          'import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"',
          'import { Checkbox } from "@/components/ui/checkbox"',
          'import { Switch } from "@/components/ui/switch"',
        ]}
      >
        <div className="grid gap-6 sm:grid-cols-3">
          <FieldSet>
            <FieldLegend variant="label">ประเภทการลา (Radio)</FieldLegend>
            <RadioGroup defaultValue="sick">
              {[
                { value: "sick", label: "ลาป่วย" },
                { value: "personal", label: "ลากิจ" },
                { value: "vacation", label: "ลาพักผ่อน" },
              ].map((item) => (
                <Field key={item.value} orientation="horizontal">
                  <RadioGroupItem value={item.value} id={`kit-leave-${item.value}`} />
                  <FieldLabel htmlFor={`kit-leave-${item.value}`} className="font-normal">
                    {item.label}
                  </FieldLabel>
                </Field>
              ))}
              <Field orientation="horizontal" data-disabled>
                <RadioGroupItem value="other" id="kit-leave-other" disabled />
                <FieldLabel htmlFor="kit-leave-other" className="font-normal">
                  อื่นๆ (ปิดใช้งาน)
                </FieldLabel>
              </Field>
            </RadioGroup>
          </FieldSet>
          <FieldSet>
            <FieldLegend variant="label">ช่องทางแจ้งเตือน (Checkbox)</FieldLegend>
            <FieldGroup data-slot="checkbox-group">
              <Field orientation="horizontal">
                <Checkbox id="kit-notify-email" defaultChecked />
                <FieldLabel htmlFor="kit-notify-email" className="font-normal">
                  อีเมล
                </FieldLabel>
              </Field>
              <Field orientation="horizontal">
                <Checkbox id="kit-notify-line" />
                <FieldLabel htmlFor="kit-notify-line" className="font-normal">
                  LINE
                </FieldLabel>
              </Field>
              <Field orientation="horizontal" data-disabled>
                <Checkbox id="kit-notify-sms" disabled />
                <FieldLabel htmlFor="kit-notify-sms" className="font-normal">
                  SMS (ปิดใช้งาน)
                </FieldLabel>
              </Field>
            </FieldGroup>
          </FieldSet>
          <FieldSet>
            <FieldLegend variant="label">การตั้งค่า (Switch)</FieldLegend>
            <Field orientation="horizontal">
              <Switch id="kit-switch" checked={notify} onCheckedChange={set_notify} />
              <FieldLabel htmlFor="kit-switch" className="font-normal">
                รับการแจ้งเตือน: {notify ? "เปิด" : "ปิด"}
              </FieldLabel>
            </Field>
            <Field orientation="horizontal">
              <Switch id="kit-switch-sm" size="sm" defaultChecked />
              <FieldLabel htmlFor="kit-switch-sm" className="font-normal">
                ขนาด sm
              </FieldLabel>
            </Field>
          </FieldSet>
        </div>
      </Section>

      <Section
        id="date"
        title="วันที่ เวลา และ Slider"
        description="เลือกวันที่ใช้ DatePicker (Flatpickr จาก CDN ค่าเป็น YYYY-MM-DD แสดงผลเป็น พ.ศ.) เลือกเวลาใช้ TimePicker (ค่าเป็น HH:mm แบบ 24 ชั่วโมง) ทั้งคู่ใช้ได้ทั้ง desktop และมือถือ Slider ใช้กับค่าที่ไม่ต้องแม่นยำ และต้องแสดงตัวเลขกำกับ"
        imports={[
          'import { DatePicker } from "@/components/ui/date-picker"',
          'import { TimePicker } from "@/components/ui/time-picker"',
          'import { Slider } from "@/components/ui/slider"',
          'import { WeekStrip } from "@/components/ui/week-strip"',
        ]}
      >
        <Demo label="WeekStrip: แถบเลือกวันแบบสัปดาห์ (ใช้กับหน้าที่ดูข้อมูลทีละวัน จุดใต้วันบอกสถานะ)" className="block">
          <WeekStrip value={week_day} onChange={set_week_day} dots={WEEK_DOTS} />
        </Demo>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="kit-date">วันที่เริ่ม (DatePicker)</FieldLabel>
            <DatePicker id="kit-date" value={date} onChange={set_date} />
            <FieldDescription>
              ค่าที่ได้: <code className="font-mono text-xs">{date || "(ยังไม่เลือก)"}</code> ช่องแสดงเป็นวันที่ไทย ปี พ.ศ.
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="kit-time">เวลาเริ่ม (TimePicker)</FieldLabel>
            <TimePicker id="kit-time" value={time} onChange={set_time} />
            <FieldDescription>
              ค่าที่ได้: <code className="font-mono text-xs">{time || "(ยังไม่เลือก)"}</code> จอเล็กเปิดเป็นแผ่นจากขอบล่าง
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="kit-date-range">วันที่สิ้นสุด (เลือกได้ตั้งแต่วันที่เริ่ม)</FieldLabel>
            <DatePicker id="kit-date-range" value={date_end} onChange={set_date_end} min={date || undefined} />
            <FieldDescription>จำกัดช่วงด้วย min / max</FieldDescription>
          </Field>
          <Field>
            <FieldLabel>
              ความคืบหน้าที่ตั้งเป้า <span className="ml-auto font-normal text-muted-foreground tabular-nums">{volume}%</span>
            </FieldLabel>
            <Slider
              value={[volume]}
              onValueChange={(value) => set_volume(Array.isArray(value) ? (value[0] ?? 0) : Number(value))}
              min={0}
              max={100}
              step={5}
              aria-label="ความคืบหน้าที่ตั้งเป้า"
            />
          </Field>
        </div>
      </Section>

      <Section
        id="overlay"
        title="หน้าต่างซ้อน"
        description="Dialog = ฟอร์มสั้นหรือยืนยันก่อนทำสิ่งที่ย้อนไม่ได้ Sheet = รายละเอียดหรือฟอร์มยาวด้านข้าง Popover = เนื้อหาเสริมเล็กๆ Tooltip = คำอธิบายปุ่มไอคอน"
        imports={[
          'import { Dialog, DialogTrigger, DialogContent, … } from "@/components/ui/dialog"',
          'import { Sheet, SheetTrigger, SheetContent, … } from "@/components/ui/sheet"',
          'import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"',
          'import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"',
          'import { ImageViewer } from "@/components/ui/image-viewer"',
        ]}
      >
        <Demo label="กดเพื่อเปิด">
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>Dialog ฟอร์ม</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>เพิ่มรายการ</DialogTitle>
                <DialogDescription>กรอกชื่อรายการแล้วกดบันทึก</DialogDescription>
              </DialogHeader>
              <Field>
                <FieldLabel htmlFor="kit-dialog-title">ชื่อรายการ</FieldLabel>
                <Input id="kit-dialog-title" />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="kit-dialog-date">วันที่</FieldLabel>
                  <DatePicker id="kit-dialog-date" value={date} onChange={set_date} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="kit-dialog-time">เวลา</FieldLabel>
                  <TimePicker id="kit-dialog-time" value={time} onChange={set_time} />
                </Field>
              </div>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>ยกเลิก</DialogClose>
                <DialogClose render={<Button />} onClick={() => alert.success("บันทึกแล้ว")}>
                  บันทึก
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Sheet>
            <SheetTrigger render={<Button variant="outline" />}>Sheet ด้านข้าง</SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>รายละเอียดคำขอ</SheetTitle>
                <SheetDescription>REQ-0012 ขออนุมัติจัดซื้อวัสดุห้องปฏิบัติการ</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-3 px-4 text-sm">
                <p>ผู้ยื่น: ครูสมชาย</p>
                <p>จำนวนเงิน: 12,500 บาท</p>
                <p>
                  สถานะ: <Badge variant="success">อนุมัติแล้ว</Badge>
                </p>
              </div>
              <SheetFooter>
                <SheetClose render={<Button variant="outline" />}>ปิด</SheetClose>
              </SheetFooter>
            </SheetContent>
          </Sheet>
          <Popover>
            <PopoverTrigger render={<Button variant="outline" />}>Popover</PopoverTrigger>
            <PopoverContent align="start" className="w-64">
              <p className="text-sm font-medium">สิทธิ์ของบทบาทนี้</p>
              <p className="text-sm text-muted-foreground">อ่าน เพิ่ม และแก้ไขรายการของโรงเรียนตัวเอง</p>
            </PopoverContent>
          </Popover>
          <Tooltip>
            <TooltipTrigger render={<Button variant="outline" size="icon" aria-label="การแจ้งเตือน" />}>
              <Bell />
            </TooltipTrigger>
            <TooltipContent>การแจ้งเตือน</TooltipContent>
          </Tooltip>
          <Button variant="outline" onClick={() => set_viewer_open(true)}>
            ImageViewer ดูภาพเต็มจอ
          </Button>
          {viewer_open ? <ImageViewer src={VIEWER_SAMPLE} title="ภาพตัวอย่าง" download_name="ภาพตัวอย่าง.svg" onClose={() => set_viewer_open(false)} /> : null}
        </Demo>
      </Section>

      <Section
        id="feedback"
        title="แจ้งเตือนและสถานะ"
        description="ผลของการกดปุ่ม (บันทึกแล้ว ลบแล้ว) และการถามยืนยันใช้ alert (SweetAlert2 ผ่านเครื่องมือกลาง lib/alert) ข้อความที่ต้องอยู่บนหน้าใช้ Alert สถานะของรายการใช้ Badge ระหว่างโหลดใช้ Skeleton, Spinner หรือ Loading"
        imports={[
          'import { alert } from "@/lib/alert"',
          'import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"',
          'import { Badge } from "@/components/ui/badge"',
          'import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"',
          'import { Skeleton } from "@/components/ui/skeleton"',
          'import { Loading, Spinner } from "@/components/spinner"',
          'import { Avatar, AvatarFallback } from "@/components/ui/avatar"',
        ]}
      >
        <Demo label="alert แจ้งผล: alert.success / error / warning / info / promise (มุมขวาบน หายเอง)">
          <Button variant="outline" onClick={() => alert.success("บันทึกแล้ว")}>
            <Check data-icon="inline-start" />
            สำเร็จ
          </Button>
          <Button variant="outline" onClick={() => alert.error("บันทึกไม่สำเร็จ", "กรุณาลองใหม่อีกครั้ง")}>
            <CircleAlert data-icon="inline-start" />
            ผิดพลาด
          </Button>
          <Button variant="outline" onClick={() => alert.warning("ใกล้ครบกำหนดส่ง", "เหลือเวลาอีก 2 วัน")}>
            <TriangleAlert data-icon="inline-start" />
            เตือน
          </Button>
          <Button variant="outline" onClick={() => alert.info("มีรายการใหม่ 3 รายการ")}>
            <Info data-icon="inline-start" />
            ข้อมูล
          </Button>
          <Button variant="outline" onClick={demoSave}>
            กำลังทำงาน → สำเร็จ
          </Button>
        </Demo>
        <Demo label="alert ถามยืนยัน: alert.confirm / confirmDelete คืน true เมื่อกดยืนยัน และ alert.message ต้องกดรับทราบ">
          <Button
            variant="outline"
            onClick={async () => {
              if (await alert.confirm({ title: "ส่งคำขอ REQ-0012?", text: "ส่งแล้วแก้ไขไม่ได้จนกว่าผู้ตรวจจะตีกลับ", confirm_text: "ส่งคำขอ" })) alert.success("ส่งคำขอแล้ว");
            }}
          >
            ยืนยันทั่วไป
          </Button>
          <Button
            variant="destructive"
            onClick={async () => {
              if (await alert.confirmDelete("REQ-0013")) alert.success("ลบรายการแล้ว");
            }}
          >
            <Trash2 data-icon="inline-start" />
            ยืนยันการลบ
          </Button>
          <Button
            variant="outline"
            onClick={() => void alert.message({ icon: "info", title: "ปิดรับคำขอแล้ว", text: "ระบบเปิดรับอีกครั้งวันที่ 1 ตุลาคม" })}
          >
            ข้อความต้องรับทราบ
          </Button>
        </Demo>
        <Demo label="Alert (default / info / success / warning / caution / destructive)" className="grid gap-3 sm:grid-cols-2">
          <Alert variant="info">
            <Info />
            <AlertTitle>เปิดรับคำขอถึงวันที่ 30 กันยายน</AlertTitle>
            <AlertDescription>หลังจากนั้นแก้ไขรายการไม่ได้</AlertDescription>
          </Alert>
          <Alert variant="success">
            <CircleCheck />
            <AlertTitle>ส่งคำขอแล้ว</AlertTitle>
            <AlertDescription>ผู้ตรวจจะได้รับการแจ้งเตือนทันที</AlertDescription>
          </Alert>
          <Alert variant="warning">
            <TriangleAlert />
            <AlertTitle>มี 5 รายการรอตรวจเกิน 3 วัน</AlertTitle>
            <AlertDescription>ตรวจให้เสร็จก่อนปิดภาคเรียน</AlertDescription>
          </Alert>
          <Alert variant="caution">
            <Info />
            <AlertTitle>ข้อมูลล่าสุดอาจยังไม่ครบ</AlertTitle>
            <AlertDescription>เตือนเบา: ควรรู้ ยังไม่ต้องรีบทำอะไร (caution)</AlertDescription>
          </Alert>
          <Alert variant="destructive">
            <CircleAlert />
            <AlertTitle>โหลดข้อมูลไม่สำเร็จ</AlertTitle>
            <AlertDescription>เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่</AlertDescription>
          </Alert>
          <Alert className="sm:col-span-2">
            <Info />
            <AlertTitle>แบบปกติ (default)</AlertTitle>
            <AlertDescription>ใช้กับข้อความทั่วไปที่ไม่ต้องเน้นสี</AlertDescription>
          </Alert>
        </Demo>
        <Demo label="Badge">
          <Badge variant="success">
            <CircleCheck />
            อนุมัติแล้ว
          </Badge>
          <Badge variant="warning">
            <Clock />
            รอตรวจ
          </Badge>
          <Badge variant="destructive">ไม่อนุมัติ</Badge>
          <Badge variant="caution">ควรรู้</Badge>
          <Badge variant="info">ข้อมูล</Badge>
          <Badge variant="soft">ชั้น ม.4</Badge>
          <Badge variant="neutral">ห้อง 1</Badge>
          <Badge variant="group">กลุ่ม จภ.</Badge>
          <Badge>สีหลัก</Badge>
          <Badge variant="secondary">รอง</Badge>
          <Badge variant="outline">ฉบับร่าง</Badge>
          <Badge variant="outline">
            <Check />
            มีไอคอน
          </Badge>
        </Demo>
        <div className="grid gap-6 sm:grid-cols-2">
          <Demo label="Progress" className="flex flex-col gap-4">
            <Progress value={72}>
              <ProgressLabel>กรอกข้อมูลแล้ว</ProgressLabel>
              <ProgressValue />
            </Progress>
            <Progress value={30} aria-label="อัปโหลดไฟล์" />
          </Demo>
          <Demo label="Skeleton / Spinner / Loading (ระหว่างโหลด)" className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/3" />
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner className="text-base text-primary" />
              กำลังโหลดข้อมูล
            </div>
            <Loading className="rounded-xl border py-8" detail="ใช้ตอนรอข้อมูลทั้งหน้าหรือทั้งการ์ด" />
          </Demo>
        </div>
        <Demo label="Avatar">
          <Avatar size="sm">
            <AvatarFallback>ส</AvatarFallback>
          </Avatar>
          <Avatar>
            <AvatarFallback>สช</AvatarFallback>
          </Avatar>
          <Avatar size="lg">
            <AvatarFallback>วภ</AvatarFallback>
          </Avatar>
          <AvatarGroup className="ml-3">
            <Avatar>
              <AvatarFallback>ธพ</AvatarFallback>
            </Avatar>
            <Avatar>
              <AvatarFallback>กม</AvatarFallback>
            </Avatar>
            <AvatarGroupCount>+3</AvatarGroupCount>
          </AvatarGroup>
        </Demo>
      </Section>

      <Section
        id="layout"
        title="Card / Tabs / Accordion"
        description="หัวหน้าทุกหน้าใช้ PageHeader (ไอคอน Bold Duotone ชื่อ คำอธิบาย และปุ่มหลักด้านขวา) เนื้อหาแต่ละก้อนของหน้าอยู่ใน Card ปุ่มของการ์ดวางที่ CardAction (มุมขวาบน) หรือ CardFooter แบ่งมุมมองในหน้าเดียวใช้ Tabs เนื้อหาที่พับได้ใช้ Accordion"
        imports={[
          'import { PageHeader } from "@/components/page-header"',
          'import { Card, CardHeader, CardTitle, CardDescription, CardAction, CardContent, CardFooter } from "@/components/ui/card"',
          'import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"',
          'import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion"',
        ]}
      >
        <PageHeader icon={NotebookPen} title="รายการของฉัน" description="เฉพาะรายการที่คุณสร้าง" meta="3 รายการ">
          <Button size="lg" className="w-full sm:w-auto">
            <Plus data-icon="inline-start" />
            เพิ่มรายการ
          </Button>
        </PageHeader>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "คำขอทั้งหมด", value: "330", note: "ปีการศึกษา 2569", icon: ClipboardList, tone: "bg-chart-1/12 text-chart-1" },
            { label: "รอตรวจ", value: "24", note: "เกิน 3 วัน 5 รายการ", icon: Clock, tone: "bg-chart-3/16 text-chart-3" },
            { label: "อนุมัติแล้ว", value: "87%", note: "288 จาก 330 รายการ", icon: CircleCheck, tone: "bg-chart-2/14 text-chart-2" },
          ].map((stat) => (
            <Card key={stat.label} size="sm">
              <CardHeader>
                <CardDescription>{stat.label}</CardDescription>
                <CardTitle className="text-2xl! tabular-nums">{stat.value}</CardTitle>
                <CardAction>
                  <span className={`grid size-9 place-items-center rounded-xl ${stat.tone}`}>
                    <stat.icon className="size-[18px]" />
                  </span>
                </CardAction>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">{stat.note}</CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader>
            <CardTitle>การ์ดมาตรฐาน</CardTitle>
            <CardDescription>หัวข้อ คำอธิบาย ปุ่มมุมขวาบน เนื้อหา และส่วนท้าย</CardDescription>
            <CardAction>
              <Button variant="outline" size="sm">
                <Plus data-icon="inline-start" />
                เพิ่ม
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="text-sm">เนื้อหาของการ์ด</CardContent>
          <CardFooter className="justify-end gap-2">
            <Button variant="outline">ยกเลิก</Button>
            <Button>บันทึก</Button>
          </CardFooter>
        </Card>
        <div className="grid gap-6 sm:grid-cols-2">
          <Demo label="Tabs" className="flex flex-col gap-4">
            <Tabs defaultValue="all">
              <TabsList>
                <TabsTrigger value="all">ทั้งหมด</TabsTrigger>
                <TabsTrigger value="pending">รอตรวจ</TabsTrigger>
                <TabsTrigger value="done">เสร็จแล้ว</TabsTrigger>
              </TabsList>
              <TabsContent value="all" className="text-sm text-muted-foreground">
                รายการทั้งหมด 330 รายการ
              </TabsContent>
              <TabsContent value="pending" className="text-sm text-muted-foreground">
                รอตรวจ 24 รายการ
              </TabsContent>
              <TabsContent value="done" className="text-sm text-muted-foreground">
                เสร็จแล้ว 306 รายการ
              </TabsContent>
            </Tabs>
            <Tabs defaultValue="info">
              <TabsList variant="line">
                <TabsTrigger value="info">ข้อมูล</TabsTrigger>
                <TabsTrigger value="history">ประวัติ</TabsTrigger>
              </TabsList>
              <TabsContent value="info" className="text-sm text-muted-foreground">
                แบบเส้น (variant="line")
              </TabsContent>
              <TabsContent value="history" className="text-sm text-muted-foreground">
                ประวัติการแก้ไข
              </TabsContent>
            </Tabs>
          </Demo>
          <Demo label="Accordion" className="flex flex-col">
            <Accordion defaultValue={["who"]}>
              <AccordionItem value="who">
                <AccordionTrigger>ใครยื่นคำขอได้บ้าง</AccordionTrigger>
                <AccordionContent>ครูและบุคลากรทุกคนที่เข้าสู่ระบบผ่านระบบกลาง</AccordionContent>
              </AccordionItem>
              <AccordionItem value="edit">
                <AccordionTrigger>แก้ไขหลังยื่นได้หรือไม่</AccordionTrigger>
                <AccordionContent>แก้ไขได้จนกว่าผู้ตรวจจะเปิดรายการ</AccordionContent>
              </AccordionItem>
              <AccordionItem value="time">
                <AccordionTrigger>ใช้เวลาตรวจกี่วัน</AccordionTrigger>
                <AccordionContent>ปกติไม่เกิน 3 วันทำการ</AccordionContent>
              </AccordionItem>
            </Accordion>
          </Demo>
        </div>
      </Section>

      <Section
        id="table"
        title="ตาราง"
        description="ตัวเลขชิดขวาและใช้ tabular-nums ปุ่มในแถวใช้ ghost ขนาด icon-sm พร้อม aria-label รายการเกินหนึ่งหน้าใช้ Pagination (API แบ่งหน้าด้วย page, page_size) บนโทรศัพท์แต่ละแถวกลายเป็นการ์ดเอง: ใส่ label ที่ TableCell ให้ตรงกับหัวคอลัมน์ ช่องปุ่มใส่ actions"
        imports={[
          'import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table"',
          'import { Pagination, PaginationContent, PaginationItem, PaginationLink, … } from "@/components/ui/pagination"',
        ]}
      >
        <Table>
          <TableCaption>คำขอล่าสุด (ข้อมูลสมมติ)</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>เลขที่</TableHead>
              <TableHead>รายการ</TableHead>
              <TableHead>ผู้ยื่น</TableHead>
              <TableHead>สถานะ</TableHead>
              <TableHead className="text-right">จำนวนเงิน (บาท)</TableHead>
              <TableHead className="w-20" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {ROWS.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-medium max-sm:order-first">{row.title}</TableCell>
                <TableCell label="เลขที่" className="font-mono text-xs">{row.id}</TableCell>
                <TableCell label="ผู้ยื่น">{row.owner}</TableCell>
                <TableCell label="สถานะ">
                  <Badge variant={STATUS_VARIANT[row.status]}>{row.status}</Badge>
                </TableCell>
                <TableCell label="จำนวนเงิน (บาท)" className="text-right tabular-nums">{row.amount === 0 ? "-" : row.amount.toLocaleString("th-TH")}</TableCell>
                <TableCell actions>
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon-sm" aria-label={`แก้ไข ${row.id}`}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`ลบ ${row.id}`}>
                      <Trash2 />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious href="#table" text="ก่อนหน้า" aria-label="หน้าก่อนหน้า" onClick={(event) => goToPage(event, page - 1)} />
            </PaginationItem>
            {Array.from({ length: TOTAL_PAGES }, (_, index) => index + 1).map((number) => (
              <PaginationItem key={number}>
                <PaginationLink href="#table" isActive={number === page} onClick={(event) => goToPage(event, number)}>
                  {number}
                </PaginationLink>
              </PaginationItem>
            ))}
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
            <PaginationItem>
              <PaginationNext href="#table" text="ถัดไป" aria-label="หน้าถัดไป" onClick={(event) => goToPage(event, page + 1)} />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </Section>

      <Section
        id="chart"
        title="กราฟ"
        description="ใช้ ChartContainer ครอบกราฟของ recharts กำหนดชื่อและสีของแต่ละชุดข้อมูลใน config (สี var(--chart-1) ถึง var(--chart-5) ตามลำดับ) มีมากกว่าหนึ่งชุดข้อมูลต้องมี legend และไม่ใช้แกน Y สองแกน"
        imports={[
          'import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, type ChartConfig } from "@/components/ui/chart"',
          'import { Bar, BarChart, Line, LineChart, Area, AreaChart, Pie, PieChart, CartesianGrid, XAxis, YAxis } from "recharts"',
        ]}
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <Demo label="กราฟแท่ง: เปรียบเทียบจำนวนรายเดือน" className="block">
            <ChartContainer config={MONTHLY_CONFIG} className="h-64 w-full">
              <BarChart accessibilityLayer data={MONTHLY} barGap={2}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} width={28} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend itemSorter={null} content={<ChartLegendContent />} />
                <Bar dataKey="submitted" fill="var(--color-submitted)" radius={[4, 4, 0, 0]} maxBarSize={20} />
                <Bar dataKey="approved" fill="var(--color-approved)" radius={[4, 4, 0, 0]} maxBarSize={20} />
              </BarChart>
            </ChartContainer>
          </Demo>
          <Demo label="กราฟเส้น: แนวโน้มตามเวลา" className="block">
            <ChartContainer config={MONTHLY_CONFIG} className="h-64 w-full">
              <LineChart accessibilityLayer data={MONTHLY} margin={{ left: 4, right: 12, top: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} width={28} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend itemSorter={null} content={<ChartLegendContent />} />
                <Line dataKey="submitted" type="monotone" stroke="var(--color-submitted)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                <Line dataKey="approved" type="monotone" stroke="var(--color-approved)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ChartContainer>
          </Demo>
          <Demo label="กราฟพื้นที่: ปริมาณตามเวลา (ชุดข้อมูลเดียว ไม่ต้องมี legend)" className="block">
            <ChartContainer config={MONTHLY_CONFIG} className="h-64 w-full">
              <AreaChart accessibilityLayer data={MONTHLY} margin={{ left: 4, right: 12, top: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} width={28} />
                <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
                <Area dataKey="submitted" type="monotone" stroke="var(--color-submitted)" strokeWidth={2} fill="var(--color-submitted)" fillOpacity={0.15} />
              </AreaChart>
            </ChartContainer>
          </Demo>
          <Demo label="กราฟโดนัท: สัดส่วนของทั้งหมด (ไม่เกิน 5 ส่วน)" className="block">
            <ChartContainer config={BY_GROUP_CONFIG} className="h-64 w-full">
              <PieChart accessibilityLayer>
                <ChartTooltip content={<ChartTooltipContent nameKey="key" hideLabel />} />
                <ChartLegend itemSorter={null} content={<ChartLegendContent nameKey="key" />} />
                <Pie data={BY_GROUP} dataKey="count" nameKey="key" startAngle={90} endAngle={-270} innerRadius="55%" outerRadius="85%" paddingAngle={2} stroke="var(--card)" strokeWidth={2}>
                  {BY_GROUP.map((item) => (
                    <Cell key={item.key} fill={`var(--color-${item.key})`} />
                  ))}
                </Pie>
                <text x="50%" y="44%" textAnchor="middle" dominantBaseline="middle" className="fill-foreground text-2xl font-semibold">
                  {BY_GROUP_TOTAL}
                </text>
                <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" className="fill-muted-foreground text-xs">
                  คำขอทั้งหมด
                </text>
              </PieChart>
            </ChartContainer>
          </Demo>
        </div>
        <Demo label="ข้อมูลของกราฟในรูปตาราง (ควรมีให้ดูคู่กับกราฟเสมอ)" className="block">
          <Table cards={false}>
            <TableHeader>
              <TableRow>
                <TableHead>กลุ่มงาน</TableHead>
                <TableHead className="text-right">จำนวนคำขอ</TableHead>
                <TableHead className="text-right">สัดส่วน</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {BY_GROUP.map((item) => (
                <TableRow key={item.key}>
                  <TableCell>
                    <span className="mr-2 inline-block size-2.5 rounded-xs" style={{ background: `var(--chart-${BY_GROUP.indexOf(item) + 1})` }} />
                    {groupLabel(item.key)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{item.count}</TableCell>
                  <TableCell className="text-right tabular-nums">{Math.round((item.count / BY_GROUP_TOTAL) * 100)}%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Demo>
      </Section>
        </div>
      </div>
    </div>
  );
}
