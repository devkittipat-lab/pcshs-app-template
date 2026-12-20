"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, CircleAlert, Mail, Plus, School, Search, TriangleAlert, UserRound, Users } from "@/components/ui/icons";
import { add_manager_schema, MANAGER_CANDIDATE_LIMIT, type ManagerCandidate, type ManagerCandidateList, type ProblemDetails } from "@pcshs/shared";
import { Spinner } from "@/components/spinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { alert } from "@/lib/alert";
import type { ApiResult } from "@/lib/api-client";
import { spaceDev } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * กล่องเพิ่มผู้ดูแล ใช้ร่วมกันทุกระดับ (ผู้จัดการโรงเรียน / ผู้จัดการกลุ่ม / Dev) ที่หน้ากำหนดผู้ดูแล (managers-page.tsx)
 * เพิ่มได้สองทางด้วย Tabs: เลือกจากคนที่เคยเข้าใช้ (ค้นหาแบบรอ 0.3 วินาที) หรือพิมพ์อีเมลไว้ล่วงหน้า
 * ระดับที่ต่างกันส่งเข้ามาทาง props (ชื่อ คำอธิบาย ตัวเรียก API) ตัวกล่องไม่รู้ว่าเรียก endpoint ไหน
 */

const TAB_PICK = "pick";
const TAB_EMAIL = "email";
const SEARCH_DEBOUNCE_MS = 300;

/** ข้อความของผลที่ล้มเหลวตอนเพิ่ม (รหัสที่รู้จักให้ข้อความที่เข้าใจง่าย) */
function failureMessage(problem: ProblemDetails | null, level_name: string): string {
  if (!problem) return "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่";
  if (problem.code === "manager_exists") return spaceDev(`คนนี้เป็น${level_name}อยู่แล้ว`);
  if (problem.code === "user_not_found") return "ไม่พบบัญชีนี้ในระบบ อาจถูกลบไปแล้ว ลองค้นหาใหม่";
  if (problem.code === "forbidden") return "บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้";
  return problem.detail ?? problem.title;
}

/** รายการบัญชีที่เคยเข้าสู่ระบบ ให้กดเลือกได้ครั้งละหนึ่งคน (ใช้ร่วมกับ menu-access-page.tsx) */
export function CandidateList({ items, selected_id, onSelect }: { items: ManagerCandidate[]; selected_id: string | null; onSelect: (item: ManagerCandidate) => void }) {
  return (
    <ul className="grid max-h-72 grid-cols-1 gap-2 overflow-x-hidden overflow-y-auto" aria-label="บัญชีที่เคยเข้าใช้ระบบ">
      {items.map((item) => {
        const selected = item.user_id === selected_id;
        return (
          <li key={item.user_id}>
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(item)}
              className={cn(
                "flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50",
                selected && "border-primary bg-primary/5",
              )}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <UserRound className="size-[18px]" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{item.name}</span>
                {item.email ? <span className="block truncate text-xs text-muted-foreground">{item.email}</span> : null}
                {item.school_name ? (
                  <span className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                    <School className="size-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.school_name}</span>
                  </span>
                ) : null}
              </span>
              {selected ? <Check className="size-5 shrink-0 text-primary" aria-hidden="true" /> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export type AddManagerDialogProps = {
  /** ชื่อระดับที่จะเพิ่ม เช่น "ผู้จัดการโรงเรียน" (ใช้ในหัวกล่องและข้อความ) */
  level_name: string;
  /** อธิบายว่าระดับนี้เห็นข้อมูลอะไร (ใต้หัวกล่อง) */
  description: string;
  /** อธิบายใต้ช่องอีเมล (ได้สิทธิ์เมื่อไหร่ ผูกกับอะไร) */
  email_hint: string;
  /** true = ระดับที่ผูกกับโรงเรียนของบัญชี (ผู้จัดการโรงเรียน) เตือนเมื่อเลือกบัญชีที่ไม่สังกัดโรงเรียน */
  needs_school?: boolean;
  /** ค้นบัญชีที่เคยเข้าสู่ระบบและยังไม่มีระดับนี้ */
  search: (q: string) => Promise<ApiResult<ManagerCandidateList>>;
  /** เพิ่มด้วย user_id หรือ email คืนผลที่บอกได้ว่าเป็น pending หรือไม่ */
  add: (input: { user_id: string } | { email: string }) => Promise<ApiResult<{ pending: boolean }>>;
  onClose: () => void;
  onAdded: () => void;
  onUnauthenticated: (result: ApiResult<unknown>) => boolean;
};

export function AddManagerDialog({ level_name, description, email_hint, needs_school = false, search, add, onClose, onAdded, onUnauthenticated }: AddManagerDialogProps) {
  const [tab, set_tab] = useState<string>(TAB_PICK);
  const [query, set_query] = useState("");
  const [candidates, set_candidates] = useState<ManagerCandidate[] | null>(null);
  const [search_error, set_search_error] = useState<string | null>(null);
  const [selected, set_selected] = useState<ManagerCandidate | null>(null);
  const [email, set_email] = useState("");
  const [email_error, set_email_error] = useState<string | null>(null);
  const [form_error, set_form_error] = useState<string | null>(null);
  const [saving, set_saving] = useState(false);
  // เลขคำขอค้นหาล่าสุด: ผลของคำขอเก่าที่กลับมาช้ากว่าไม่นำมาแสดงทับ
  const search_seq = useRef(0);
  const [retry, set_retry] = useState(0);
  // search เป็นฟังก์ชันที่พ่อสร้างใหม่ทุกครั้งที่เรนเดอร์ เก็บไว้ใน ref ไม่ให้ effect ค้นหาซ้ำโดยไม่ตั้งใจ
  const search_ref = useRef(search);
  search_ref.current = search;

  useEffect(() => {
    const seq = ++search_seq.current;
    const timer = window.setTimeout(
      async () => {
        const result = await search_ref.current(query.trim());
        if (seq !== search_seq.current) return;
        if (onUnauthenticated(result)) return;
        if (result.ok) {
          set_candidates(result.data.items);
          set_search_error(null);
          set_selected(null);
        } else {
          set_candidates(null);
          set_search_error(failureMessage(result.problem, level_name));
        }
      },
      // เปิดครั้งแรก (ช่องว่าง) ค้นทันที พิมพ์ต่อรอ 0.3 วินาที
      query === "" ? 0 : SEARCH_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [query, retry, onUnauthenticated, level_name]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    set_form_error(null);
    let input: { user_id: string } | { email: string };
    if (tab === TAB_PICK) {
      if (!selected) return;
      input = { user_id: selected.user_id };
    } else {
      const parsed = add_manager_schema.safeParse({ email });
      if (!parsed.success || !("email" in parsed.data)) return set_email_error("อีเมลไม่ถูกต้อง ตรวจรูปแบบอีกครั้ง เช่น somchai@school.ac.th");
      set_email_error(null);
      input = { email: parsed.data.email };
    }
    set_saving(true);
    const result = await add(input);
    set_saving(false);
    if (onUnauthenticated(result)) return;
    if (result.ok) {
      alert.success(spaceDev(`เพิ่ม${level_name}แล้ว`), result.data.pending ? "จะได้สิทธิ์เมื่อเข้าสู่ระบบด้วยอีเมลนี้" : undefined);
      return onAdded();
    }
    set_form_error(failureMessage(result.problem, level_name));
  }

  const can_submit = tab === TAB_PICK ? selected !== null : email.trim() !== "";

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form noValidate onSubmit={(event) => void submit(event)} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{spaceDev(`เพิ่ม${level_name}`)}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>

          <Tabs
            value={tab}
            onValueChange={(value) => {
              set_tab(String(value));
              set_form_error(null);
            }}
          >
            <TabsList className="w-full" aria-label={spaceDev(`วิธีเพิ่ม${level_name}`)}>
              <TabsTrigger value={TAB_PICK}>
                <Users />
                <span className="sm:hidden">คนที่เคยเข้าใช้</span>
                <span className="hidden sm:inline">เลือกจากคนที่เคยเข้าใช้</span>
              </TabsTrigger>
              <TabsTrigger value={TAB_EMAIL}>
                <Mail />
                <span className="sm:hidden">ใช้อีเมล</span>
                <span className="hidden sm:inline">เพิ่มด้วยอีเมล</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value={TAB_PICK} className="grid gap-3 pt-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  value={query}
                  onChange={(event) => set_query(event.target.value)}
                  maxLength={100}
                  placeholder="ค้นหาจากชื่อหรืออีเมล"
                  aria-label="ค้นหาจากชื่อหรืออีเมล"
                  className="pl-8"
                />
              </div>
              {search_error ? (
                <div className="flex flex-col items-center gap-2 py-6 text-center">
                  <p className="text-sm text-destructive">{search_error}</p>
                  <Button type="button" variant="outline" size="sm" className="cursor-pointer" onClick={() => set_retry((value) => value + 1)}>
                    ลองใหม่
                  </Button>
                </div>
              ) : candidates === null ? (
                <div className="grid gap-2" role="status" aria-label="กำลังค้นหา">
                  {[0, 1, 2].map((index) => (
                    <Skeleton key={index} className="h-[4.25rem] rounded-xl" />
                  ))}
                </div>
              ) : candidates.length === 0 ? (
                <div className="flex flex-col items-center gap-1 py-6 text-center">
                  <p className="font-medium">{query.trim() ? "ไม่พบคนที่ค้นหา" : "ยังไม่มีคนให้เลือก"}</p>
                  <p className="text-sm text-muted-foreground">
                    {query.trim() ? "ลองพิมพ์ชื่อหรืออีเมลอื่น หรือใช้แท็บ “เพิ่มด้วยอีเมล” ถ้าเขายังไม่เคยเข้าใช้ระบบนี้" : spaceDev(`คนที่เข้าใช้ระบบนี้และยังไม่เป็น${level_name}จะแสดงที่นี่`)}
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground">
                    {query.trim() ? "ผลการค้นหา" : "คนที่เข้าสู่ระบบล่าสุด"}
                    {candidates.length >= MANAGER_CANDIDATE_LIMIT ? ` (แสดง ${MANAGER_CANDIDATE_LIMIT} คนแรก พิมพ์ค้นหาเพื่อให้แคบลง)` : ""}
                  </p>
                  <CandidateList items={candidates} selected_id={selected?.user_id ?? null} onSelect={(item) => set_selected(item)} />
                  {needs_school && selected && !selected.school_name ? (
                    <p className="flex items-start gap-1.5 text-xs text-warning">
                      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                      บัญชีนี้ไม่สังกัดโรงเรียนตามระบบกลาง จะยังไม่เห็นข้อมูลของโรงเรียนใดจนกว่าจะมีโรงเรียนสังกัด
                    </p>
                  ) : null}
                </>
              )}
            </TabsContent>

            <TabsContent value={TAB_EMAIL} className="pt-2">
              <FieldGroup>
                <Field data-invalid={Boolean(email_error)}>
                  <FieldLabel htmlFor="manager-email">{spaceDev(`อีเมลของ${level_name}`)}</FieldLabel>
                  <Input
                    id="manager-email"
                    type="email"
                    inputMode="email"
                    autoComplete="off"
                    value={email}
                    onChange={(event) => {
                      set_email(event.target.value);
                      set_email_error(null);
                    }}
                    maxLength={200}
                    placeholder="somchai@school.ac.th"
                    aria-invalid={Boolean(email_error)}
                  />
                  <FieldError>{email_error}</FieldError>
                  <FieldDescription>{email_hint} ให้ตรวจอีเมลให้ถูกต้องก่อนเพิ่ม ต้องเป็นอีเมลเดียวกับที่ใช้เข้าสู่ระบบกลาง</FieldDescription>
                </Field>
              </FieldGroup>
            </TabsContent>
          </Tabs>

          {form_error ? (
            <Alert variant="destructive">
              <CircleAlert aria-hidden="true" />
              <AlertTitle>เพิ่มไม่สำเร็จ</AlertTitle>
              <AlertDescription>{form_error}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" className="cursor-pointer" onClick={onClose}>
              ยกเลิก
            </Button>
            <Button type="submit" className="cursor-pointer" disabled={saving || !can_submit}>
              {saving ? <Spinner /> : <Plus data-icon="inline-start" />}
              {saving ? "กำลังเพิ่ม…" : spaceDev(`เพิ่มเป็น${level_name}`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
