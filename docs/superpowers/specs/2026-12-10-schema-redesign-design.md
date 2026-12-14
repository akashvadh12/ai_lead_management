# Relational Database Schema Redesign (Approach A + C)

**Date:** 2026-12-10  
**Status:** Draft (pending approval)  
**Scope:** Firebase Data Connect (`dataconnect/`), Next.js unified backend & web UI (`admin_web/`), Cloud Functions (`functions/`), and Flutter app (`flutter_app/`).

---

## 1. Intent & Why

The current `dataconnect/schema/schema.gql` (16 tables) was ported directly from Firestore into PostgreSQL/Data Connect. As a result, it has five structural problems:

1. **Disconnected tables (missing foreign keys):** `Meeting` (`leadId`, `projectId`, `analysisId`), `AiAnalysis` (`meetingId`), `ProjectPlan` (`parentPlanId`), `NotificationMessage` (`projectId`, `recipientUid`, `senderUid`), `UserProfile` (`activeOrganizationId: String`), `Organization` (`ownerId`), `Lead` (`assignedToUid`), and `ActivityLog` (`leadId`, `projectId`, `actorId`) store bare IDs instead of `@ref` relations. This already caused production bugs (`UUID!` vs `String` mismatch on `activeOrganizationId`).
2. **Duplicate sources of truth (split-brain):**
   - Permissions exist both in JSON blobs (`Organization.rolePermissionsJson`, `OrganizationMember.permissionsJson`) and in normalized tables (`OrganizationRolePermission`, `OrganizationMemberPermission`).
   - Project teams exist both in `Project.assignedTeamJson` and in `ProjectMember`.
   - Meeting transcripts and analyses are duplicated across `Meeting` (`transcriptJson`, `transcriptsJson`, `analysisJson`) and `AiAnalysis` (`transcriptJson`, `analysisJson`).
3. **Stale denormalized copies & manual counters:** Display names/emails are copied into 10+ child tables (`OrganizationMember.name/email`, `Project.leadName`, `Meeting.leadName/projectName/createdByName`, `Lead.assignedToName`, `Invitation.organizationName/invitedByName`, `NotificationMessage.recipientEmail/senderName`, `ActivityLog.actorName`), and `Organization.memberCount` is manually incremented/decremented.
4. **Stringified JSON & dead columns:** Arrays (`tagsJson`, `technologiesJson`, `sourceMeetingIdsJson`, `sourceAnalysisIdsJson`) and JSON documents (`planJson`, `analysisJson`, `transcriptJson`) are stored as `String` instead of PostgreSQL arrays (`[String!]`) / `jsonb` (`Any`) / join tables. `UserProfile.aiBaseUrl` and `UserProfile.aiSpeechModel` are dead columns always written as `""`, and model defaults in the schema (`gemini-3.6-flash`) drift from the app defaults (`gemini-3.5-transcribe`, `gemini-3.8-flash`).
5. **Missing constraints & indexes:** Zero `@unique` or `@index` annotations exist across the entire schema.

Because there is **no production data** yet, we can reshape the schema cleanly in one coordinated pass and update all consumers (`admin_web`, `functions`, and `flutter_app`) to match.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Every entity relationship is enforced by real PostgreSQL foreign keys via Data Connect `@ref`.
- Every piece of state has **one** canonical source of truth (no split-brain JSON + table pairs).
- No stale denormalized name/email columns or manual counters (`memberCount`); read display fields through GraphQL relations and compute counts from rows.
- Native PostgreSQL column types: `Any` (`jsonb`) for structured documents, `[String!]` for tag/tech arrays, and proper join tables for many-to-many links.
- Explicit `@unique` constraints and `@index` definitions for every hot query pattern.
- Use `@transaction` on multi-step mutations (such as organization creation and invitation acceptance) so partial writes cannot leave orphaned rows.
- Keep `admin_web` (services + UI), `functions`, and `flutter_app` 100% aligned with the redesigned schema and `/api/v1` responses.

### Non-Goals
- Backfilling or zero-downtime migration of existing dev rows (dev database can be reset/migrated destructively via `firebase dataconnect:sql:migrate`).
- Changing authentication architecture (Firebase Auth + Next.js `/api/v1` session cookie / Bearer token + Data Connect Admin SDK with `@auth(level: NO_ACCESS)` remains unchanged).
- Rebuilding Firebase Storage architecture (user is enabling `resiliencesoft-briefly-ai.firebasestorage.app` in Firebase Console; the `/api/v1/storage/signed` HMAC fallback stays in place).

### Anti-Goals
- Circular non-nullable foreign keys that prevent clean inserts or deletes.
- Non-nullable `@ref` on audit/actor fields (`createdBy`, `updatedBy`, `actor`, `sender`), which would block user deletion or cascade-delete org business data.
- Re-introducing client-side direct Data Connect calls from web or Flutter (all client traffic stays on `/api/v1/*`).

---

## 3. Constraints

- **Data Connect capabilities (verified against `dataconnect/.dataconnect/schema/prelude.gql`):**
  - Supports `@table(key: ...)`, `@ref(fields: [...], references: [...])`, `@unique`, `@index(fields: [...], order: [...], type: BTREE | GIN)`, `@default(value | expr)`, `@transaction`, `UUID`, `Any` (`jsonb`), `[String!]`.
  - `@ref` does **not** accept an `onDelete` parameter; Data Connect maps non-null `@ref` to `ON DELETE CASCADE` and nullable `@ref` to `ON DELETE SET NULL`. All containment vs optional/audit links must be modeled via nullability accordingly.
  - When a table has multiple `@ref` fields targeting the same parent table (e.g., `createdBy` and `updatedBy` both targeting `UserProfile`), each must declare explicit `@ref(fields: "...")` names to avoid FK column collisions.
- **Security model:** Every operation in `dataconnect/connector/{queries,mutations}.gql` remains `@auth(level: NO_ACCESS)`.
- **API contract continuity:** `/api/v1/*` routes continue serving clean JSON shapes for both `admin_web` and `flutter_app`. Where a client field improves (e.g., cleaner nested user/lead/project objects or consistent permission/member shapes), both `admin_web` and `flutter_app` models are updated together.

---

## 4. Approaches Considered

| Approach | Summary | Tradeoff |
|---|---|---|
| **A — Clean Relational Core** | Wire missing FKs, remove duplicate sources of truth & denormalized copies, native Postgres types + indexes, keep `/api/v1` stable. | Clean relational model with manageable blast radius, but keeps `PlatformAdmin` separate and leaves transcripts/plan-sources slightly coarse. |
| **B — Minimal Relational Patch** | Only wire missing FKs + indexes; keep existing JSON columns and duplicate tables. | Lowest churn, but retains split-brain permissions, duplicate team/analysis blobs, and stale `*Name` columns. |
| **C — Full 3NF Consolidation** | Fold `PlatformAdmin` into `UserProfile`, extract `MeetingTranscript` and `ProjectPlanMeeting`/`ProjectPlanAnalysis` join tables, drop all JSON shadow copies. | Cleanest possible normalized model, but touches more services/UI. |

**Chosen Approach: Hybrid of A + C** (selected by user).  
We perform the full relational consolidation (folding `PlatformAdmin` into `UserProfile`, splitting `MeetingTranscript` out of `Meeting`, using `ProjectPlanMeeting` + `ProjectPlanAnalysis` join tables, using normalized `OrganizationRolePermission`, `OrganizationMemberPermission`, and `ProjectMember` as single sources of truth, dropping all denormalized name/email copies and manual counters), and update `admin_web`, `functions`, and `flutter_app` end-to-end.

---

## 5. Target Schema Design (`dataconnect/schema/schema.gql`)

### Entity-Relationship Overview

```
UserProfile (uid, isPlatformAdmin, activeOrganization -> Organization?)
 ├──< UserSecretKey (user, provider)
 ├──< OrganizationMember (organization, user)
 ├──< OrganizationMemberPermission (organization, user, permission)
 ├──< ProjectMember (project, organization, user)
 └──< NotificationMessage (recipient -> UserProfile, sender -> UserProfile?)

Organization (id, slug @unique, owner -> UserProfile!)
 ├──< OrganizationMember
 ├──< OrganizationRolePermission (organization, role, permission)
 ├──< OrganizationMemberPermission
 ├──< Invitation (id, [organization, email] @unique)
 ├──< Lead (assignedTo -> UserProfile?, tags: [String!])
 │     ├──< LeadNote (author -> UserProfile?)
 │     └──< Project (technologies: [String!])
 │           ├──< ProjectMember
 │           ├──< Meeting (lead?, project?, audio metadata)
 │           │     ├──< MeetingTranscript (meeting, language, transcript: Any!)
 │           │     ├──< MeetingProcessingJob (idempotencyKey @unique)
 │           │     └──< AiAnalysis (meeting?, lead?, project?, analysis: Any!)
 │           └──< ProjectPlan ([project, version] @unique, parentPlan -> ProjectPlan?, plan: Any!)
 │                 ├──< ProjectPlanMeeting (plan, meeting)
 │                 └──< ProjectPlanAnalysis (plan, analysis)
 ├──< NotificationMessage (project?)
 └──< ActivityLog (lead?, project?, actor -> UserProfile?)
```

### Complete Table Definitions (16 → 17 clean tables, 0 redundant tables)

1. **`UserProfile`** `@table(key: "uid")` `@index(fields: ["email"])` `@index(fields: ["isPlatformAdmin"])`
   - `uid: String!`
   - `name: String!`
   - `email: String!`
   - `phone: String! @default(value: "")`
   - `photoUrl: String`
   - `status: String! @default(value: "active")`
   - `isPlatformAdmin: Boolean! @default(value: false)` *(replaces `PlatformAdmin` table)*
   - `themeMode: String! @default(value: "system")`
   - `activeOrganization: Organization @ref(fields: "activeOrganizationId")` *(replaces `activeOrganizationId: String`; nullable `UUID` FK → `SET NULL` on org delete)*
   - `aiProvider: String! @default(value: "gemini")`
   - `aiTranscriptionModel: String! @default(value: "gemini-3.5-transcribe")`
   - `aiAnalysisModel: String! @default(value: "gemini-3.8-flash")`
   - `createdAt: Timestamp! @default(expr: "request.time")`
   - `updatedAt: Timestamp! @default(expr: "request.time")`
   - *Removed:* `aiBaseUrl`, `aiSpeechModel`, standalone `PlatformAdmin` table.

2. **`UserSecretKey`** `@table(key: ["user", "provider"])`
   - `user: UserProfile! @ref(fields: "userUid")`
   - `provider: String!`
   - `encryptedKey: String!`
   - `iv: String!`
   - `salt: String!`
   - `authTag: String!`
   - `keyVersion: Int! @default(value: 1)`
   - `updatedAt: Timestamp! @default(expr: "request.time")`

3. **`Organization`** `@table(key: "id")` `@index(fields: ["ownerUid"])` `@index(fields: ["status"])`
   - `id: UUID! @default(expr: "uuidV4()")`
   - `name: String!`
   - `slug: String! @unique`
   - `owner: UserProfile! @ref(fields: "ownerUid")`
   - `logoUrl: String`
   - `plan: String! @default(value: "free")`
   - `status: String! @default(value: "active")`
   - `industry: String! @default(value: "")`
   - `website: String! @default(value: "")`
   - `phone: String! @default(value: "")`
   - `address: String! @default(value: "")`
   - `description: String! @default(value: "")`
   - `maxMembers: Int! @default(value: 25)`
   - `maxLeads: Int! @default(value: 5000)`
   - `createdAt: Timestamp! @default(expr: "request.time")`
   - `updatedBy: UserProfile @ref(fields: "updatedByUid")`
   - `updatedAt: Timestamp! @default(expr: "request.time")`
   - *Removed:* `ownerId` (replaced by `owner` FK), `memberCount` (computed from `organizationMembers_on_organization`), `rolePermissionsJson` (replaced by `OrganizationRolePermission`).

4. **`OrganizationMember`** `@table(key: ["organization", "user"])` `@index(fields: ["userUid", "status"])` `@index(fields: ["organizationId", "role"])`
   - `organization: Organization! @ref(fields: "organizationId")`
   - `user: UserProfile! @ref(fields: "userUid")`
   - `role: String!`
   - `status: String! @default(value: "active")`
   - `invitedBy: UserProfile @ref(fields: "invitedByUid")`
   - `joinedAt: Timestamp! @default(expr: "request.time")`
   - `updatedAt: Timestamp! @default(expr: "request.time")`
   - *Removed:* `name`, `email` (read via `user { name email photoUrl }`), `permissionsJson` (replaced by `OrganizationMemberPermission`).

5. **`OrganizationRolePermission`** `@table(key: ["organization", "role", "permission"])`
   - `organization: Organization! @ref(fields: "organizationId")`
   - `role: String!`
   - `permission: String!`
   - `allowed: Boolean! @default(value: true)`
   - `updatedBy: UserProfile @ref(fields: "updatedByUid")`
   - `updatedAt: Timestamp! @default(expr: "request.time")`
   - *Single source of truth* for org role permission overrides. Absence of rows for a role means fall back to code defaults in `rbac.ts`; once a role is customized, its full set of allowed permissions is stored here (with `allowed: true/false` or explicit rows).

6. **`OrganizationMemberPermission`** `@table(key: ["organization", "user", "permission"])`
   - `organization: Organization! @ref(fields: "organizationId")`
   - `user: UserProfile! @ref(fields: "userUid")`
   - `permission: String!`
   - `allowed: Boolean! @default(value: true)`
   - `updatedAt: Timestamp! @default(expr: "request.time")`
   - *Single source of truth* for effective per-member permissions (seeded on join/creation, synced on role change or role-matrix update).

7. **`Invitation`** `@table(key: "id")` `@unique(fields: ["organizationId", "email"])` `@index(fields: ["email", "status"])` `@index(fields: ["organizationId", "status"])`
   - `id: UUID! @default(expr: "uuidV4()")`
   - `organization: Organization! @ref(fields: "organizationId")`
   - `email: String!`
   - `role: String!`
   - `status: String! @default(value: "pending")`
   - `invitedBy: UserProfile @ref(fields: "invitedByUid")`
   - `createdAt: Timestamp! @default(expr: "request.time")`
   - `expiresAt: Timestamp!`
   - *Removed:* `organizationName`, `invitedByName` (read via `organization { name }` and `invitedBy { name }`).
   - *Note:* Re-inviting an email in the same org updates the existing `(organizationId, email)` row back to `status: "pending"` with a new `expiresAt` and `role`.

8. **`Lead`** `@table(key: "id")` `@index(fields: ["organizationId", "archived", "updatedAt"], order: [ASC, ASC, DESC])` `@index(fields: ["organizationId", "status"])` `@index(fields: ["assignedToUid"])`
   - `id: UUID! @default(expr: "uuidV4()")`
   - `organization: Organization! @ref(fields: "organizationId")`
   - `name: String!`
   - `companyName: String! @default(value: "")`
   - `contactPerson: String! @default(value: "")`
   - `email: String! @default(value: "")`
   - `phone: String! @default(value: "")`
   - `whatsapp: String! @default(value: "")`
   - `source: String! @default(value: "other")`
   - `status: String! @default(value: "new")`
   - `priority: String! @default(value: "medium")`
   - `assignedTo: UserProfile @ref(fields: "assignedToUid")`
   - `description: String! @default(value: "")`
   - `tags: [String!]! @default(value: [])`
   - `archived: Boolean! @default(value: false)`
   - `lastContactedAt: Timestamp`
   - `createdBy: UserProfile @ref(fields: "createdByUid")`
   - `createdAt: Timestamp! @default(expr: "request.time")`
   - `updatedBy: UserProfile @ref(fields: "updatedByUid")`
   - `updatedAt: Timestamp! @default(expr: "request.time")`
   - *Removed:* `assignedToName`, `tagsJson`.

9. **`LeadNote`** `@table(key: "id")` `@index(fields: ["leadId", "createdAt"], order: [ASC, DESC])`
   - `id: UUID! @default(expr: "uuidV4()")`
   - `organization: Organization! @ref(fields: "organizationId")`
   - `lead: Lead! @ref(fields: "leadId")`
   - `content: String!`
   - `author: UserProfile @ref(fields: "authorUid")`
   - `createdAt: Timestamp! @default(expr: "request.time")`
   - *Removed:* `authorName`.

10. **`Project`** `@table(key: "id")` `@index(fields: ["organizationId", "updatedAt"], order: [ASC, DESC])` `@index(fields: ["organizationId", "leadId"])`
    - `id: UUID! @default(expr: "uuidV4()")`
    - `organization: Organization! @ref(fields: "organizationId")`
    - `lead: Lead! @ref(fields: "leadId")`
    - `name: String!`
    - `description: String! @default(value: "")`
    - `category: String! @default(value: "other")`
    - `status: String! @default(value: "discovery")`
    - `objectives: String! @default(value: "")`
    - `scope: String! @default(value: "")`
    - `deliverables: String! @default(value: "")`
    - `budget: Float`
    - `currency: String! @default(value: "INR")`
    - `timeline: String! @default(value: "")`
    - `technologies: [String!]! @default(value: [])`
    - `overview: String! @default(value: "")`
    - `overviewVersion: Int! @default(value: 0)`
    - `createdBy: UserProfile @ref(fields: "createdByUid")`
    - `createdAt: Timestamp! @default(expr: "request.time")`
    - `updatedBy: UserProfile @ref(fields: "updatedByUid")`
    - `updatedAt: Timestamp! @default(expr: "request.time")`
    - *Removed:* `leadName`, `technologiesJson`, `assignedTeamJson` (single source of truth is `ProjectMember`).

11. **`ProjectMember`** `@table(key: ["project", "user"])` `@index(fields: ["organizationId", "userUid"])`
    - `project: Project! @ref(fields: "projectId")`
    - `organization: Organization! @ref(fields: "organizationId")`
    - `user: UserProfile! @ref(fields: "userUid")`
    - `roleTag: String! @default(value: "member")`
    - `assignedAt: Timestamp! @default(expr: "request.time")`

12. **`Meeting`** `@table(key: "id")` `@index(fields: ["organizationId", "createdAt"], order: [ASC, DESC])` `@index(fields: ["organizationId", "projectId", "createdAt"], order: [ASC, ASC, DESC])` `@index(fields: ["organizationId", "leadId"])`
    - `id: UUID! @default(expr: "uuidV4()")`
    - `organization: Organization! @ref(fields: "organizationId")`
    - `lead: Lead @ref(fields: "leadId")`
    - `project: Project @ref(fields: "projectId")`
    - `title: String!`
    - `status: String! @default(value: "recorded")`
    - `source: String! @default(value: "recording")`
    - `language: String! @default(value: "auto")`
    - `durationSeconds: Int! @default(value: 0)`
    - `summary: String! @default(value: "")`
    - `errorMessage: String! @default(value: "")`
    - `audioStoragePath: String`
    - `audioFileName: String`
    - `audioMimeType: String`
    - `audioBytes: Int`
    - `createdBy: UserProfile @ref(fields: "createdByUid")`
    - `createdAt: Timestamp! @default(expr: "request.time")`
    - `updatedBy: UserProfile @ref(fields: "updatedByUid")`
    - `updatedAt: Timestamp! @default(expr: "request.time")`
    - *Removed:* `leadName`, `projectName`, `createdByName`, `analysisId`, `provider`, `transcriptionModel`, `analysisModel`, `transcriptJson`, `transcriptsJson`, `analysisJson`.

13. **`MeetingTranscript`** `@table(key: ["meeting", "language"])` `@index(fields: ["organizationId", "meetingId"])`
    - `meeting: Meeting! @ref(fields: "meetingId")`
    - `organization: Organization! @ref(fields: "organizationId")`
    - `language: String!` *(e.g. `"en"`, `"hi"`, `"hinglish"`, `"auto"`)*
    - `isPrimary: Boolean! @default(value: false)`
    - `transcript: Any!` *(structured `{ language, fullText, segments: [...] }` JSONB)*
    - `provider: String! @default(value: "gemini")`
    - `model: String! @default(value: "")`
    - `createdAt: Timestamp! @default(expr: "request.time")`
    - `updatedAt: Timestamp! @default(expr: "request.time")`

14. **`MeetingProcessingJob`** `@table(key: "id")` `@index(fields: ["meetingId", "createdAt"], order: [ASC, DESC])` `@index(fields: ["organizationId", "status"])`
    - `id: UUID! @default(expr: "uuidV4()")`
    - `organization: Organization! @ref(fields: "organizationId")`
    - `meeting: Meeting! @ref(fields: "meetingId")`
    - `idempotencyKey: String! @unique`
    - `status: String! @default(value: "queued")`
    - `attempts: Int! @default(value: 0)`
    - `errorMessage: String! @default(value: "")`
    - `triggeredBy: UserProfile @ref(fields: "triggeredByUid")`
    - `startedAt: Timestamp`
    - `completedAt: Timestamp`
    - `createdAt: Timestamp! @default(expr: "request.time")`
    - `updatedAt: Timestamp! @default(expr: "request.time")`

15. **`AiAnalysis`** `@table(key: "id")` `@index(fields: ["organizationId", "createdAt"], order: [ASC, DESC])` `@index(fields: ["projectId", "createdAt"], order: [ASC, DESC])` `@index(fields: ["meetingId", "createdAt"], order: [ASC, DESC])`
    - `id: UUID! @default(expr: "uuidV4()")`
    - `organization: Organization! @ref(fields: "organizationId")`
    - `lead: Lead @ref(fields: "leadId")`
    - `project: Project @ref(fields: "projectId")`
    - `meeting: Meeting @ref(fields: "meetingId")`
    - `title: String!`
    - `sourceType: String!`
    - `sourceFileName: String! @default(value: "")`
    - `language: String!`
    - `provider: String! @default(value: "gemini")`
    - `transcriptionModel: String`
    - `analysisModel: String!`
    - `transcript: Any` *(nullable; used for standalone text analyses without a `Meeting` row; meeting transcripts live in `MeetingTranscript`)*
    - `analysis: Any!`
    - `createdBy: UserProfile @ref(fields: "createdByUid")`
    - `createdAt: Timestamp! @default(expr: "request.time")`
    - *Removed:* `createdByName`, `transcriptJson`, `analysisJson`.

16. **`ProjectPlan`** `@table(key: "id")` `@unique(fields: ["projectId", "version"])` `@index(fields: ["organizationId", "updatedAt"], order: [ASC, DESC])` `@index(fields: ["projectId", "version"], order: [ASC, DESC])`
    - `id: UUID! @default(expr: "uuidV4()")`
    - `organization: Organization! @ref(fields: "organizationId")`
    - `project: Project! @ref(fields: "projectId")`
    - `version: Int!`
    - `title: String!`
    - `summary: String! @default(value: "")`
    - `status: String! @default(value: "draft")`
    - `plan: Any!`
    - `instructions: String! @default(value: "")`
    - `provider: String! @default(value: "gemini")`
    - `model: String! @default(value: "")`
    - `generatedBy: String! @default(value: "ai")`
    - `parentPlan: ProjectPlan @ref(fields: "parentPlanId")`
    - `lastSentAt: Timestamp`
    - `createdBy: UserProfile @ref(fields: "createdByUid")`
    - `createdAt: Timestamp! @default(expr: "request.time")`
    - `updatedBy: UserProfile @ref(fields: "updatedByUid")`
    - `updatedAt: Timestamp! @default(expr: "request.time")`
    - *Removed:* `planJson`, `sourceMeetingIdsJson`, `sourceAnalysisIdsJson`, `createdByName`.

17. **Plan Source Join Tables:**
    - **`ProjectPlanMeeting`** `@table(key: ["plan", "meeting"])`
      - `plan: ProjectPlan! @ref(fields: "planId")`
      - `meeting: Meeting! @ref(fields: "meetingId")`
    - **`ProjectPlanAnalysis`** `@table(key: ["plan", "analysis"])`
      - `plan: ProjectPlan! @ref(fields: "planId")`
      - `analysis: AiAnalysis! @ref(fields: "analysisId")`

18. **`NotificationMessage`** `@table(key: "id")` `@index(fields: ["organizationId", "recipientUid", "createdAt"], order: [ASC, ASC, DESC])` `@index(fields: ["recipientUid", "readAt"])`
    - `id: UUID! @default(expr: "uuidV4()")`
    - `organization: Organization! @ref(fields: "organizationId")`
    - `recipient: UserProfile! @ref(fields: "recipientUid")`
    - `sender: UserProfile @ref(fields: "senderUid")`
    - `project: Project @ref(fields: "projectId")`
    - `entityType: String!`
    - `entityId: String!`
    - `subject: String!`
    - `body: String!`
    - `channel: String! @default(value: "in_app")`
    - `deliveryStatus: String! @default(value: "delivered")`
    - `errorMessage: String! @default(value: "")`
    - `readAt: Timestamp`
    - `createdAt: Timestamp! @default(expr: "request.time")`
    - *Removed:* `recipientEmail`, `senderName`.

19. **`ActivityLog`** `@table(key: "id")` `@index(fields: ["organizationId", "createdAt"], order: [ASC, DESC])` `@index(fields: ["leadId", "createdAt"], order: [ASC, DESC])` `@index(fields: ["projectId", "createdAt"], order: [ASC, DESC])`
    - `id: UUID! @default(expr: "uuidV4()")`
    - `organization: Organization! @ref(fields: "organizationId")`
    - `lead: Lead @ref(fields: "leadId")`
    - `project: Project @ref(fields: "projectId")`
    - `actor: UserProfile @ref(fields: "actorUid")`
    - `action: String!`
    - `entityType: String!`
    - `entityId: String`
    - `summary: String!`
    - `createdAt: Timestamp! @default(expr: "request.time")`
    - *Removed:* `actorName`.

---

## 6. Service, Connector & Client Alignment

### 6.1 Data Connect Connector (`dataconnect/connector/{queries,mutations}.gql`)
- Update all connector queries/mutations to match the redesigned schema (still `@auth(level: NO_ACCESS)`), removing obsolete fields (`aiBaseUrl`, `aiSpeechModel`, `rolePermissionsJson`, `permissionsJson`, `assignedTeamJson`, `PlatformAdmin`, `*Name`, `*Json`) and using relation selections + `Any`/`[String!]` variables.
- Apply schema migration cleanly to the dev Cloud SQL instance via `firebase dataconnect:sql:migrate` and deploy via `firebase deploy --only dataconnect`.

### 6.2 `admin_web` Backend Services (`admin_web/src/server/`)
Every service updates its GraphQL queries/mutations to use the connected relations and single sources of truth, while returning clean, consistent JSON payloads on `/api/v1/*`:
- **`auth/context.ts` & `superadmin.service.ts`:** Read/update `UserProfile.isPlatformAdmin` instead of `PlatformAdmin`. Compute `memberCount` from `organizationMembers_on_organization` instead of maintaining a counter column.
- **`authorization/tenant.ts` & `team.service.ts`:**
  - Read effective permissions from `OrganizationMemberPermission` (single source of truth) and role matrix overrides from `OrganizationRolePermission` (single source of truth).
  - Read member `name`/`email`/`photoUrl` through `organizationMember.user`.
  - Read invitation `organizationName` via `invitation.organization.name` and `invitedByName` via `invitation.invitedBy.name`.
  - Use `@transaction` for `acceptInvitation` (create member + seed permissions + update invitation + set `activeOrganizationId`).
- **`organization.service.ts`:**
  - Use `@transaction` on `createOrganization` (insert org + upsert owner member + seed owner permissions + update `activeOrganizationId` as `UUID!`) so partial failures can never leave orphaned organizations.
  - Compute `memberCount` from `organizationMembers_on_organization` count.
- **`profile.service.ts` & `ai.service.ts`:**
  - `activeOrganizationId` is now `UUID` (matches `Organization.id` natively).
  - Drop `aiBaseUrl` and `aiSpeechModel` from DB queries/mutations.
- **`lead.service.ts`:**
  - Use `tags: [String!]` directly, `assignedTo { uid name email }`, `createdBy { uid name }`, `updatedBy { uid name }`, and `leadNotes { author { uid name } }`.
- **`project.service.ts` & `dashboard.service.ts`:**
  - Read/write team membership exclusively via `ProjectMember` (`projectMembers_on_project { user { uid name email photoUrl } roleTag assignedAt }`), removing `assignedTeamJson`.
  - Use `technologies: [String!]` directly and `lead { id name }`.
- **`meeting.service.ts`, `meeting_ai.service.ts`, `meeting_jobs.service.ts`:**
  - Store transcripts in `MeetingTranscript` (`upsert` per `(meetingId, language)`), analyses in `AiAnalysis` (`meetingId` FK, `analysis: Any!`), and read latest analysis + all language transcripts via reverse relations `meetingTranscripts_on_meeting` and `aiAnalyses_on_meeting`.
  - Return the same hydrated `transcript`, `transcripts`, `analysis`, `analysisId`, `leadName`, `projectName`, `createdByName`, `provider`, `transcriptionModel`, `analysisModel` fields on `/api/v1` responses by hydrating from relations, so UI components work seamlessly without breaking.
- **`plan.service.ts`:**
  - Store `plan: Any!`, `parentPlanId: UUID`, and link sources via `ProjectPlanMeeting` + `ProjectPlanAnalysis` join rows (in `@transaction`).
  - Read source analyses cleanly from `AiAnalysis` (no more merging duplicate `Meeting.analysisJson` vs `AiAnalysis.analysisJson`).
- **`delivery.service.ts` & `activity.service.ts`:**
  - Hydrate `recipientEmail`/`senderName` from `recipient`/`sender` relations on `NotificationMessage`, and `actorName` from `actor` relation on `ActivityLog`.

### 6.3 Cloud Functions (`functions/src/`)
- Update all `gqlRead` / `gqlWrite` queries and mutations in `functions/src/{organizations,members,superadmin,data,secrets}.ts`, `functions/src/lib/{auth,activity}.ts`, and `functions/src/workers/meeting_processor.ts` to match the redesigned schema (and remove references to dropped tables/columns).

### 6.4 Web UI (`admin_web/src/features/`) & Flutter App (`flutter_app/lib/`)
- Audit and fix any web UI or Flutter models/screens that assume stale fields:
  - Update `admin_web` and `flutter_app` invitation handling for UUID invitation IDs (instead of deterministic string IDs).
  - Remove dead `aiBaseUrl` / `aiSpeechModel` references from `admin_web` (`lib/ai/types.ts`, `lib/ai/settings.ts`, `server/ai/mask.ts`) and `flutter_app` (`ai_settings_cubit.dart` dead setters if unused).
  - Verify project `assignedTeam` mapping (now sourced strictly from `ProjectMember` with live `user { uid name email roleTag }`), meeting detail/studio views (transcripts map + latest analysis hydrated from `MeetingTranscript` & `AiAnalysis`), plan detail views (source meetings & analyses hydrated from join tables), and organization member counts work cleanly on both web and Flutter.
  - Ensure `admin_web` and `flutter_app` unit/widget tests and typechecks pass.

---

## 7. What's Left to the Builder

- Exact GraphQL query/mutation naming conventions inside each service file.
- Choice of how `memberCount` is hydrated (Data Connect `_count` aggregate vs `.length` of `organizationMembers_on_organization { userUid }` when already selected).
- Exact order of destructive migration statements when applying `firebase dataconnect:sql:migrate` against the dev Cloud SQL database.
- Updating `docs/api/openapi-v1.yaml` to reflect any cleaned-up response fields.
