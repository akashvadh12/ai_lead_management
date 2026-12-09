# Superadmin & Role-Based Org Admin Panel + Flutter Storage Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a role-based dual-mode SaaS Superadmin + Organization Admin web panel (`admin_web`) with full `flutter_app` parity, exact Resiliencesoft theme & logos, Firebase Blaze Cloud Functions + Storage/Firestore rules, BYOK multi-provider AI studio, and Flutter Storage audio sync.

**Architecture:** Firebase remains the single database/backend (Auth + Firestore + Storage + Cloud Functions v2). Platform Superadmins hold an Auth custom claim `superadmin: true` audited in `platformAdmins/{uid}` and manage cross-tenant orgs, users, roles, and recordings via privileged Cloud Functions, while Org Admins and members operate inside tenant-isolated Firestore/Storage rules. Both web and Flutter store/sync meeting audio at `organizations/{orgId}/meetings/{meetingId}/{fileName}` and run multi-provider BYOK AI transcription/analysis (using a stateless `proxyAiRequest` Cloud Function for CORS-restricted endpoints).

**Tech Stack:** TypeScript, Firebase Cloud Functions v2, Firestore Rules, Firebase Storage Rules, React 19 + Vite + Tailwind v4 + Lucide, Flutter 3.47 (`firebase_storage`).

## Global Constraints
- Database is 100% Firebase (Cloud Firestore, Firebase Auth, Firebase Storage, Cloud Functions v2 in `us-central1`).
- Keep `functions/src/config/roles.json` and `flutter_app/lib/core/permissions/app_permissions.dart` in sync.
- Preserve existing comments/docstrings unrelated to changes; follow Karpathy surgical-change and simplicity rules.
- Match Flutter `AppPalette` (`#6A2DE0` brand, `#BD2DA6` accent, `#FF3855` coral, `#D5A852` gold, `#D9C7FA` lavender, `#FBFAFD` light, `#0E0A18` night) and Resiliencesoft logos (`logo.png`, `resiliencesoft logo.png`).

---

### Task 1: Firebase Rules (`firestore.rules`, `storage.rules`) & Rule Tests
**Files:**
- Modify: `storage.rules`
- Modify: `firestore.rules`
- Modify: `tests/firebase/rules.test.mjs`
- Test: `scripts/test_firebase.sh` or `tests/firebase`

- [ ] **Step 1:** Update `storage.rules` to allow authenticated org members (`meetings.record` write `<= 100MB`, `meetings.view`/`recordings.download`/author read, `projects.manage`/author delete) and `superadmin == true` read/write/delete under `organizations/{orgId}/meetings/{meetingId}/{fileName}`.
- [ ] **Step 2:** Update `firestore.rules`:
  - Add `isSuperadmin()` helper (`signedIn() && request.auth.token.superadmin == true`).
  - Add `/platformAdmins/{adminUid}` rule (superadmin read, server-only write).
  - Add optional audio fields (`audioStoragePath`, `audioFileName`, `audioMimeType`, `audioBytes`) to `validMeeting(d)` and expand `provider` allowlist in `validMeeting` and `validAnalysis` to `['gemini', 'openai', 'anthropic', 'groq', 'grok', 'custom']`.
  - Allow `isSuperadmin()` read/write access on `organizations/{orgId}` subcollections needed when inspecting/operating as Superadmin (while keeping all normal user tenant checks unchanged).
- [ ] **Step 3:** Add tests in `tests/firebase/rules.test.mjs` verifying new meeting audio fields, multi-provider values, `platformAdmins` lockdown, and non-superadmin isolation.
- [ ] **Step 4:** Run Firebase tests and confirm PASS.

### Task 2: Superadmin & AI-Proxy Cloud Functions + Bootstrap Script
**Files:**
- Create: `functions/src/superadmin.ts`
- Create: `functions/src/ai_proxy.ts`
- Create: `scripts/set_superadmin.mjs`
- Modify: `functions/src/index.ts`
- Modify: `functions/src/lib/auth.ts`
- Test: `functions/src/test/permissions.test.ts`

- [ ] **Step 1:** Add `requireSuperadmin(request)` helper in `functions/src/lib/auth.ts`.
- [ ] **Step 2:** Implement `functions/src/superadmin.ts`:
  - `superadminOverview`: counts orgs, users, leads, projects, meetings, completed transcripts, and recent orgs/meetings.
  - `superadminListOrganizations` & `superadminManageOrganization` (create org for owner, update `plan`/`status`/`usageLimits`/profile).
  - `superadminListUsers` & `superadminManageUser` (list Auth + Firestore `users` + memberships; assign user to org with role, update role/status, remove from org, enable/disable user, set/revoke `superadmin` claim + `platformAdmins/{uid}`).
  - `superadminListMeetings` & `superadminInspectOrg` (fetch org detail snapshot or write meeting transcript/analysis/overview when inspecting).
- [ ] **Step 3:** Implement `functions/src/ai_proxy.ts` (`proxyAiRequest`): authenticated stateless HTTPS callable forwarding JSON/multipart-base64 requests to `anthropic`, `openai`, `groq`, `grok`, or `custom` OpenAI-compatible URLs without storing API keys.
- [ ] **Step 4:** Export new functions in `functions/src/index.ts`, create `scripts/set_superadmin.mjs` CLI helper, build `functions` (`npm run build`), and run `npm test`.

### Task 3: Flutter App Firebase Storage Audio Sync (`flutter_app`)
**Files:**
- Modify: `flutter_app/pubspec.yaml`
- Create: `flutter_app/lib/features/meetings/data/meeting_storage_service.dart`
- Modify: `flutter_app/lib/features/meetings/domain/meeting.dart`
- Modify: `flutter_app/lib/features/meetings/data/meeting_repository.dart`
- Modify: `flutter_app/lib/features/meetings/presentation/meeting_session_cubit.dart`
- Modify: `flutter_app/lib/features/meetings/presentation/meeting_details_screen.dart`
- Modify: `flutter_app/lib/core/di/` (register `MeetingStorageService`)

- [ ] **Step 1:** Add `firebase_storage` to `flutter_app/pubspec.yaml` and run `flutter pub get`.
- [ ] **Step 2:** Add `audioStoragePath`, `audioFileName`, `audioMimeType`, `audioBytes` fields to `Meeting` and `MeetingRepository` (`create` / `saveAudioMetadata`).
- [ ] **Step 3:** Implement `MeetingStorageService` to upload audio files to `organizations/{orgId}/meetings/{meetingId}/{fileName}` and download missing remote audio into `MeetingAudioStore` (Hive).
- [ ] **Step 4:** Wire `MeetingStorageService` into `MeetingSessionCubit` (non-blocking upload on create/import + attach metadata) and `MeetingDetailsScreen` (download from Storage when missing locally + manual retry upload if local-only).
- [ ] **Step 5:** Run `flutter analyze` and `flutter test`.

### Task 4: Web Brand Assets, Flutter Theme Palette & UI Primitives (`admin_web`)
**Files:**
- Create: `admin_web/public/logo.png`, `admin_web/src/assets/logo.png`, `admin_web/src/assets/resiliencesoft-logo.png`
- Modify: `admin_web/index.html`
- Modify: `admin_web/src/index.css`
- Create: `admin_web/src/app/theme.tsx`
- Modify: `admin_web/src/app/firebase.ts` (init Firebase Storage + emulator support)
- Modify/Create: `admin_web/src/components/ui/*` (`button.tsx`, `card.tsx`, `badge.tsx`, `input.tsx`, `select.tsx`, `modal.tsx`, `drawer.tsx`, `tabs.tsx`, `toast.tsx`)

- [ ] **Step 1:** Copy Resiliencesoft logos from `flutter_app/assets/` and update `admin_web/index.html`.
- [ ] **Step 2:** Port exact `AppPalette` / `AppTheme` light & dark CSS variables + Impeccable subsurface borders & typography into `admin_web/src/index.css` and create `ThemeProvider` (`light` / `dark` / `system`).
- [ ] **Step 3:** Initialize `storage = getStorage(firebaseApp)` (plus `connectStorageEmulator`) in `admin_web/src/app/firebase.ts`.
- [ ] **Step 4:** Upgrade UI primitives (`button`, `card`, `badge`, `input`, `select`, `modal`, `drawer`, `tabs`, `toast`) with precision dark/light contrast and accessible states.

### Task 5: Web Auth, Dual-Mode Org/Superadmin Context, Schema Fixes & Shell
**Files:**
- Modify: `admin_web/src/lib/permissions.ts` (sync canonical defaults from `roles.json`)
- Modify: `admin_web/src/features/auth/useAuth.ts`, `AuthContext.tsx`, `LoginPage.tsx`
- Modify: `admin_web/src/features/organizations/types.ts`, `useOrg.ts`, `OrgContext.tsx`
- Modify: `admin_web/src/components/layout/AdminShell.tsx`
- Modify: `admin_web/src/app/router.tsx`, `App.tsx`

- [ ] **Step 1:** Expose `isSuperadmin` and `refreshClaims` in `AuthContext`; upgrade `LoginPage` with Resiliencesoft logo, brand gradient, and light/dark harmony.
- [ ] **Step 2:** Fix `OrgContext` schema (`member.name`, `member.permissions`, `org.plan`, `org.status`, `org.usageLimits`) and add `inspectOrg(orgId)` + `exitInspectOrg()` for Superadmin cross-org entry.
- [ ] **Step 3:** Build `AdminShell` with Workspace Mode Switcher (**Platform Superadmin** vs **Organization**), inspecting-as-superadmin banner, org selector, theme switcher, responsive mobile drawer, and permission-filtered nav items.

### Task 6: Org Workspace Parity — Dashboard, Leads, Projects, Team, Roles, Activity, Org Settings
**Files:**
- Modify: `admin_web/src/features/dashboard/DashboardPage.tsx`
- Modify: `admin_web/src/features/leads/LeadsPage.tsx` (+ detail/notes/edit drawer)
- Modify: `admin_web/src/features/projects/ProjectsPage.tsx` (+ detail/AI overview/team drawer)
- Modify: `admin_web/src/features/team/TeamPage.tsx` (+ invite/manage modals)
- Modify: `admin_web/src/features/team/RolePermissionsPage.tsx` (interactive permission matrix)
- Modify: `admin_web/src/features/activity/ActivityPage.tsx`
- Modify: `admin_web/src/features/organizations/OrganizationSettingsPage.tsx`

- [ ] **Step 1:** Upgrade `DashboardPage` with live stats, lead/project status distributions, recent meetings, and quick action links.
- [ ] **Step 2:** Upgrade `LeadsPage` with search, status/priority/archived filters, Create/Edit Lead modal, Assign member (`leads.assign`), Archive/Restore (`leads.archive`), Notes feed (`leads.notes`), and Cascade Delete (`deleteLead` callable).
- [ ] **Step 3:** Upgrade `ProjectsPage` with filters, Create/Edit Project modal, Detail Drawer (Overview + AI Overview generation/version bump, Scope/Specs, Linked Meetings & Analyses, Team Assignment), and Cascade Delete (`deleteProject` callable).
- [ ] **Step 4:** Upgrade `TeamPage` (fix `name` field, add Invite Member, Pending Invitations + Revoke, Role Picker, Activate/Deactivate, Remove enforcing `ROLE_RANKS`), `RolePermissionsPage` (interactive permission toggles saved via `updateRolePermissions`), `ActivityPage` (search/filter), and `OrganizationSettingsPage` (editable org profile + usage quota meters).

### Task 7: BYOK Multi-Provider AI Engine & Meetings + Recordings Studio (`admin_web`)
**Files:**
- Create: `admin_web/src/lib/ai/types.ts`
- Create: `admin_web/src/lib/ai/settings.ts`
- Create: `admin_web/src/lib/ai/prompts.ts`
- Create: `admin_web/src/lib/ai/client.ts`
- Create: `admin_web/src/features/ai/AiSettingsPage.tsx`
- Modify: `admin_web/src/features/meetings/MeetingsPage.tsx`
- Create: `admin_web/src/features/meetings/MeetingStudioDrawer.tsx`
- Create: `admin_web/src/features/meetings/AudioRecorderModal.tsx`

- [ ] **Step 1:** Implement BYOK AI settings & provider catalogue (`gemini`, `openai`, `anthropic`, `groq`, `grok`, `custom`) in `admin_web/src/lib/ai/` matching `flutter_app`'s `AiProvider`, prompts, and JSON output schema (`MeetingAnalysis` + `Transcript` + `VoiceAnalysis`). Use direct REST for Gemini and `proxyAiRequest` callable for CORS-restricted providers; support live model discovery + Connection Test.
- [ ] **Step 2:** Build `AiSettingsPage` (provider cards, base URL, transcription & analysis model selectors, local BYOK API key input, Test Connection).
- [ ] **Step 3:** Build `AudioRecorderModal` (browser `MediaRecorder` live timer & mic level meter, pause/resume/stop, plus drag-and-drop Upload Audio up to 100 MB and Paste Transcript tab), uploading audio to Firebase Storage and saving meeting metadata.
- [ ] **Step 4:** Build `MeetingStudioDrawer` & upgrade `MeetingsPage`: Storage HTML5 audio player + download (`recordings.download`), multi-language Transcript viewer (`auto`/`en`/`hi`/`hinglish`), Voice Analysis & Meeting Intelligence panels, **Transcribe / Re-analyze with BYOK AI**, Link to Lead/Project (saving `aiAnalyses` doc), and Export (printable PDF / Markdown / JSON).

### Task 8: Superadmin Console Pages (`admin_web`)
**Files:**
- Create: `admin_web/src/features/superadmin/SuperadminDashboardPage.tsx`
- Create: `admin_web/src/features/superadmin/OrganizationsDirectoryPage.tsx`
- Create: `admin_web/src/features/superadmin/PlatformUsersPage.tsx`
- Create: `admin_web/src/features/superadmin/PlatformRecordingsPage.tsx`

- [ ] **Step 1:** Build `SuperadminDashboardPage` consuming `superadminOverview` (platform KPIs, plan distribution, recent orgs & meetings).
- [ ] **Step 2:** Build `OrganizationsDirectoryPage` (list all orgs, create org modal, edit plan/status/usageLimits modal, "Enter Org Workspace" button).
- [ ] **Step 3:** Build `PlatformUsersPage` (global users directory with org memberships, assign user to org + role, change role/status, remove from org, disable/enable account, promote/revoke Superadmin).
- [ ] **Step 4:** Build `PlatformRecordingsPage` (cross-org meetings/recordings explorer with org/status filters, inline Firebase Storage audio playback, transcript/insights drawer, and direct BYOK AI transcription/re-analysis).

### Task 9: Final Verification & Lint/Build/Test Gate
- [ ] Run `functions` build & tests: `(cd functions && npm run build && npm test)`
- [ ] Run `admin_web` lint & build: `(cd admin_web && npm run lint && npm run build)`
- [ ] Run `flutter_app` analyze & tests: `(cd flutter_app && flutter analyze && flutter test)`
- [ ] Run Firebase emulator tests if Java/emulators are available (`bash scripts/test_firebase.sh`).
