"use client";

import { useState, type ReactNode } from "react";
import { Plus, Trash2 } from "@/components/ui/icons";
import { about_schema, type AboutContact, type AboutInfo, type AboutLink, type AboutRelease } from "@pcshs/shared";
import { Spinner } from "@/components/spinner";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";

/** ฟอร์มเก็บรายการแบบข้อความหลายบรรทัด (หนึ่งบรรทัด = หนึ่งรายการ) แล้วแยกเป็น array ตอนบันทึก */
type Draft = {
  description: string;
  owner: string;
  organization: string;
  features: string;
  audience: string;
  contacts: AboutContact[];
  links: AboutLink[];
  releases: Array<Omit<AboutRelease, "changes"> & { changes: string }>;
};

const toLines = (text: string) =>
  text
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);

function toDraft(about: AboutInfo): Draft {
  return {
    description: about.description,
    owner: about.owner,
    organization: about.organization,
    features: about.features.join("\n"),
    audience: about.audience.join("\n"),
    contacts: about.contacts.map((contact) => ({ ...contact })),
    links: about.links.map((link) => ({ ...link })),
    releases: about.releases.map((release) => ({ version: release.version, date: release.date, changes: release.changes.join("\n") })),
  };
}

function fromDraft(draft: Draft) {
  return {
    description: draft.description,
    owner: draft.owner,
    organization: draft.organization,
    features: toLines(draft.features),
    audience: toLines(draft.audience),
    contacts: draft.contacts,
    links: draft.links,
    releases: draft.releases.map((release) => ({ ...release, changes: toLines(release.changes) })),
  };
}

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());

/** ชื่อช่องภาษาไทยสำหรับข้อความแจ้งข้อผิดพลาด (ตามส่วนแรกของ path ที่ schema รายงาน) */
const SECTION_NAMES: Record<string, string> = {
  description: "คำอธิบาย",
  owner: "เจ้าของระบบ",
  organization: "หน่วยงาน",
  features: "สิ่งที่ระบบทำได้",
  audience: "ผู้ใช้ระบบ",
  contacts: "ผู้ติดต่อ",
  links: "ลิงก์",
  releases: "ประวัติการปรับปรุง",
};

function Section({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-3 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{title}</h3>
          {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

function AddButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick}>
      <Plus data-icon="inline-start" />
      {children}
    </Button>
  );
}

/** การ์ดของหนึ่งรายการ (ผู้ติดต่อ / ลิงก์ / เวอร์ชัน): หัวการ์ดมีชื่อกับปุ่มลบ ช่องกรอกใช้ความกว้างเต็มการ์ด */
function ItemCard({ title, onRemove, children }: { title: string; onRemove: () => void; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-muted/30">
      <div className="flex items-center justify-between gap-2 border-b border-border py-1 pr-1 pl-3">
        <span className="text-xs font-medium text-muted-foreground">{title}</span>
        <RemoveButton label={`ลบ ${title}`} onClick={onRemove} />
      </div>
      <div className="grid gap-2 p-3 sm:grid-cols-2">{children}</div>
    </div>
  );
}

function RemoveButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button type="button" variant="ghost" size="icon-sm" className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive" aria-label={label} onClick={onClick}>
      <Trash2 />
    </Button>
  );
}

type AboutEditorProps = {
  about: AboutInfo;
  onClose: () => void;
  /** บันทึกเนื้อหา คืนข้อความข้อผิดพลาดเมื่อไม่สำเร็จ (null = สำเร็จ ผู้เรียกปิดฟอร์มเอง) */
  onSave: (content: AboutInfo) => Promise<string | null>;
};

/** ฟอร์มแก้หน้า "เกี่ยวกับ" (แผ่นด้านข้าง): แก้ครบทุกส่วนแล้วบันทึกทับทั้งหน้า ตรวจด้วย about_schema ก่อนส่ง */
export function AboutEditor({ about, onClose, onSave }: AboutEditorProps) {
  const [draft, set_draft] = useState<Draft>(() => toDraft(about));
  const [error, set_error] = useState<string | null>(null);
  const [saving, set_saving] = useState(false);

  const patch = (changes: Partial<Draft>) => set_draft((current) => ({ ...current, ...changes }));
  function patchItem<K extends "contacts" | "links" | "releases">(key: K, index: number, changes: Partial<Draft[K][number]>) {
    set_draft((current) => ({ ...current, [key]: current[key].map((item, i) => (i === index ? { ...item, ...changes } : item)) }));
  }
  function removeItem(key: "contacts" | "links" | "releases", index: number) {
    set_draft((current) => ({ ...current, [key]: current[key].filter((_item, i) => i !== index) }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = about_schema.safeParse(fromDraft(draft));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const section = SECTION_NAMES[String(issue?.path[0])] ?? "ข้อมูล";
      const row = typeof issue?.path[1] === "number" ? ` รายการที่ ${issue.path[1] + 1}` : "";
      return set_error(`${section}${row}: กรอกไม่ครบหรือรูปแบบไม่ถูกต้อง (ชื่อและหัวข้อห้ามว่าง ลิงก์ต้องขึ้นต้นด้วย https:// อีเมลต้องถูกรูปแบบ)`);
    }
    set_error(null);
    set_saving(true);
    const failure = await onSave(parsed.data);
    set_saving(false);
    if (failure) set_error(failure);
  }

  return (
    <Sheet open onOpenChange={(open) => !open && !saving && onClose()}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <SheetHeader className="border-b border-border pr-12">
            <SheetTitle>แก้ไขหน้าเกี่ยวกับ</SheetTitle>
            <SheetDescription>ทุกคนที่เข้าสู่ระบบอ่านหน้านี้ได้ ห้ามใส่ข้อมูลลับ ช่องที่เว้นว่างจะไม่แสดง</SheetDescription>
          </SheetHeader>

          <div className="grid min-h-0 flex-1 content-start gap-5 overflow-y-auto overscroll-contain p-4 sm:p-5">
            <Section title="ข้อมูลทั่วไป">
              <Field>
                <FieldLabel htmlFor="about-description">คำอธิบายระบบ</FieldLabel>
                <Textarea id="about-description" rows={3} maxLength={1000} value={draft.description} onChange={(event) => patch({ description: event.target.value })} />
                <FieldDescription>ระบบนี้คืออะไร ทำอะไรได้ 1-3 ประโยค</FieldDescription>
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="about-owner">เจ้าของระบบ</FieldLabel>
                  <Input id="about-owner" maxLength={150} placeholder="เช่น กลุ่มบริหารงานบุคคล" value={draft.owner} onChange={(event) => patch({ owner: event.target.value })} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="about-organization">หน่วยงาน</FieldLabel>
                  <Input id="about-organization" maxLength={200} value={draft.organization} onChange={(event) => patch({ organization: event.target.value })} />
                </Field>
              </div>
            </Section>

            <Section title="ระบบนี้ทำอะไรได้" hint="พิมพ์บรรทัดละหนึ่งรายการ">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="about-features">สิ่งที่ระบบทำได้</FieldLabel>
                  <Textarea id="about-features" rows={5} value={draft.features} onChange={(event) => patch({ features: event.target.value })} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="about-audience">ผู้ใช้ระบบ</FieldLabel>
                  <Textarea id="about-audience" rows={5} value={draft.audience} onChange={(event) => patch({ audience: event.target.value })} />
                </Field>
              </div>
            </Section>

            <Section
              title="ผู้ติดต่อ"
              hint="ชื่อและหน้าที่ต้องกรอก ช่องอื่นเว้นได้"
              action={<AddButton onClick={() => patch({ contacts: [...draft.contacts, { role: "ผู้ดูแลระบบ", name: "", email: "", phone: "", line: "" }] })}>เพิ่มผู้ติดต่อ</AddButton>}
            >
              {draft.contacts.length === 0 ? <p className="text-sm text-muted-foreground">ยังไม่มีผู้ติดต่อ</p> : null}
              {draft.contacts.map((contact, index) => (
                <ItemCard key={index} title={`ผู้ติดต่อ ${index + 1}`} onRemove={() => removeItem("contacts", index)}>
                  <Input aria-label={`ชื่อผู้ติดต่อ ${index + 1}`} placeholder="ชื่อ" value={contact.name} onChange={(event) => patchItem("contacts", index, { name: event.target.value })} />
                  <Input aria-label={`หน้าที่ ${index + 1}`} placeholder="หน้าที่" value={contact.role} onChange={(event) => patchItem("contacts", index, { role: event.target.value })} />
                  <Input aria-label={`อีเมล ${index + 1}`} type="email" placeholder="อีเมล" value={contact.email} onChange={(event) => patchItem("contacts", index, { email: event.target.value })} />
                  <Input aria-label={`โทรศัพท์ ${index + 1}`} placeholder="โทรศัพท์" value={contact.phone} onChange={(event) => patchItem("contacts", index, { phone: event.target.value })} />
                  <Input aria-label={`LINE ${index + 1}`} placeholder="LINE ID หรือชื่อกลุ่ม" className="sm:col-span-2" value={contact.line} onChange={(event) => patchItem("contacts", index, { line: event.target.value })} />
                </ItemCard>
              ))}
            </Section>

            <Section
              title="คู่มือและลิงก์ที่เกี่ยวข้อง"
              hint="ลิงก์ต้องขึ้นต้นด้วย https://"
              action={<AddButton onClick={() => patch({ links: [...draft.links, { title: "", href: "", description: "" }] })}>เพิ่มลิงก์</AddButton>}
            >
              {draft.links.length === 0 ? <p className="text-sm text-muted-foreground">ยังไม่มีลิงก์</p> : null}
              {draft.links.map((link, index) => (
                <ItemCard key={index} title={`ลิงก์ ${index + 1}`} onRemove={() => removeItem("links", index)}>
                  <Input aria-label={`ชื่อลิงก์ ${index + 1}`} placeholder="ชื่อลิงก์ เช่น คู่มือการใช้งาน" value={link.title} onChange={(event) => patchItem("links", index, { title: event.target.value })} />
                  <Input aria-label={`ที่อยู่ลิงก์ ${index + 1}`} type="url" placeholder="https://" value={link.href} onChange={(event) => patchItem("links", index, { href: event.target.value })} />
                  <Input aria-label={`คำอธิบายลิงก์ ${index + 1}`} placeholder="คำอธิบายสั้นๆ (เว้นได้)" className="sm:col-span-2" value={link.description} onChange={(event) => patchItem("links", index, { description: event.target.value })} />
                </ItemCard>
              ))}
            </Section>

            <Section
              title="ประวัติการปรับปรุง"
              hint="เรียงจากใหม่ไปเก่า รายการเปลี่ยนแปลงพิมพ์บรรทัดละหนึ่งข้อ"
              action={<AddButton onClick={() => patch({ releases: [{ version: "", date: today(), changes: "" }, ...draft.releases] })}>เพิ่มเวอร์ชัน</AddButton>}
            >
              {draft.releases.length === 0 ? <p className="text-sm text-muted-foreground">ยังไม่มีประวัติ</p> : null}
              {draft.releases.map((release, index) => (
                <ItemCard key={index} title={`เวอร์ชัน ${index + 1}`} onRemove={() => removeItem("releases", index)}>
                  <Input aria-label={`เวอร์ชัน ${index + 1}`} placeholder="เวอร์ชัน เช่น 1.2.0" value={release.version} onChange={(event) => patchItem("releases", index, { version: event.target.value })} />
                  <DatePicker value={release.date} onChange={(date) => patchItem("releases", index, { date })} />
                  <Textarea aria-label={`รายการเปลี่ยนแปลง ${index + 1}`} rows={3} placeholder="สิ่งที่เปลี่ยน บรรทัดละหนึ่งข้อ" className="sm:col-span-2" value={release.changes} onChange={(event) => patchItem("releases", index, { changes: event.target.value })} />
                </ItemCard>
              ))}
            </Section>
          </div>

          <SheetFooter className="border-t border-border bg-popover pb-[max(1rem,env(safe-area-inset-bottom))]">
            {error ? <FieldError>{error}</FieldError> : null}
            <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
              <Button type="button" variant="outline" size="lg" disabled={saving} onClick={onClose}>
                ยกเลิก
              </Button>
              <Button type="submit" size="lg" disabled={saving}>
                {saving ? <Spinner /> : null}
                บันทึก
              </Button>
            </div>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
