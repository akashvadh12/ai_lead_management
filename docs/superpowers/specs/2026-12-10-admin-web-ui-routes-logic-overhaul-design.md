# `admin_web` Full Enhancement Design — Logic, Routes, Navigation & Operate-Mode UI

**Date:** 2026-12-10  
**Scope:** `admin_web` (Next.js 15 App Router, React 19, Tailwind CSS v4, Firebase Auth + Data Connect API)  
**Baseline:** Impeccable Critique `14/40` (`.impeccable/critique/2026-12-10T11-23-15Z__admin-web.md`), 51 findings (`12 P0 · 22 P1 · 13 P2 · 4 P3`).

---

## 1. Intent & Goals

Turn `admin_web` from a split-brain staging prototype (two UI kits, Phinova fintech dashboard artifacts, 12 P0 functional/security bugs, mobile route lockout) into a cohesive, trustworthy, Operate-mode **Briefly AI** agency workspace.

### Goals
1. **Zero P0 functional, security, or multi-tenant bugs** (persisted plans render properly, `sales` lead edits succeed, org switches never leak stale data, PDF export is XSS-safe, audio recorder doesn't leak Blob URLs/mic, language selection works, invite/email verification is consistent).
2. **Unified Navigation, Mobile Access & App Router Architecture** (one collapsible labeled sidebar + mobile drawer, active org indicator, real notifications popover, Superadmin shell persistence, `not-found.tsx`/`error.tsx`/`global-error.tsx`/`loading.tsx`, server `__session` cookie middleware with `?next=` redirect, route-level RBAC guards).
3. **Consolidated Entity Workspaces** (Project Overview/Specs/Team/Edit/Delete live on `/projects/[projectId]`; unified Session Detail view replaces stacked `SessionPanel` + `MeetingStudioDrawer`).
4. **Cohesive Operate-Mode "Briefly AI" Design System** (single `components/ui/*` library, unified `Briefly AI` branding, fixed dark-mode contrast & `≥4.5:1` placeholders, plain outcome copy, WCAG AA keyboard/focus/ARIA compliance, actionable Dashboard replacing Phinova artifacts).

### Non-Goals
- No database schema changes (all fixes stay within existing 20-table PostgreSQL / Data Connect schema and existing `/api/v1` contracts, with additive response fields where needed).
- No Flutter app UI redesign in this pass (only web `admin_web/`).

---

## 2. Chosen Approach & Tradeoffs

We evaluated three delivery strategies:
1. **P0 bugfix-only patch** — fastest, but leaves dual UI kits, mobile lockout, and split Project/Meeting views intact.
2. **Big-bang rewrite of all 16 pages** — high regression risk, hard to verify incrementally.
3. **3-Phase Incremental Overhaul (Selected)** — lands P0 functional/security fixes first, then shell/routes/middleware/RBAC, then unified Operate-mode UI & polish, running `typecheck` + unit tests + live browser verification after every phase.

---

## 3. Phased Plan

### Phase 1 — P0 Functional, Multi-Tenant & Security Fixes (`/impeccable harden`)
1. **Persisted Project Plans (`L1`)**:
   - Return lightweight summary stats (`phasesCount`, `tasksCount`, `estimateHours`, `risksCount`) or `plan` summary in `listProjectPlans` / `listOrgPlans` (`plan.service.ts`), and fetch full `GET .../plans/[planId]` on selection in `ProjectDetailPage.tsx` (also supporting `?plan=[planId]` deep-links from `PlansPage.tsx`).
2. **RBAC Lead Edit Fix (`L2`)**:
   - In `LeadsPage.tsx`, omit `assignedToUid` from `PATCH` payload whenever `!can('leads.assign')`.
3. **Org-Switch Multi-Tenant Isolation & Boot Race (`L3`, `L5`, `L13`)**:
   - Consolidate `/me` fetch into a shared provider/cache (eliminating 2–3× redundant `/me` waterfall across `theme.tsx`, `OrgContext.tsx`, `NoOrganizationView.tsx`).
   - Fix `OrgContext` boot loading state so `<NoOrganizationView />` never flashes while `/me` is in flight; add request-sequence guard in `loadActiveOrg` so rapid org switches cannot resolve out of order.
   - On org switch in `AdminShell`, redirect away from org-scoped detail URLs (`/projects/[id]`) to `/projects` (or `/`) and clear stale page state on org change or `403` across `LeadsPage`, `ProjectsPage`, `MeetingsPage`, `TeamPage`, `ActivityPage`, `DashboardPage`, `PlansPage`, and `AdminShell` unread count.
4. **Inbox, Bell & Deep-Link Fixes (`L6`)**:
   - Store `meetingId` on analysis notifications (or resolve `meetingId` in `PlansPage`) so clicking an analysis notification opens the matching session; sync `?tab=` reactively in `PlansPage` and `ProjectDetailPage`; emit `notifySql('notifications')` on mark-read so `AdminShell` unread badge updates immediately.
5. **Security, Media & Safety (`L4`, `L7`, `L8`, `L9`, `F3`, `F15`, `F21`)**:
   - Escape all HTML in `MeetingStudioDrawer.printPdfReport()` and toast on blocked popups.
   - Fix `AudioRecorderModal`: memoize + revoke `URL.createObjectURL` in `useEffect`, clean up mic stream on unmount, reset stale form state on open, confirm recording discard.
   - Fix `MeetingStudioDrawer` multi-language transcription: route multi-language requests to `/meetings/:id/transcribe` (which honors `language` + `languages`) instead of discarding `langs` via `/process`.
   - Disable Accept/Decline invite buttons in `NoOrganizationView` when `!user?.emailVerified` (and enforce `email_verified` server-side on `createOrganization` / `acceptInvitation`), and show email verification notice on `/login` or onboarding without losing it on redirect.
   - Add reusable accessible `ConfirmDialog` and wire it to Gemini key delete, Superadmin promote/revoke/disable/remove-from-org, lead/project/meeting/note/member deletes, and invite revocation (replacing raw `window.confirm()`).
   - Fix `SendDialog`: memoize default `teamUids`, pass actual project team from `MeetingsPage`, never default to selecting the entire org when empty, add Select All / Clear buttons, reset `message` on reopen, and handle `/members` load errors cleanly.

**Verify Phase 1:** `npm --prefix admin_web run typecheck && npm --prefix admin_web test` + targeted unit tests for plan hydration, org-switch state reset, HTML escaping, and RBAC payload filtering.

---

### Phase 2 — Navigation, Mobile Drawer, App Router Boundaries & RBAC (`/impeccable adapt` + `/impeccable harden`)
1. **Unified Responsive Shell (`F1`, `F4`, `F5`, `F22`, `F23`, `L12`)**:
   - Replace split Top Tabs + 10-icon Left Rail with **one collapsible labeled sidebar** grouped into *Workspace* (Overview, Leads, Projects, Sessions, Plans) and *Admin* (Team, Roles, Activity, Organization, AI Settings) + full **mobile navigation drawer** (`<768px`) exposing every permitted route, org switcher, theme toggle, and Help.
   - Show the **active organization switcher** visibly in the top bar; replace the bogus `Info` button; turn `Bell` into a live **Notifications popover** with Mark-Read & deep links; wire `Search` to a lightweight `Cmd+K` quick-jump palette (`F35`); keep Superadmin shell mode on `/superadmin/settings` and route logo to `/superadmin` in Superadmin mode; persist Superadmin `inspectOrgId` in `sessionStorage`; fix profile dropdown click-outside / Escape / route-change dismissal + ARIA attributes.
2. **Next.js App Router Conventions & Server Auth Boundary (`L10`, `L13`)**:
   - Wire `POST /api/v1/auth/session` on Firebase login (and `DELETE` on sign-out + terminal 401 handler in `api/client.ts`).
   - Add `src/middleware.ts` checking `__session` presence for protected routes with `?next=<pathname+search>` preservation (and redirect logged-in users off `/login` to safe `?next=` destination).
   - Add `src/app/not-found.tsx`, `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/(workspace)/loading.tsx`, `<Suspense>` in `projects/[projectId]/page.tsx`, and `title.template: '%s — Briefly AI'` metadata.
3. **Route-Level & Server RBAC Tightening (`L11`)**:
   - Add a reusable `<RequirePermission>` guard component on `/leads`, `/roles`, `/settings`, `/activity`, `/team`, and `/meetings` so unauthorized direct URL visits render a clean Access Denied state instead of silent empty tables or leaked read-only matrices.
   - Allow Developers/Testers/Designers to see plans for their **assigned projects** in `listOrgPlans` (`plan.service.ts`).
   - Respect server `member.permissions` for `admin` in `OrgContext.tsx` (instead of hardcoding `['*']`), enforce `canManageTargetRole` in `team.service.ts:updateRolePermissions`, and gate `SessionPanel` actions by permission.
4. **Consolidated Entity Views (`F17`, `F18`, `F33`, `F34`)**:
   - Move Project `Overview`, `Specs`, `Team`, `AI Overview`, and `Edit`/`Delete` directly onto `/projects/[projectId]` (with nested breadcrumbs + `"Record / Upload session"` CTA in empty state + tooltip on disabled `"Generate project plan"`), retiring the hidden `⋯` quick-view drawer on `/projects`.
   - Unify `SessionPanel` and `MeetingStudioDrawer` into **one canonical Session Detail drawer/view** (`Analysis`, `Transcript`, `Voice & Tone` tabs + unified `Send`, `Export MD`, `Print PDF`, `Download Audio`, `Delete` toolbar), eliminating stacked `z-50` drawers.

**Verify Phase 2:** `typecheck`, `test`, `next build`, and live route/mobile-viewport (`390×844` + `1440×900`) verification via `impeccable shot`.

---

### Phase 3 — Operate-Mode "Briefly AI" UI System, Dashboard Overhaul & Polish (`/impeccable distill` + `/impeccable clarify` + `/impeccable polish`)
1. **Single Operate-Mode Design System (`F7`, `F8`, `F9`, `F10`, `F24`, `F25`, `F26`, `F27`, `B1`)**:
   - Merge `components/briefly/ui.tsx` into `components/ui/*` (one `PageHeading`, `Card`, `SegmentedTabs`, `EmptyState`, `StatusDot`, `DataTable` styling, and consolidated `lib/formatters.ts`).
   - Unify brand identity to **Briefly AI** across `app/config.ts`, `app/layout.tsx`, `LoginPage.tsx`, `NoOrganizationView.tsx`, `AdminShell.tsx`, and `SuperadminDashboardPage.tsx`.
   - Fix all color & contrast defects: remove `/70` opacity on `Input`/`Select`/`Textarea` placeholders (`≥4.5:1`), switch form inputs to `rounded-xl h-10` (`min-h-[44px]` touch target), fix `.brand-gradient text-white` dark-mode tabs, replace hardcoded `#111111` blocks with dark-safe tokens, add crisp `1px solid var(--border-subtle)` card borders, fix theme FOUC via `localStorage` + inline boot script, and fix `AiSettingsPage` error banner icon (`AlertCircle`) + dark classes.
   - Fix `StatusDot`: reserve red strictly for `failed`/`cancelled`; use calm blue/slate `"Audio ready"` for `recorded` and pulsing indicator for active AI processing.
2. **Dashboard Overhaul (`F6`, `F29`)**:
   - Strip Phinova fintech artifacts (decorative row checkboxes, duplicate KPI tiles, arbitrary `600 min` goal, broken Filter link).
   - Replace with genuine agency Operate-mode signals: 4 clickable KPI cards, an accessible activity bar chart with Y-axis + values + empty state, and real workflow queues (*Sessions awaiting AI*, *Recent plans*, *Active leads / quick actions*).
3. **Accessibility, Copy & Table Usability (`F2`, `F11`, `F12`, `F13`, `F14`, `F19`, `F20`, `F30`, `F32`, `L14`, `L15`)**:
   - Upgrade `Modal`/`Drawer` with portal, focus trap, focus restoration, `aria-labelledby`, and body scroll lock.
   - Add `aria-live` / persistent error handling to `Toast`, `<FormField>` with `useId()` across forms, `<Link>`/`<button>` primary cells on all tables, `aria-label` on all icon buttons.
   - Rewrite internal engineering jargon into clear business copy; add 0-lead CTA in New Project modal; add `isDirty` guard on `RolePermissionsPage`; add `"Clear filters"`, column sorting, and cursor `"Load more"` pagination on list pages; remove unused `@tanstack/react-table` and dead `parseArr`.

**Verify Phase 3:** `typecheck`, `test`, `next build`, `impeccable detect --json` on source + live desktop/mobile viewports, and re-run `/impeccable critique` to confirm score improvement from `14/40` to `32+/40`.
