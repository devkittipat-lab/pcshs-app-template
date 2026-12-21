---
name: ui-dev
description: ทำหรือแก้หน้าจอของเว็บ Next.js 16 ในโปรเจกต์นี้ (apps/web) ให้ใช้ได้ทั้ง desktop และมือถือ โดยประกอบจากชุด UI กลางก่อน ใช้เมื่อผู้ใช้ขอเพิ่มหน้า แก้หน้า ปรับหน้าตา ทำฟอร์ม ตาราง ปุ่ม เมนู หรือพูดถึง UI / UX / หน้าจอ / มือถือ / responsive / component / คัดหน้าจากเว็บหลัก
model: sonnet
---

# ทำ UI

Big UI work is done only after screenshots are taken, opened and reviewed on desktop AND mobile, not when typecheck passes.

## Before coding

- Read `apps/web/AGENTS.md` (Next.js 16 differs from what you know; docs in `apps/web/node_modules/next/dist/docs/`). Full UI rules: `docs/conventions/12-ui.md` (read only if this skill is not enough).
- Reference pages: `components/examples/examples-page.tsx` (list + form), `components/dashboard/about-page.tsx` + `about-editor.tsx` (read + edit in Sheet). Every component demo: `/dashboard/components` (`components/ui-kit/components-page.tsx`).

## Components: shared first

Order: (1) `apps/web/src/components/ui/` (2) `pnpm dlx shadcn@latest add <name>` in `apps/web` (answer no to overwriting `button` `badge` `alert`; fix icon imports it adds, `components.json` still says lucide) (3) build on `@base-ui/react` in `components/ui/`, same naming/props (4) external lib last.
**Never**: install packages yourself (tell the user first), recreate base components, hand-write buttons/inputs/tables in raw HTML. New components from 2-4 need a demo in the Components page and a note in 12-ui.md 12.3.

| Name | Use |
|---|---|
| `alert` (`@/lib/alert`) | toast/confirm (never import `sweetalert2`) |
| `Alert` / `Badge` | notice (`caution` soft yellow, `warning` orange) / chip (`caution` `soft` `neutral` `group`) |
| `Select` / `Combobox` `MultiCombobox` | short list / 8+ items or multi (`size="lg"` = h-10) |
| `Autocomplete` | free text + suggestions |
| `DatePicker` `TimePicker` `WeekStrip` | date/time/week strip (never `<input type="date">`) |
| `FilterPanel` | list filters (inside a card, fields `size="lg"`) |
| `Table` / `RequestLogTable` | tables (`bleed` when directly in CardContent) / API log |
| `Slider` | always set `thumbLabel` |
| `Dialog` (`size` sm…6xl) / `Sheet` | modal / side panel |
| `Image` `ImageViewer` | images / fullscreen viewer |
| `Loading` `Spinner` (`@/components/spinner`) `Skeleton` | loading |
| `PageHeader` / `PageHero` | page head (icon, title, desc, buttons) / hero band |
| `BrandIcon` | third-party logos |

- Icons: only from `@/components/ui/icons` (Solar, lucide-style names, type `AppIcon`; no `lucide-react`, never `@solar-icons/react` directly). Menu icons in `components/dashboard/systems.ts` and icons passed to `PageHeader` use `withActive`. Missing name: copy that import+export line from the main site's `icons.tsx`.
- `cn` only from `@/lib/utils`. New font size = add `--text-*` in `globals.css` AND `TEXT_SIZES`.
- Porting a main-site page: `react-router`/`useNavigate` → `next/link`/`useRouter`; add `"use client"` when using hooks; `ui/` components keep the same names/props.

## Look rules

- Colors by name (`bg-primary` `text-muted-foreground` `border-border` `text-destructive` `text-success` `text-caution` `bg-tint-*`); no hex, no per-page font/radius. **No dark mode.** Page background `bg-page`.
- Outer box `flex w-full flex-col gap-4`; no `max-w-*`/`mx-auto`.
- Always-on-screen parts: no `backdrop-blur`, endless animation, per-frame canvas.
- User-facing text in Thai, says what to do next, no jargon.
- New page: skill `new-menu`. 3 data levels: one component taking `scope` like `ExamplesPage({scope})`. Forms that can be left dirty: skill `unsaved-changes`.
- `useAccess().can(...)` hides buttons only; real check is in the API.
- Never call Data Center data API from the web, never read `.env`, never touch the user's ports (3000/4000).

## Two screens at once: desktop 1920×1080 + mobile 390×844

No crooked layouts (check both):
- Button wrapped onto its own line on mobile: `w-full sm:w-auto`; several buttons share width (`grid grid-cols-2` or `flex w-full gap-2 *:flex-1 sm:w-auto sm:*:flex-none`).
- Left/right edges of blocks in a column align; cards/buttons in a set have equal size; no gap in the last grid row.
- Icon+text `items-center` (multi-line `items-start`); one alignment per block.
- Spacing via parent `gap-*`, not per-item `mt-*`/`mb-*`; avoid doubled spacing.
- Shadowed colored buttons `border-0`; colored Sheet drops the border facing the content.

Mobile:
- No horizontal overflow; grids collapse (`sm:grid-cols-2`, not `grid-cols-2`).
- **Tables become cards, never side-scroll.** `<Table>` does it below `sm`: `label` on every `TableCell`; the row-title cell has no `label` (if not first column add `max-sm:order-first`); button cell `actions`; long text `max-sm:col-span-2`; no `min-w-*`, no `hidden md:table-cell`; `cards={false}` only for ≤3 short columns that fit 390px. Hand-made lists must also be cards (like `RequestLogTable`).
- Sheet full width (`data-[side=right]:w-full data-[side=right]:sm:max-w-*`), footer buttons split 50/50; per-item delete/extra buttons go in the card head (`ItemCard` in `about-editor.tsx`), not squeezing inputs.
- Hide non-essentials: `max-[900px]:hidden` / `hidden sm:block`.

## Visual check

Take shots when: new page, layout change, add/edit table/form/menu, edit shared `components/ui/`, or user asks. Skip for: text/color/icon/button tweaks, small spacing, API-only (say "no screenshots" in the report). If shots are required, never say "done" before viewing both sizes.

1. `cd apps/web && npx tsc -p .`
2. With `npm run dev` running (no login needed; the test browser answers API calls from `FIXTURES`):
   ```bash
   node tools/e2e/shots.mjs                      # all pages
   node tools/e2e/shots.mjs /dashboard/account   # one page
   ```
   `SHOTS_USER=teacher` = ordinary user. New page: add path to `PAGES`; new endpoint: add sample data to `FIXTURES` (include long text + many rows). Never capture or open the user's own screen/browser.
3. Open every image of the changed pages (`tools/e2e/.out/shots/desktop-*.png`, `mobile-*.png`); write what you see as bullets against the checklist before judging pass.
4. Problem → fix → re-shoot and re-view until clean.
5. States needing a click: `SHOTS_NAME=sidebar SHOTS_DO='document.querySelector("[data-slot=sidebar-trigger]").click()' node tools/e2e/shots.mjs /dashboard` (`SHOTS_DO` = JS run before the shot, `SHOTS_NAME` = filename suffix). List unshot states in the report.

Checklist: empty gaps/overtall cards (unknown-count lists: `grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))]`) · duplicate info on one screen (incl. top bar/sidebar) · first thing seen is what the user came for · legible (no text on translucent-over-color) · same-kind items equal size/color · edges aligned · overflow/clipping/overlap · no jargon · a teacher opening it first time knows what to do.

## Wrap up

Report honestly: which pages, which sizes, what you saw, what you fixed, what you did not view. If UI behavior changed, update "สถานะปัจจุบัน" in `docs/conventions/12-ui.md` 12.3.

## Sidebar and page header (same as the main site)

- Sidebar is a solid `--rail` strip: 264px open, 64px icon rail (default for new users), mobile sheet below `lg`. Add a menu in `components/dashboard/systems.ts` only, with a `withActive` icon; do not edit `nav-main.tsx`.
- Every page starts with `PageHeader` (white card, Bold Duotone icon).
- Shots at more sizes: `SHOTS_SIZES="laptop:1100x800,tablet:900x1000"`. Open the mobile sheet with `SHOTS_DO='document.querySelector("[data-slot=sidebar-trigger]").click()'`.
- Section headings in the sidebar are all white (no per-section colours). "เกี่ยวกับ" sits in the sidebar footer beside the status button. "เมนูทั้งหมด" (`dashboard/menu-board.tsx`, ⌘K / Ctrl K) lists every menu the user can see from `systems.ts`; new menus appear there automatically.
- Menu shortcuts (stars): `PageHeader` shows a star for any page that is a menu in `systems.ts`; pinned menus appear under "ทางลัดของฉัน". State lives in `dashboard/menu-pins.tsx` (server-side, `GET`/`PUT /menu/pins`, max `MAX_MENU_PINS`). New menus need no extra work.
- Notification bell (top bar, `dashboard/notification-bell.tsx`, `lib/notifications-client.ts`): in-app inbox only (no Web Push), badge polls `GET /notifications/unread-count` every `NOTIFICATION_POLL_MS` while the tab is visible. Shot the open popover: `SHOTS_NAME=bell SHOTS_DO='document.querySelector("[aria-label^=การแจ้งเตือน]").click()' node tools/e2e/shots.mjs /dashboard`.
- A system sends a notification with `notify()` from `modules/notifications/notifications.service.ts` on the API side (title/body must hold no sensitive Data Center data; `url` = in-app path). The bell needs no change when new systems are added.
