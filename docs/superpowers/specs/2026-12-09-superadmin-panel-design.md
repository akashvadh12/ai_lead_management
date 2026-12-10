# Superadmin & Role-Based Org Admin Web Panel + Flutter Storage Sync

**Date:** 2026-12-09
**Status:** Approved
**Backend:** Firebase (Cloud Firestore, Firebase Auth, Firebase Storage, Cloud Functions v2 — Blaze plan)

## 1. Overview

Upgrade `admin_web` from a read-only single-org skeleton into a dual-mode **SaaS Superadmin Console + Role-Based Organization Admin Web Panel** with full feature parity to `flutter_app`, matching Resiliencesoft's brand logos and Material 3 palette (light & dark modes) with Impeccable UI craftsmanship. Extend Firebase rules, Cloud Functions, and `flutter_app` so meeting audio recordings sync via Firebase Storage across mobile and web, while AI transcription and meeting intelligence run via user-configured BYOK LLM providers (Gemini, OpenAI, Anthropic, Groq, Grok, Custom OpenAI-compatible).

## 2. Architecture

### 2.1 Database & Storage (100% Firebase)
- **Cloud Firestore:** Source of truth for `users`, `users/{uid}/memberships`, `platformAdmins`, `organizations`, `members`, `invitations`, `activityLogs`, `leads`, `notes`, `projects`, `aiAnalyses`, and `meetings`.
- **Firebase Auth:** Email/password authentication + custom claim `superadmin: true` for platform operators.
- **Firebase Storage:** Shared meeting audio bucket at `organizations/{orgId}/meetings/{meetingId}/{fileName}` (max 100 MB, supported audio/webm/mp4 MIME types).
- **Cloud Functions v2 (`functions/`):**
  - Existing org/member/cascade callables (`createOrganization`, `inviteMember`, `revokeInvitation`, `acceptInvitation`, `declineInvitation`, `removeMember`, `updateMemberRole`, `setMemberStatus`, `updateRolePermissions`, `deleteLead`, `deleteProject`).
  - New Superadmin callables (verifying `request.auth.token.superadmin === true`):
    - `superadminOverview`: cross-tenant KPI counts (orgs, users, leads, projects, meetings, completed transcripts, storage bytes) & recent organizations/meetings.
    - `superadminListOrganizations`: list all organizations with plan, status, limits, owner info, memberCount.
    - `superadminManageOrganization`: create org for a target owner, update `plan`, `status` (`active`/`suspended`), `usageLimits` (`maxMembers`, `maxLeads`), or profile fields.
    - `superadminListUsers`: list Firebase Auth users joined with `users/{uid}`, `platformAdmins`, and all `memberships`.
    - `superadminManageUser`: assign user to any org with a chosen role, update role/status across orgs, remove from org, enable/disable Auth user, grant/revoke `superadmin` claim + sync `platformAdmins/{uid}`.
    - `superadminListMeetings`: cross-org meetings & recordings list with org/status/source filters.
    - `superadminInspectOrg`: read-only or administrative drill-down into any org's leads, projects, meetings, members, rolePermissions, and activity logs (including saving AI transcription/analysis results on a meeting when acting as superadmin).
  - Stateless AI CORS relay (`proxyAiRequest`): forwards authenticated requests to third-party LLM endpoints (Anthropic, OpenAI, Groq, Grok, custom OpenAI-compatible) using the caller's BYOK key without persisting API keys server-side.
- **CLI Bootstrap (`scripts/set_superadmin.mjs`):** Grants or revokes `superadmin: true` on any Auth user by email/UID (works with Firebase Admin credentials or local Auth emulator) and updates `platformAdmins/{uid}`.

### 2.2 Security Rules
- **`storage.rules`:**
  - Read: `request.auth.token.superadmin == true` OR active org member who is author (`resource.metadata.createdBy == uid`) or has `meetings.view` / `recordings.download`.
  - Write (create/update): `request.auth.token.superadmin == true` OR active org member with `meetings.record`, size `<= 100 * 1024 * 1024`, contentType matching audio or `video/mp4` / `video/webm`.
  - Delete: `request.auth.token.superadmin == true` OR active org member with `projects.manage` or author.
- **`firestore.rules`:**
  - `platformAdmins/{uid}`: readable only by `superadmin`; writable only by Cloud Functions (Admin SDK).
  - `meetings/{meetingId}`:
    - Add optional fields to `validMeeting`: `audioStoragePath`, `audioFileName`, `audioMimeType`, `audioBytes`.
    - Expand `provider` allowlist in `validMeeting` and `validAnalysis` from `['gemini']` to `['gemini', 'openai', 'anthropic', 'groq', 'grok', 'custom']`.
    - Allow `superadmin` (`request.auth.token.superadmin == true`) to read/write meetings & analyses if inspecting directly, OR route superadmin writes cleanly through rules/functions (let's allow `isSuperadmin()` read/write helper where clean while keeping tenant rules strict for normal users).

### 2.3 Flutter App Storage Sync (`flutter_app`)
- Add `firebase_storage` package to `flutter_app/pubspec.yaml`.
- Create `MeetingStorageService` wrapping `FirebaseStorage` at `organizations/{orgId}/meetings/{meetingId}/audio.<ext>`:
  - On recording finish or audio import in `StartMeetingScreen` / `MeetingSessionCubit`, keep saving locally to `MeetingAudioStore` (Hive) AND upload to Firebase Storage (updating `audioStoragePath`, `audioFileName`, `audioMimeType`, `audioBytes` on the Firestore meeting doc). Failure to upload due to offline state leaves local audio intact and surfaces a non-blocking retry/upload option in `MeetingDetailsScreen`.
  - In `MeetingDetailsScreen`, if local Hive audio is absent but `audioStoragePath` exists on the Firestore `Meeting`, download from Firebase Storage into `MeetingAudioStore` for playback and AI re-transcription.
  - Extend `Meeting` domain model & `MeetingRepository` to persist/read `audioStoragePath`, `audioFileName`, `audioMimeType`, `audioBytes`, and multi-provider `provider` key.

### 2.4 Web App (`admin_web`)
- **Theme & Brand:**
  - Copy `flutter_app/assets/logo.png` and `resiliencesoft logo.png` to `admin_web/public/` and `admin_web/src/assets/`.
  - Exact Flutter `AppPalette` CSS variables for Light (`#FBFAFD`/`#EDEDF5`, `#FFFFFF` cards, `#1B1428` ink, `#E7E4EF` borders) and Dark (`#0E0A18` night, `#181226`/`#1E1730` cards, `#EEEAF7` ink, `#2E2547` borders) with `ThemeProvider` (`light` / `dark` / `system`).
  - Brand accent tokens: `--brand: #6A2DE0`, `--accent: #BD2DA6`, `--coral: #FF3855`, `--gold: #D5A852`, `--lavender: #D9C7FA`.
- **Dual-Mode Shell & Schema Alignment:**
  - Fix existing schema bugs (`member.name` instead of `displayName`, top-level `leadId`/`leadName`/`projectId`/`projectName` on meetings, `member.permissions` array).
  - `AuthContext` exposes `isSuperadmin` from `getIdTokenResult(true)`.
  - `OrgContext` supports normal org memberships AND Superadmin org inspection (`inspectOrgId` override so a Superadmin can enter any org workspace seamlessly).
  - Mode switcher in sidebar: **Platform (Superadmin)** vs **Organization** (Org Admin / Role-Based Workspace).
- **Superadmin Console Pages:**
  - `/superadmin` — Platform Overview (cross-org stats, plan breakdown, recent orgs & meetings).
  - `/superadmin/organizations` — Organizations directory, create org, edit plan/status/usageLimits, enter org workspace.
  - `/superadmin/users` — Global People & Access directory, assign/change/remove org memberships & roles, toggle user enabled/disabled, promote/revoke superadmin.
  - `/superadmin/recordings` — Cross-org Recordings & Transcriptions hub with audio playback, transcript viewer, and inline AI transcribe/re-analyze trigger.
- **Organization Workspace Pages (App Parity, Role-Gated):**
  - `/` — Org Dashboard (counts, status breakdowns, recent meetings, quick actions).
  - `/leads` — Full Leads table + filters + detail drawer (notes feed, linked projects, assign, archive/restore, create/edit, cascade delete).
  - `/projects` — Full Projects table + filters + detail drawer (AI Overview + Generate/Refresh Overview with version bump, details/scope, linked meetings & analyses, team assignment, create/edit, cascade delete).
  - `/meetings` — Meetings list + Capture studio (**Record in Browser** via `MediaRecorder`, **Upload Audio** up to 100 MB to Firebase Storage, **Paste Transcript**) + Meeting Detail drawer (HTML5 Storage audio player & download, multi-language Transcript tabs, Insights & Voice Analysis cards, **Transcribe / Analyze with BYOK AI**, Link to Lead/Project, Export printable PDF / Markdown / JSON).
  - `/team` — Members list + Invite Member + Pending Invitations (revoke) + Role update + Activate/Deactivate + Remove (enforcing `ROLE_RANKS`).
  - `/roles` — Interactive Role × Permission matrix editor saved via `updateRolePermissions`.
  - `/activity` — Live searchable Activity Log stream.
  - `/settings` — Organization Profile editor + usage quotas + BYOK AI Settings (provider selector: Gemini, OpenAI, Anthropic, Groq, Grok, Custom; live model fetcher + fallback lists; browser-local API key; Test Connection).

## 3. Verification Criteria
- `functions`: `npm run build` and unit tests (`npm test`) pass.
- `tests/firebase`: Firestore rules & Functions emulator tests pass (including new meeting audio fields, multi-provider rules, and superadmin tests).
- `admin_web`: `npm run lint` and `npm run build` (`tsc -b && vite build`) pass with zero errors.
- `flutter_app`: `flutter analyze` and `flutter test` pass.
