# Relational Database Schema Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the Firebase Data Connect PostgreSQL schema into a fully connected, normalized relational model (Approach A + C) and align Data Connect connectors, `admin_web` backend services & UI, `functions/`, and `flutter_app/` end-to-end, then migrate and deploy to the dev Data Connect instance.

**Architecture:** Replace the 16-table Firestore-ported schema with 19 clean relational tables (17 core + 2 plan-source join tables) using Data Connect `@ref` foreign keys, `@unique`, `@index`, native `Any` (`jsonb`) and `[String!]` columns, and `@transaction` mutations. Every piece of state has one canonical source of truth (`UserProfile.isPlatformAdmin`, `OrganizationRolePermission`, `OrganizationMemberPermission`, `ProjectMember`, `MeetingTranscript`, `AiAnalysis`, `ProjectPlanMeeting`, `ProjectPlanAnalysis`), while `/api/v1/*` hydrates relation fields so web and Flutter stay cleanly connected without stale copies or split-brain state.

**Tech Stack:** Firebase Data Connect (PostgreSQL / GraphQL), Next.js 15 + TypeScript + Zod (`admin_web`), Firebase Cloud Functions (`functions`), Flutter / Dart (`flutter_app`), Node built-in test runner (`npm test`), `tsc --noEmit`, `flutter analyze`, `flutter test`.

**Spec:** `docs/superpowers/specs/2026-12-10-schema-redesign-design.md`

## Global Constraints

- Every Data Connect connector operation in `dataconnect/connector/{queries,mutations}.gql` MUST stay `@auth(level: NO_ACCESS)`.
- Data Connect `@ref` does not accept `onDelete`: non-null `@ref` is used strictly for parent containment (`ON DELETE CASCADE`), and nullable `@ref` is used strictly for optional links and audit/actor references (`createdBy`, `updatedBy`, `assignedTo`, `invitedBy`, `actor`, `sender`, `activeOrganization`, `Meeting.lead/project`, `AiAnalysis.lead/project/meeting`, `ProjectPlan.parentPlan`, `NotificationMessage.project`, `ActivityLog.lead/project`).
- Every table with multiple `@ref` fields targeting the same parent table MUST declare explicit `@ref(fields: "...")` names so generated FK columns never collide.
- No circular non-nullable foreign keys (`UserProfile.activeOrganization` is nullable; `AiAnalysis.meeting` is one-way nullable).
- Multi-step state transitions (`createOrganization`, `acceptInvitation`, `createProjectPlan`) MUST use `@transaction`.
- All clients (web + Flutter) talk exclusively to `/api/v1/*` — never directly to Data Connect.
- Default Gemini models across schema, server, web, and Flutter: transcription `gemini-3.5-transcribe`, analysis `gemini-3.8-flash`.

## Review Focus

1. **Orphaned organization / partial seed rollback:** If seeding owner member, owner permissions, or `activeOrganizationId` fails during `createOrganization`, `@transaction` rolls back `organization_insert` so zero orphaned organizations remain and the 5-org limit is never poisoned.
2. **Re-inviting a previously declined/revoked email in the same org:** Because `Invitation` has `@unique(fields: ["organizationId", "email"])`, re-inviting finds the existing `(organizationId, email)` row and resets `status = "pending"`, `role`, `invitedByUid`, `expiresAt` instead of crashing on a unique violation.
3. **Organization with custom role overrides vs default role permissions:** When `OrganizationRolePermission` has no rows for a role, `resolveEffectivePermissions` falls back to `rbac.ts` defaults; when a role has been explicitly saved (including an empty permission list or subset), stored rows win without drifting across members.
4. **Meeting with multiple language transcripts and multiple analyses:** `MeetingTranscript` keyed by `(meeting, language)` hydrates both `transcript` (primary) and `transcripts` (map of language → transcript), and `AiAnalysis` reverse relation (`orderBy: [{ createdAt: DESC }]`) hydrates latest `analysis` / `analysisId` cleanly without duplicate JSON blobs on `Meeting`.
5. **Deleted/null actor or unlinked lead/project on existing rows:** Services safely handle `null` on nullable `@ref` relations (`createdBy`, `updatedBy`, `assignedTo`, `actor`, `sender`, `lead`, `project`, `activeOrganization`) without throwing `TypeError` during hydration.

---

### Task 1: Redesign Data Connect Schema & Connector + Regenerate SDKs

**Files:**
- Modify: `dataconnect/schema/schema.gql`
- Modify: `dataconnect/connector/queries.gql`
- Modify: `dataconnect/connector/mutations.gql`
- Generated: `admin_web/src/dataconnect-generated/*`, `flutter_app/lib/generated/dataconnect/*`

**Interfaces:**
- Produces: The complete 19-table GraphQL schema in `dataconnect/schema/schema.gql` (`UserProfile`, `UserSecretKey`, `Organization`, `OrganizationMember`, `OrganizationRolePermission`, `OrganizationMemberPermission`, `Invitation`, `Lead`, `LeadNote`, `Project`, `ProjectMember`, `Meeting`, `MeetingTranscript`, `MeetingProcessingJob`, `AiAnalysis`, `ProjectPlan`, `ProjectPlanMeeting`, `ProjectPlanAnalysis`, `NotificationMessage`, `ActivityLog`) and matching `@auth(level: NO_ACCESS)` connector operations.

- [ ] **Step 1: Replace `dataconnect/schema/schema.gql` with the 19-table redesigned schema from Spec §5**

Write every `@table`, `@ref(fields: "...")`, `@unique`, `@index`, `Any`, `[String!]`, and updated Gemini model defaults verbatim from Spec §5. Double-check:
- No `PlatformAdmin` table (`UserProfile.isPlatformAdmin: Boolean! @default(value: false)` instead).
- `UserProfile.activeOrganization: Organization @ref(fields: "activeOrganizationId")`.
- `Invitation.id: UUID! @default(expr: "uuidV4()")` with `@unique(fields: ["organizationId", "email"])`.
- `MeetingTranscript @table(key: ["meeting", "language"])`, `ProjectPlanMeeting @table(key: ["plan", "meeting"])`, `ProjectPlanAnalysis @table(key: ["plan", "analysis"])`.

- [ ] **Step 2: Update `dataconnect/connector/queries.gql` and `dataconnect/connector/mutations.gql`**

Keep every operation `@auth(level: NO_ACCESS)`. Remove all dropped fields (`aiBaseUrl`, `aiSpeechModel`, `memberCount`, `rolePermissionsJson`, `permissionsJson`, `assignedTeamJson`, `*Name`, `*Json`, `PlatformAdmin`), update queries to select via `@ref` relations (`user { uid name email }`, `lead { id name }`, `organization { id name }`, etc.), and use `UUID`, `Any`, `[String!]` variable types.

- [ ] **Step 3: Validate schema & regenerate Data Connect SDKs**

Run: `firebase dataconnect:sdk:generate` from repo root.
Expected: Exits 0 with zero schema/connector compilation errors and regenerates `admin_web/src/dataconnect-generated/` and `flutter_app/lib/generated/dataconnect/`.

- [ ] **Step 4: Commit**

```bash
git add dataconnect/ admin_web/src/dataconnect-generated/ flutter_app/lib/generated/dataconnect/
git commit -m "feat(schema): redesign Data Connect schema into normalized relational model"
```

---

### Task 2: Auth, Profile, AI Settings, Tenant Authorization & Role Permissions Helpers

**Files:**
- Modify: `admin_web/src/server/auth/context.ts`
- Modify: `admin_web/src/server/authorization/rbac.ts`
- Modify: `admin_web/src/server/authorization/tenant.ts`
- Modify: `admin_web/src/server/services/profile.service.ts`
- Modify: `admin_web/src/server/services/ai.service.ts`
- Modify: `admin_web/src/server/ai/mask.ts`
- Modify: `admin_web/src/lib/ai/types.ts`
- Modify: `admin_web/src/lib/ai/settings.ts`
- Test: `admin_web/src/server/authorization/rbac.test.ts`
- Test: `admin_web/src/server/ai/mask.test.ts`

**Interfaces:**
- Produces:
  - `roleRowsToOverrideMap(rows: Array<{ role: string; permission: string; allowed: boolean }>): Record<string, string[]>` in `admin_web/src/server/authorization/rbac.ts`
  - `memberRowsToPermissions(rows: Array<{ permission: string; allowed: boolean }>): AppPermission[]` in `admin_web/src/server/authorization/rbac.ts`
  - `requireSuperadmin(ctx)` checking `userProfile.isPlatformAdmin`
  - `requireOrgMembership(ctx, orgId)` reading permissions strictly from `organizationMemberPermissions` + `organizationRolePermissions` and member identity from `user { name email photoUrl }`
  - `getAiSettingsMasked(ctx)` / `updateAiSettingsPreferences(ctx, input)` without dead `aiBaseUrl` / `aiSpeechModel` columns

- [ ] **Step 1: Add unit tests for normalized permission row helpers in `admin_web/src/server/authorization/rbac.test.ts`**

Add tests pinning Review Focus #3:
- `roleRowsToOverrideMap` groups allowed rows per role and preserves an explicit empty override when a role has only `allowed: false` rows.
- `resolveEffectivePermissions` falls back to defaults when a role is absent from `roleRowsToOverrideMap`, and applies overrides when present.
- `memberRowsToPermissions` returns only allowed valid `AppPermission` entries.

- [ ] **Step 2: Run unit tests to verify new tests fail**

Run: `npm test` in `admin_web/`.
Expected: FAIL because `roleRowsToOverrideMap` and `memberRowsToPermissions` are not exported yet.

- [ ] **Step 3: Implement `roleRowsToOverrideMap` & `memberRowsToPermissions` in `admin_web/src/server/authorization/rbac.ts`**

Implement both helpers cleanly and export them.

- [ ] **Step 4: Update `auth/context.ts`, `authorization/tenant.ts`, `profile.service.ts`, `ai.service.ts`, `ai/mask.ts`, `lib/ai/types.ts`, `lib/ai/settings.ts`**

- `auth/context.ts`: Query `userProfile(key: { uid: $uid }) { isPlatformAdmin status }` instead of `platformAdmin`.
- `authorization/tenant.ts`: Query `organizationMember`, `organizationMemberPermissions`, and `organizationMember.user { name email photoUrl }` (no `permissionsJson`, no `OrganizationMember.name/email`).
- `profile.service.ts`: Query `activeOrganizationId` as `UUID`, read memberships via `organizationMembers_on_user` + `organizationMemberPermissions` + `organizationRolePermissions` + `invitations(where: { email, status: "pending" }) { id organization { id name } role invitedBy { uid name } expiresAt createdAt }`. Drop `aiBaseUrl` / `aiSpeechModel`.
- `ai.service.ts`, `ai/mask.ts`, `lib/ai/types.ts`, `lib/ai/settings.ts`: Remove `aiBaseUrl` / `aiSpeechModel` from DB queries/mutations and update `mask.test.ts`.

- [ ] **Step 5: Run unit tests & check `rbac.test.ts` + `mask.test.ts`**

Run: `npm test` in `admin_web/`.
Expected: PASS on all tests in `rbac.test.ts` and `mask.test.ts`.

- [ ] **Step 6: Commit**

```bash
git add admin_web/src/server/auth/ admin_web/src/server/authorization/ admin_web/src/server/services/profile.service.ts admin_web/src/server/services/ai.service.ts admin_web/src/server/ai/ admin_web/src/lib/ai/
git commit -m "refactor(admin_web): align auth, rbac, profile, and ai services to normalized schema"
```

---

### Task 3: Organization, Team, Activity & Superadmin Services (`admin_web`)

**Files:**
- Modify: `admin_web/src/server/services/organization.service.ts`
- Modify: `admin_web/src/server/services/team.service.ts`
- Modify: `admin_web/src/server/services/activity.service.ts`
- Modify: `admin_web/src/server/services/superadmin.service.ts`
- Modify: `admin_web/src/app/api/v1/invitations/[invitationId]/accept/route.ts` (verify UUID param handling)
- Modify: `admin_web/src/app/api/v1/invitations/[invitationId]/decline/route.ts` (verify UUID param handling)
- Modify: `admin_web/src/app/api/v1/organizations/[orgId]/invitations/[invitationId]/route.ts` (verify UUID param handling)
- Test: `admin_web/src/server/services/schema-hydration.test.ts` (create)

**Interfaces:**
- Consumes: `roleRowsToOverrideMap`, `memberRowsToPermissions` from Task 2.
- Produces:
  - Transactional `createOrganization` (`@transaction` seeding org + owner member + `OrganizationMemberPermission` rows + `activeOrganizationId: UUID!`), computing `memberCount` from `organizationMembers_on_organization`.
  - Transactional `acceptInvitation` and re-invite upsert handling `@unique(fields: ["organizationId", "email"])` (UUID `Invitation.id`).
  - `recordActivity(orgId, { action, entityType, entityId, leadId, projectId, actorUid, summary })` storing real `leadId: UUID`, `projectId: UUID`, `actorUid: String` FKs (no `actorName`).
  - `superadmin.service.ts` using `UserProfile.isPlatformAdmin`, computed `memberCount`, and normalized relations.

- [ ] **Step 1: Write unit tests in `admin_web/src/server/services/schema-hydration.test.ts`**

Add tests pinning Review Focus #1, #2, and #5:
- Verify pure hydration helpers handle `null` actor / `null` lead / `null` project gracefully without throwing (fallback to `''` / `null`).
- Verify `buildOrgSummary` computes `memberCount` from member rows and maps `owner.uid` → `ownerId`.
- Verify `buildInvitationDto` hydrates `organizationName` from `organization.name` and `invitedByName` from `invitedBy?.name ?? ''`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test` in `admin_web/`.
Expected: FAIL until helpers are implemented.

- [ ] **Step 3: Refactor `organization.service.ts`, `team.service.ts`, `activity.service.ts`, `superadmin.service.ts`**

- `organization.service.ts`:
  - Wrap org creation + owner member insert + `OrganizationMemberPermission_insertMany` + `userProfile_update(activeOrganizationId: $orgId)` in a single `@transaction` mutation (using a server-generated UUID or two-step with `@transaction` / compensating cleanup if Data Connect requires ID first — note Data Connect `@transaction` supports client-generated `$orgId: UUID!` via `randomUUID()` so ALL inserts run in ONE atomic `@transaction`!).
  - Compute `memberCount` from `organizationMembers_on_organization { userUid }` length.
  - Hydrate `rolePermissions` map from `organizationRolePermissions_on_organization`.
- `team.service.ts`:
  - Replace deterministic string invitation IDs with `UUID` lookup by `(organizationId, email)`: if an invitation row already exists for `(organizationId, email)`, update it back to `status: "pending"`, `role`, `invitedByUid`, `expiresAt`; otherwise insert a new row (`id: UUID`).
  - Read member details from `user { uid name email photoUrl }` and permissions from `organizationMemberPermissions`.
  - Wrap `acceptInvitation` in `@transaction` (upsert member + insert member permission rows + mark invitation accepted + set `activeOrganizationId: $orgId`).
  - Role permission matrix writes directly to `OrganizationRolePermission` (storing explicit `allowed: true/false` or full role permission rows) and syncs `OrganizationMemberPermission` for members of that role.
- `activity.service.ts`:
  - Store `leadId: UUID`, `projectId: UUID`, `actorUid: String` (no `actorName`), and hydrate `actorName` from `actor { name }`.
- `superadmin.service.ts`:
  - Toggle `userProfile.isPlatformAdmin` (instead of `PlatformAdmin`), remove all `memberCount` counter writes, `rolePermissionsJson`, `permissionsJson`, and read meeting transcripts/analyses from `MeetingTranscript` + `AiAnalysis`.

- [ ] **Step 4: Run unit tests**

Run: `npm test` in `admin_web/`.
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add admin_web/src/server/services/organization.service.ts admin_web/src/server/services/team.service.ts admin_web/src/server/services/activity.service.ts admin_web/src/server/services/superadmin.service.ts admin_web/src/server/services/schema-hydration.test.ts
git commit -m "refactor(admin_web): update org, team, activity, and superadmin services to relational schema"
```

---

### Task 4: Lead, Project, Dashboard, Meeting, Plan & Delivery Services (`admin_web`)

**Files:**
- Modify: `admin_web/src/server/services/lead.service.ts`
- Modify: `admin_web/src/server/services/project.service.ts`
- Modify: `admin_web/src/server/services/dashboard.service.ts`
- Modify: `admin_web/src/server/services/meeting.service.ts`
- Modify: `admin_web/src/server/services/meeting_ai.service.ts`
- Modify: `admin_web/src/server/services/meeting_jobs.service.ts`
- Modify: `admin_web/src/server/services/plan.service.ts`
- Modify: `admin_web/src/server/services/delivery.service.ts`
- Modify: `admin_web/src/server/services/schema-hydration.test.ts`

**Interfaces:**
- Produces:
  - `hydrateMeetingTranscripts(rows)` returning `{ transcript, transcripts, provider, transcriptionModel }` (Review Focus #4).
  - `hydrateMeetingLatestAnalysis(rows)` returning `{ analysis, analysisId, analysisModel, provider }` (Review Focus #4).
  - All `/api/v1` endpoints for leads, projects, dashboard, meetings, plans, and notifications reading/writing purely normalized relations, `Any` JSONB, `[String!]` arrays, `ProjectMember`, `MeetingTranscript`, `AiAnalysis`, `ProjectPlanMeeting`, and `ProjectPlanAnalysis`.

- [ ] **Step 1: Add unit tests in `schema-hydration.test.ts` for Meeting transcript/analysis & ProjectMember hydration**

Pin Review Focus #4 & #5:
- Multi-language `MeetingTranscript` rows (`en` primary + `hi` secondary) hydrate `transcript` = primary and `transcripts` = `{ en: ..., hi: ... }`.
- Empty `MeetingTranscript` / `AiAnalysis` arrays return `transcript: null, transcripts: {}, analysis: null, analysisId: null`.
- `ProjectMember` rows hydrate `assignedTeam: string[]` (UIDs) and `assignedTeamMembers` (with `uid`, `name`, `email`, `roleTag`).

- [ ] **Step 2: Run tests to verify new tests fail**

Run: `npm test` in `admin_web/`.
Expected: FAIL until hydration helpers are exported.

- [ ] **Step 3: Refactor all 8 services**

- `lead.service.ts`: Use `tags: [String!]`, `assignedTo { uid name }`, `createdBy { uid name }`, `updatedBy { uid name }`, and `leadNotes { author { uid name } }` (drop `tagsJson`, `assignedToName`, `authorName`).
- `project.service.ts`: Use `technologies: [String!]`, `lead { id name }`, `projectMembers_on_project { user { uid name email photoUrl } roleTag assignedAt }` (drop `technologiesJson`, `assignedTeamJson`, `leadName`). Read analyses via `aiAnalyses_on_project` with `transcript` / `analysis` JSONB directly (no `JSON.parse`).
- `dashboard.service.ts`: Query `projectMembers_on_project { userUid }` instead of `assignedTeamJson`.
- `meeting.service.ts`: Query `lead { id name }`, `project { id name }`, `createdBy { uid name }`, `meetingTranscripts_on_meeting { language isPrimary transcript provider model updatedAt }`, and `aiAnalyses_on_meeting(orderBy: [{ createdAt: DESC }], limit: 1) { id analysis provider transcriptionModel analysisModel createdAt }`. On `createMeeting` / `updateMeeting`, upsert `MeetingTranscript` rows when `transcript` / `transcripts` are provided and upsert/insert `AiAnalysis` when `analysis` is provided.
- `meeting_ai.service.ts` & `meeting_jobs.service.ts`: Upsert `MeetingTranscript` on transcribe/translate, insert `AiAnalysis` (with `meetingId`, `analysis: Any!`, no duplicate `transcript` when linked to a meeting), update `Meeting.summary` + `Meeting.status`, and use `triggeredByUid` on `MeetingProcessingJob`. Check project members via `projectMembers_on_project` instead of `assignedTeamJson`.
- `plan.service.ts`: Store `plan: Any!` directly; wrap `projectPlan_insert` + `projectPlanMeeting_insertMany` + `projectPlanAnalysis_insertMany` in `@transaction` (with `randomUUID()` plan ID); hydrate `sourceMeetingIds` / `sourceAnalysisIds` from `projectPlanMeetings_on_plan` and `projectPlanAnalyses_on_plan`; read project analyses cleanly from `AiAnalysis`.
- `delivery.service.ts`: Use `recipientUid`, `senderUid`, `projectId` FKs on `NotificationMessage`; hydrate `recipientEmail` from `recipient.email` and `senderName` from `sender?.name ?? ''`.

- [ ] **Step 4: Run `npm run typecheck` and `npm test` in `admin_web/`**

Run: `npm run typecheck && npm test` in `admin_web/`.
Expected: Exit 0, zero TypeScript errors, all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add admin_web/src/server/services/
git commit -m "refactor(admin_web): migrate lead, project, meeting, plan, and delivery services to relational schema"
```

---

### Task 5: Cloud Functions Alignment (`functions/`)

**Files:**
- Modify: `functions/src/lib/auth.ts`
- Modify: `functions/src/lib/activity.ts`
- Modify: `functions/src/organizations.ts`
- Modify: `functions/src/members.ts`
- Modify: `functions/src/superadmin.ts`
- Modify: `functions/src/data.ts`
- Modify: `functions/src/secrets.ts`
- Modify: `functions/src/workers/meeting_processor.ts`

**Interfaces:**
- Consumes: Redesigned `dataconnect/schema/schema.gql` from Task 1.
- Produces: All Cloud Functions & worker mutations compiling cleanly against the redesigned schema (`UserProfile.isPlatformAdmin`, `OrganizationRolePermission`, `OrganizationMemberPermission`, `MeetingTranscript`, `AiAnalysis` `Any`, `ProjectMember`, `tags`/`technologies` arrays, nullable actor FKs, no `memberCount`/`*Name`/`*Json`).

- [ ] **Step 1: Update `functions/src/lib/auth.ts` and `functions/src/lib/activity.ts`**

- `auth.ts`: Check `userProfile.isPlatformAdmin` instead of `platformAdmin`.
- `activity.ts`: Write `leadId: UUID`, `projectId: UUID`, `actorUid: String` (drop `actorName`).

- [ ] **Step 2: Update `organizations.ts`, `members.ts`, `superadmin.ts`, `data.ts`, `secrets.ts`**

Update all GraphQL queries/mutations to match the redesigned schema (normalized permissions, `UUID` invitation IDs, `activeOrganizationId: UUID!`, no `memberCount` writes, no `*Json` / `*Name` columns, `UserProfile.isPlatformAdmin`).

- [ ] **Step 3: Update `functions/src/workers/meeting_processor.ts`**

Write transcripts via `meetingTranscript_upsert` (with `transcript: Any!`), write analysis via `aiAnalysis_insert` (with `meetingId: UUID!`, `analysis: Any!`), and update `Meeting.status` + `Meeting.summary` (no `transcriptJson` / `analysisJson` / `analysisId` on `Meeting`).

- [ ] **Step 4: Typecheck, build, and test `functions/`**

Run: `npm run build && npm test` in `functions/`.
Expected: Exit 0, zero TypeScript errors, all unit tests PASS.

- [ ] **Step 5: Commit**

```bash
git add functions/src/
git commit -m "refactor(functions): align Cloud Functions and meeting worker with redesigned schema"
```

---

### Task 6: Web UI (`admin_web/src/features/`) & Flutter App (`flutter_app/lib/`) Alignment

**Files:**
- Modify: Any `admin_web/src/features/` or `admin_web/src/lib/` files referencing dead fields (`aiBaseUrl`, `aiSpeechModel`, deterministic invitation IDs, or legacy JSON fields)
- Modify: `flutter_app/lib/features/ai_analysis/presentation/ai_settings_cubit.dart` (clean up unused dead setters if safe)
- Modify: `flutter_app/lib/features/projects/data/project_repository.dart` & `flutter_app/lib/features/dashboard/data/dashboard_repository.dart` (clean up legacy `assignedTeamJson` fallback)
- Modify: `flutter_app/lib/features/meetings/data/meeting_repository.dart` & `flutter_app/lib/features/meetings/domain/meeting.dart` (verify hydrated transcript/transcripts/analysis parsing)
- Modify: `docs/api/openapi-v1.yaml` (align schema fields)

- [ ] **Step 1: Audit `admin_web/src/features/` and `admin_web/src/lib/` for any references to dropped columns or stale types**

Grep for `aiBaseUrl`, `aiSpeechModel`, `rolePermissionsJson`, `permissionsJson`, `assignedTeamJson`, `tagsJson`, `technologiesJson`, `sourceMeetingIdsJson`, `sourceAnalysisIdsJson`, `transcriptsJson`, `transcriptJson`, `analysisJson`, `deterministicInvitationId`. Update any remaining callers/types cleanly.

- [ ] **Step 2: Audit & clean up `flutter_app/lib/` models & repositories**

Verify `Organization`, `OrgMember`, `Invitation`, `Lead`, `Project`, `Meeting`, `AiAnalysisRecord`, `ProjectPlan`, and `AiSettings` parse the exact `/api/v1/*` payloads returned by the updated services, and remove dead `assignedTeamJson` fallback code.

- [ ] **Step 3: Run full verification across `admin_web` and `flutter_app`**

Run:
- `npm run typecheck && npm run lint && npm test && npm run build` in `admin_web/`
- `flutter analyze && flutter test` in `flutter_app/`
Expected: Exit 0 on all checks; zero errors in `admin_web` build/typecheck/tests and zero analyzer errors / passing tests in `flutter_app`.

- [ ] **Step 4: Commit**

```bash
git add admin_web/ flutter_app/ docs/api/openapi-v1.yaml
git commit -m "refactor(clients): align web UI and Flutter app models with redesigned relational schema"
```

---

### Task 7: Migrate Dev Cloud SQL & Deploy Data Connect Schema

**Files:**
- None (operational verification against dev Firebase Data Connect project `resiliencesoft-briefly-ai`)

- [ ] **Step 1: Check SQL migration diff**

Run: `firebase dataconnect:sql:diff` from repo root.
Expected: Clean diff dropping legacy columns/tables and creating the new FKs, join tables, `@unique` constraints, and `@index` indexes.

- [ ] **Step 2: Apply migration & deploy Data Connect schema + connector**

Run: `firebase dataconnect:sql:migrate --force` and `firebase deploy --only dataconnect` from repo root.
Expected: Migration applies cleanly to `ai-lead-management-fdc` and Data Connect service `resiliencesoft-briefly-ai-service` deploys with zero errors.

- [ ] **Step 3: End-to-end smoke check**

Verify a live GraphQL introspection / `gqlRead` against `resiliencesoft-briefly-ai-service` confirms all 19 tables and relations are live and queryable.
