"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Building2, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Clock, Inbox, NotebookPen, Pencil, Plus, School, Trash2, type AppIcon } from "@/components/ui/icons";
import {
  EXAMPLE_DETAIL_MAX_LENGTH,
  EXAMPLE_STATUSES,
  EXAMPLE_STATUS_LABELS,
  EXAMPLE_TITLE_MAX_LENGTH,
  type Example,
  type ExampleSchool,
  type ExampleScope,
  type ExampleStatus,
  type Page,
  type ProblemDetails,
  type Resource,
} from "@pcshs/shared";
import { useAccess } from "@/components/dashboard/access-provider";
import { useSessionUser } from "@/components/dashboard/auth-gate";
import { FADE_IN, FadeIn, Loading } from "@/components/spinner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Combobox, type ComboboxItem } from "@/components/ui/combobox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/page-header";
import { alert } from "@/lib/alert";
import type { ApiResult } from "@/lib/api-client";
import { createExample, deleteExample, listExampleSchools, listExamples, updateExample } from "@/lib/examples-client";
import { formatDateTime } from "@/lib/format";
import { currentPath, loginPagePath } from "@/lib/login-links";

/**
 * หน้าระบบตัวอย่าง: รายการ (แบ่งหน้า + กรองสถานะ) เพิ่ม แก้ไข ลบ ตามสิทธิ์ที่ได้จากระบบกลาง
 * ใช้ชิ้นส่วนเดียวแสดงข้อมูลสามระดับ (prop `scope` ตรงกับ query ของ GET /examples ดู examples.ts ใน @pcshs/shared):
 *   mine   /dashboard/examples          รายการที่ฉันสร้าง
 *   school /dashboard/school/examples   ทุกรายการของโรงเรียนฉัน (ห่อด้วย RequireAccess school_manager)
 *   all    /dashboard/group/examples    ทุกโรงเรียน + ตัวกรองโรงเรียน (ห่อด้วย RequireAccess group_manager)
 * ปุ่มที่ไม่มีสิทธิ์ซ่อนไว้เพื่อความสะดวก แต่ API ตรวจสิทธิ์และจำกัดข้อมูลตามระดับเองทุกคำขอ
 * ระบบงานใหม่ลอกไฟล์นี้เป็นจุดเริ่มต้นได้ (เปลี่ยนชื่อชนิดข้อมูล ฟิลด์ และตัวเรียก API)
 */

const PAGE_SIZE = 20;
/** รายการของ Select สถานะในฟอร์ม (ส่งเข้า items เพื่อให้ช่องแสดงชื่อภาษาไทย) */
const STATUS_ITEMS = EXAMPLE_STATUSES.map((value) => ({ value, label: EXAMPLE_STATUS_LABELS[value] }));
/** ค่าของแท็บ "ทุกสถานะ" ในตัวกรอง */
const ALL_STATUSES = "all";
/** ค่าของตัวเลือก "ทุกโรงเรียน" ในตัวกรองโรงเรียน */
const ALL_SCHOOLS = "";

type ScopeConfig = {
  icon: AppIcon;
  title: string;
  /** สิทธิ์ที่ใช้แก้/ลบรายการในหน้านี้ (mine ใช้สิทธิ์ example เดิม ส่วนผู้จัดการแก้/ลบได้ทุกแถวในขอบเขตของตน) */
  manage: Resource;
  loading: string;
  empty: string;
  /** แสดงคอลัมน์ผู้สร้าง / โรงเรียน */
  show_creator: boolean;
  show_school: boolean;
};

const SCOPES: Record<ExampleScope, ScopeConfig> = {
  mine: { icon: NotebookPen, title: "รายการของฉัน", manage: "example", loading: "กำลังดึงรายการของคุณ", empty: "ยังไม่มีรายการที่คุณสร้าง", show_creator: false, show_school: false },
  school: { icon: School, title: "รายการของโรงเรียน", manage: "school_manager", loading: "กำลังดึงรายการของโรงเรียนคุณ", empty: "โรงเรียนของคุณยังไม่มีรายการ", show_creator: true, show_school: false },
  all: { icon: Building2, title: "รายการทุกโรงเรียน", manage: "group_manager", loading: "กำลังดึงรายการของทุกโรงเรียน", empty: "ยังไม่มีรายการในโรงเรียนใดเลย", show_creator: true, show_school: true },
};

function StatusBadge({ status }: { status: ExampleStatus }) {
  return (
    <Badge variant={status === "done" ? "success" : "warning"}>
      {status === "done" ? <CircleCheck /> : <Clock />}
      {EXAMPLE_STATUS_LABELS[status]}
    </Badge>
  );
}

/** ข้อความที่แสดงเมื่อคำขอไม่สำเร็จ (ใช้ title ภาษาไทยจาก API ถ้ามี) */
function problemMessage(problem: ProblemDetails | null): string {
  if (!problem) return "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่";
  if (problem.code === "school_required") return "บัญชีนี้ไม่สังกัดโรงเรียน ระบบนี้แยกข้อมูลตามโรงเรียนจึงใช้งานไม่ได้";
  if (problem.code === "school_not_found") return "ไม่พบโรงเรียนนี้ในระบบ ต้องมีคนของโรงเรียนนั้นเคยเข้าสู่ระบบก่อน";
  if (problem.code === "forbidden") return "บัญชีนี้ไม่มีสิทธิ์ดูข้อมูลระดับนี้";
  return problem.detail ?? problem.title;
}

type FormState = { mode: "create" } | { mode: "edit"; item: Example };

export function ExamplesPage({ scope = "mine" }: { scope?: ExampleScope }) {
  const router = useRouter();
  const user = useSessionUser();
  const { can } = useAccess();
  const config = SCOPES[scope];
  const [page, set_page] = useState(1);
  const [status, set_status] = useState<ExampleStatus | "">("");
  const [school_id, set_school_id] = useState(ALL_SCHOOLS);
  const [schools, set_schools] = useState<ExampleSchool[] | null>(null);
  const [data, set_data] = useState<Page<Example> | null>(null);
  const [error, set_error] = useState<string | null>(null);
  const [form, set_form] = useState<FormState | null>(null);

  /** ผลที่ไม่สำเร็จเพราะเซสชันหมด: พาไปหน้า login แล้วกลับมาหน้านี้ คืน true เมื่อจัดการแล้ว */
  const handleUnauthenticated = useCallback(
    (result: ApiResult<unknown>) => {
      if (result.ok || !result.unauthenticated) return false;
      router.replace(loginPagePath(currentPath()));
      return true;
    },
    [router],
  );

  const load = useCallback(async () => {
    const result = await listExamples({ page, page_size: PAGE_SIZE, scope, ...(status ? { status } : {}), ...(school_id ? { school_id } : {}) });
    if (handleUnauthenticated(result)) return;
    if (result.ok) {
      set_data(result.data);
      set_error(null);
    } else {
      set_error(problemMessage(result.problem));
    }
  }, [page, scope, status, school_id, handleUnauthenticated]);

  /** รายชื่อโรงเรียนของตัวกรอง (เฉพาะหน้าทุกโรงเรียน) โหลดไม่ได้ก็ยังดูรายการได้ แค่ไม่มีตัวกรอง */
  const loadSchools = useCallback(async () => {
    if (scope !== "all") return;
    const result = await listExampleSchools();
    if (handleUnauthenticated(result)) return;
    if (result.ok) set_schools(result.data.items);
  }, [scope, handleUnauthenticated]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadSchools();
  }, [loadSchools]);

  async function deleteItem(item: Example) {
    if (!(await alert.confirmDelete(item.title, "รายการนี้จะถูกลบถาวร"))) return;
    const result = await deleteExample(item.id);
    if (handleUnauthenticated(result)) return;
    if (!result.ok) return void alert.error("ลบไม่สำเร็จ", problemMessage(result.problem));
    alert.success("ลบรายการแล้ว");
    void loadSchools();
    // ลบรายการสุดท้ายของหน้าท้าย: ถอยกลับหนึ่งหน้า
    if (data && data.items.length === 1 && page > 1) set_page(page - 1);
    else void load();
  }

  // เพิ่มได้เมื่อมีสิทธิ์เพิ่มของระบบงาน (จากส่วนกลาง) หรือของระดับที่หน้านี้แสดง (ผู้จัดการและ Dev) ตรงกับที่ API ตรวจ
  const can_create = can("example", "create") || can(config.manage, "create");
  const can_update = can(config.manage, "update");
  const can_delete = can(config.manage, "delete");
  const show_actions = can_update || can_delete;

  const description =
    scope === "mine"
      ? "เฉพาะรายการที่คุณสร้าง"
      : scope === "school"
        ? user.school_name
          ? `ทุกรายการของ${user.school_name}`
          : "บัญชีนี้ไม่สังกัดโรงเรียน"
        : "ทุกรายการของทุกโรงเรียนในกลุ่ม";

  // เลือกโรงเรียนตอนเพิ่มรายการได้เฉพาะหน้าทุกโรงเรียน และผู้มี group_manager: create (ผู้จัดการกลุ่มและ Dev) ตรงกับที่ API ตรวจ
  const can_pick_school = scope === "all" && can("group_manager", "create");

  // ตัวกรองโรงเรียน: ทุกโรงเรียน + โรงเรียนที่แอปรู้จัก (ชื่อพร้อมจำนวนรายการ)
  const school_items: ComboboxItem[] = [
    { value: ALL_SCHOOLS, label: "ทุกโรงเรียน", description: schools ? `${schools.reduce((sum, item) => sum + item.count, 0)} รายการ` : undefined },
    ...(schools ?? []).map((item) => ({ value: item.school_id, label: item.school_name ?? "ไม่ทราบชื่อโรงเรียน", description: `${item.count} รายการ`, keywords: item.school_id })),
  ];
  const filtered = status !== "" || school_id !== ALL_SCHOOLS;

  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader icon={config.icon} title={config.title} description={description}>
        {can_create ? (
          <Button type="button" size="lg" animate className="cursor-pointer px-4" onClick={() => set_form({ mode: "create" })}>
            <Plus data-icon="inline-start" />
            เพิ่มรายการ
          </Button>
        ) : null}
      </PageHeader>

      <Card>
        <CardHeader className="gap-3 sm:grid-cols-[1fr_auto]">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
            <Tabs
              value={status || ALL_STATUSES}
              onValueChange={(value) => {
                set_status(value === ALL_STATUSES ? "" : (value as ExampleStatus));
                set_page(1);
              }}
            >
              <TabsList aria-label="กรองตามสถานะ" className="max-sm:w-full">
                <TabsTrigger value={ALL_STATUSES}>ทุกสถานะ</TabsTrigger>
                {EXAMPLE_STATUSES.map((value) => (
                  <TabsTrigger key={value} value={value}>
                    {EXAMPLE_STATUS_LABELS[value]}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            {scope === "all" ? (
              <Combobox
                id="school-filter"
                items={school_items}
                value={school_id}
                onChange={(value) => {
                  set_school_id(value ?? ALL_SCHOOLS);
                  set_page(1);
                }}
                placeholder="ทุกโรงเรียน"
                search_placeholder="พิมพ์ชื่อโรงเรียน"
                empty_text="ไม่พบโรงเรียนที่ค้นหา"
                disabled={!schools}
                leading={<School className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                className="sm:w-80 [&_button]:h-10!"
              />
            ) : null}
          </div>
          {data ? (
            <div className="flex items-center sm:justify-end">
              <Badge variant="secondary" className="tabular-nums">
                {data.total} รายการ
              </Badge>
            </div>
          ) : null}
        </CardHeader>
        <CardContent>
          {error ? (
            <div className={`flex flex-col items-center gap-2 py-12 text-center ${FADE_IN}`}>
              <span className="grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
                <CircleAlert className="size-6" />
              </span>
              <p className="text-sm text-destructive">{error}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
                ลองใหม่
              </Button>
            </div>
          ) : !data ? (
            <Loading detail={config.loading} />
          ) : data.items.length === 0 ? (
            <div className={`flex flex-col items-center gap-2 py-12 text-center ${FADE_IN}`}>
              <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                <Inbox className="size-6" />
              </span>
              <p className="font-medium">{filtered ? "ไม่มีรายการที่ตรงกับตัวกรอง" : config.empty}</p>
              <p className="text-sm text-muted-foreground">
                {filtered ? "ลองเลือกสถานะหรือโรงเรียนอื่น" : can_create ? "เริ่มจากเพิ่มรายการแรก" : "เมื่อมีรายการจะแสดงที่นี่"}
              </p>
              {can_create && !filtered ? (
                <Button type="button" className="mt-1 cursor-pointer" onClick={() => set_form({ mode: "create" })}>
                  <Plus data-icon="inline-start" />
                  เพิ่มรายการ
                </Button>
              ) : null}
            </div>
          ) : (
            <FadeIn>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>เรื่อง</TableHead>
                    {config.show_school ? <TableHead>โรงเรียน</TableHead> : null}
                    <TableHead>สถานะ</TableHead>
                    {config.show_creator ? <TableHead>ผู้สร้าง</TableHead> : null}
                    <TableHead>แก้ไขล่าสุด</TableHead>
                    {show_actions ? <TableHead className="w-20 text-right">จัดการ</TableHead> : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="py-3 sm:max-w-72">
                        <div className="font-medium sm:truncate">{item.title}</div>
                        {item.detail ? <div className="text-xs text-muted-foreground sm:truncate">{item.detail}</div> : null}
                      </TableCell>
                      {config.show_school ? (
                        <TableCell label="โรงเรียน" className="text-muted-foreground max-sm:col-span-2 sm:max-w-64 sm:truncate">
                          {item.school_name ?? "ไม่ทราบชื่อโรงเรียน"}
                        </TableCell>
                      ) : null}
                      <TableCell label="สถานะ">
                        <StatusBadge status={item.status} />
                      </TableCell>
                      {config.show_creator ? (
                        <TableCell label="ผู้สร้าง">
                          <span className="flex items-center gap-2">
                            <Avatar size="sm">
                              <AvatarFallback className="bg-primary/10 text-primary">{item.creator_name.trim().slice(0, 1) || "?"}</AvatarFallback>
                            </Avatar>
                            <span className="min-w-0 sm:truncate">{item.creator_name}</span>
                          </span>
                        </TableCell>
                      ) : null}
                      <TableCell label="แก้ไขล่าสุด" className="text-muted-foreground tabular-nums">
                        {formatDateTime(item.updated_at)}
                      </TableCell>
                      {show_actions ? (
                        <TableCell actions className="text-right">
                          {can_update ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className="cursor-pointer"
                              aria-label={`แก้ไข ${item.title}`}
                              onClick={() => set_form({ mode: "edit", item })}
                            >
                              <Pencil />
                            </Button>
                          ) : null}
                          {can_delete ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className="cursor-pointer text-destructive hover:bg-destructive/10 hover:text-destructive"
                              aria-label={`ลบ ${item.title}`}
                              onClick={() => void deleteItem(item)}
                            >
                              <Trash2 />
                            </Button>
                          ) : null}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="mt-4 flex items-center justify-between border-t pt-4 text-sm text-muted-foreground">
                <span className="tabular-nums">
                  หน้า {data.page} จาก {Math.max(data.total_pages, 1)}
                </span>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => set_page(page - 1)}>
                    <ChevronLeft data-icon="inline-start" />
                    ก่อนหน้า
                  </Button>
                  <Button type="button" variant="outline" size="sm" disabled={page >= data.total_pages} onClick={() => set_page(page + 1)}>
                    ถัดไป
                    <ChevronRight data-icon="inline-end" />
                  </Button>
                </div>
              </div>
            </FadeIn>
          )}
        </CardContent>
      </Card>

      {form ? (
        <ExampleFormDialog
          state={form}
          schools={can_pick_school ? schools : null}
          default_school_id={school_id || user.school_id || ""}
          onClose={() => set_form(null)}
          onUnauthenticated={handleUnauthenticated}
          onSaved={() => {
            set_form(null);
            void load();
            void loadSchools();
          }}
        />
      ) : null}
    </div>
  );
}

type ExampleFormDialogProps = {
  state: FormState;
  /** รายชื่อโรงเรียนให้เลือกตอนเพิ่มรายการ null = เลือกไม่ได้ (บันทึกในโรงเรียนของผู้เพิ่ม) */
  schools: ExampleSchool[] | null;
  /** โรงเรียนที่เลือกไว้ให้ก่อน: โรงเรียนที่กรองอยู่ ไม่งั้นโรงเรียนของผู้เพิ่ม */
  default_school_id: string;
  onClose: () => void;
  onSaved: () => void;
  onUnauthenticated: (result: ApiResult<unknown>) => boolean;
};

/** ฟอร์มเพิ่ม/แก้ไขในกล่องโต้ตอบ: ข้อผิดพลาดรายช่อง (validation_error) แสดงใต้ช่องนั้น */
function ExampleFormDialog({ state, schools, default_school_id, onClose, onSaved, onUnauthenticated }: ExampleFormDialogProps) {
  const initial = state.mode === "edit" ? state.item : null;
  const [title, set_title] = useState(initial?.title ?? "");
  const [detail, set_detail] = useState(initial?.detail ?? "");
  const [status, set_status] = useState<ExampleStatus>(initial?.status ?? "draft");
  // เลือกโรงเรียนได้เฉพาะตอนเพิ่ม (รายการที่มีอยู่แล้วย้ายโรงเรียนไม่ได้)
  const pick_school = state.mode === "create" && schools !== null;
  const [school_id, set_school_id] = useState(schools?.some((item) => item.school_id === default_school_id) ? default_school_id : "");
  const school_items: ComboboxItem[] = (schools ?? []).map((item) => ({ value: item.school_id, label: item.school_name ?? "ไม่ทราบชื่อโรงเรียน", keywords: item.school_id }));
  const [field_errors, set_field_errors] = useState<Record<string, string>>({});
  const [saving, set_saving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    set_saving(true);
    const input = { title, detail, status };
    const result =
      state.mode === "edit" ? await updateExample(state.item.id, input) : await createExample(pick_school ? { ...input, school_id } : input);
    set_saving(false);
    if (onUnauthenticated(result)) return;
    if (result.ok) {
      alert.success(state.mode === "edit" ? "บันทึกการแก้ไขแล้ว" : "เพิ่มรายการแล้ว");
      return onSaved();
    }
    if (result.problem?.code === "validation_error" && result.problem.errors) {
      set_field_errors(Object.fromEntries(result.problem.errors.map((item) => [item.path, item.message])));
      return;
    }
    alert.error("บันทึกไม่สำเร็จ", problemMessage(result.problem));
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={(event) => void submit(event)} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{state.mode === "edit" ? "แก้ไขรายการ" : "เพิ่มรายการ"}</DialogTitle>
            <DialogDescription>
              {state.mode === "edit"
                ? `รายการของ${state.item.school_name ?? "โรงเรียนที่ไม่ทราบชื่อ"} ย้ายโรงเรียนไม่ได้`
                : pick_school
                  ? "เลือกโรงเรียนที่รายการนี้สังกัด"
                  : "บันทึกในโรงเรียนที่คุณสังกัด"}
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            {pick_school ? (
              <Field data-invalid={Boolean(field_errors.school_id)}>
                <FieldLabel htmlFor="example-school">โรงเรียน</FieldLabel>
                <Combobox
                  id="example-school"
                  items={school_items}
                  value={school_id}
                  onChange={(value) => set_school_id(value ?? "")}
                  placeholder="เลือกโรงเรียน"
                  search_placeholder="พิมพ์ชื่อโรงเรียน"
                  empty_text="ไม่พบโรงเรียนที่ค้นหา"
                  leading={<School className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                />
                <FieldDescription>มีเฉพาะโรงเรียนที่มีคนเคยเข้าสู่ระบบนี้แล้ว</FieldDescription>
                <FieldError>{field_errors.school_id}</FieldError>
              </Field>
            ) : null}
            <Field data-invalid={Boolean(field_errors.title)}>
              <FieldLabel htmlFor="example-title">เรื่อง</FieldLabel>
              <Input
                id="example-title"
                value={title}
                onChange={(event) => set_title(event.target.value)}
                maxLength={EXAMPLE_TITLE_MAX_LENGTH}
                required
                aria-invalid={Boolean(field_errors.title)}
              />
              <FieldError>{field_errors.title}</FieldError>
            </Field>
            <Field data-invalid={Boolean(field_errors.detail)}>
              <FieldLabel htmlFor="example-detail">รายละเอียด</FieldLabel>
              <Textarea
                id="example-detail"
                value={detail}
                onChange={(event) => set_detail(event.target.value)}
                maxLength={EXAMPLE_DETAIL_MAX_LENGTH}
                rows={4}
                aria-invalid={Boolean(field_errors.detail)}
              />
              <FieldError>{field_errors.detail}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="example-status">สถานะ</FieldLabel>
              <Select items={STATUS_ITEMS} value={status} onValueChange={(value) => value && set_status(value)}>
                <SelectTrigger id="example-status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              ยกเลิก
            </Button>
            <Button type="submit" disabled={saving || (pick_school && !school_id)}>
              {saving ? "กำลังบันทึก…" : "บันทึก"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
