# Next.js Unified `/api/v1` Architecture & Security Hardening Design

**Date:** 2026-12-09  
**Branch:** `dev`  
**Status:** Approved for Implementation Planning

---

## 1. Purpose & Goals

Unify all backend business rules, tenant/role authorization, AI provider integration, and media access behind a single **Next.js App Router (TypeScript)** web + versioned REST API (`/api/v1`) backed by **Firebase SQL Connect (Cloud SQL PostgreSQL)**, **Firebase Auth**, **Google Cloud Storage**, and **Cloud Functions v2 background workers**.

Core goals:
1. Close immediate cross-tenant security gaps in `dataconnect/connector/*.gql`, `storage.rules`, `secrets.ts`, and `ai_proxy.ts`.
2. Eliminate duplicate authorization and business logic across React components, Flutter repositories, and standalone Cloud Functions callables.
3. Convert `admin_web/` in-place from Vite + React Router to Next.js App Router, reusing existing Tailwind styling, brand tokens, and UI components, targeting **Firebase App Hosting** (`us-central1`).
4. Move Flutter (`flutter_app/`) from direct Data Connect / direct AI provider calls onto `/api/v1` after the REST API contract stabilizes.

No production records live in Cloud Firestore; SQL Connect is the canonical source of truth.

---

## 2. System Architecture

```
Next.js Web UI (App Router)                Flutter App (iOS / Android)
  ├─ Server Components ──► Domain Services   └─ Typed HTTP Client (Bearer ID Token)
  └─ Interactive Client ──► /api/v1/* ◄────────────────────────────────────────────┘
                              │
                 ┌────────────┴────────────┐
                 ▼                         ▼
        HTTP Middleware            Shared Domain Service Layer (`admin_web/src/server/`)
    - Auth (Session Cookie / Bearer)  - auth, RBAC & permission resolution
    - Origin/CSRF guard (cookies)     - organizations, members, roles, invites
    - Zod validation & error map      - leads, lead notes, projects, activity
    - Rate limits & request ID        - meetings, signed URLs, AI settings/calls
                                      - superadmin metrics & paginated directories
                                           │
                      ┌────────────────────┼────────────────────┐
                      ▼                    ▼                    ▼
          Data Connect Admin SDK     GCS Signed URLs      Cloud Functions v2 Worker
         (Firebase SQL Connect /      (audio/* <= 100MB)   (idempotent meeting
               PostgreSQL)                                  transcription & AI job)
```

### Key Architectural Invariants
- **No direct client Data Connect mutations/queries once converged:** User-facing operations execute through `/api/v1/*` (or Next.js Server Components calling shared services). During Phase 1 before Flutter finishes cutting over, existing client GQL operations receive strict `@check` tenant guards; in Phase 7/8, raw client GQL operations are set to `@auth(level: NO_ACCESS)`.
- **No plaintext BYOK keys on clients:** Browser JavaScript and mobile clients send keys to `/api/v1/ai/settings`, and only ever receive masked previews (`abcd••••wxyz`) and configuration metadata. Decryption happens strictly inside server runtime / background workers.
- **No direct Firestore dependency:** `storage.rules` drops all `firestore.get(...)` calls; `firestore.rules` denies all client reads/writes; unused `functions/src/triggers.ts` is removed after verifying parity in service audit logs.

---

## 3. Data Model & SQL Connect Hardening (`dataconnect/`)

Keep PostgreSQL via Firebase SQL Connect as the sole database.

### 3.1 Phase 1 Security Checks on Legacy Client Operations
Before cutting Flutter over to `/api/v1`, add Firebase Data Connect authorization directives to existing operations in `dataconnect/connector/queries.gql` and `mutations.gql`:
- Require active membership lookup (`OrganizationMember` where `organizationId == $organizationId` and `userUid == auth.uid` and `status == "active"`) via `@check` on tenant-scoped queries (`ListLeads`, `ListOrgMembers`, `ListOrgInvitations`, `ListOrgProjects`, `ListOrgMeetings`, `ListActivityLogs`) and record lookups (`GetLead`, `GetProject`, `GetMeeting`, `ListLeadNotes`, `ListLeadProjects`, `ListProjectAnalyses`).
- Lock down admin-only queries/mutations cleanly with `@auth(level: NO_ACCESS)`.

### 3.2 Relational Schema Additions (`dataconnect/schema/schema.gql`)
Retain JSON columns only for document-shaped payloads (`tagsJson`, `transcriptJson`, `transcriptsJson`, `analysisJson`). Add relational/operational tables so permissions, project teams, and async jobs can be queried cleanly without full-table scans:
- `OrganizationRolePermission @table(key: ["organization", "role", "permission"])`: normalized organization overrides per role + permission key.
- `OrganizationMemberPermission @table(key: ["organization", "user", "permission"])`: resolved/cached effective member permissions indexed for fast RBAC checks.
- `ProjectMember @table(key: ["project", "user"])`: relational project assignment mapping (organization + project + user + roleTag).
- `MeetingProcessingJob @table(key: "id")`: idempotent async processing job tracker (`meetingId`, `organizationId`, `idempotencyKey`, `status` [`queued` | `processing` | `completed` | `failed`], `attempts`, `errorMessage`, `startedAt`, `completedAt`, `createdBy`).
- Cursor pagination & aggregate count queries in `dataconnect/connector/queries.gql` (using SQL Connect `_count` / aggregated fields + `limit` + cursor/offset parameters) so `superadminOverview` does not load full tables into memory.

---

## 4. Security Architecture

### 4.1 Authentication (`admin_web/src/server/auth/`)
Unified `AuthContext`:
- `uid: string`, `email: string`, `name: string`, `superadmin: boolean`, `authSource: 'session_cookie' | 'bearer_token'`.
- **Web Session Cookie:**
  - `POST /api/v1/auth/session`: validates Firebase ID token (`verifyIdToken(idToken, true)`), creates Firebase session cookie (`expiresIn: 5 days`), sets `__session` (`HttpOnly`, `Secure` in non-local HTTPS, `SameSite=Lax`, `Path=/`).
  - `DELETE /api/v1/auth/session`: clears cookie and revokes refresh tokens when requested.
  - CSRF defense on cookie-authenticated `POST`/`PATCH`/`PUT`/`DELETE` requests: strict `Origin`/`Referer` check against allowed app origins.
- **Flutter Bearer Auth:**
  - `Authorization: Bearer <idToken>` verified via `verifyIdToken(token, checkRevoked)`.
- **App Check (Phase 7):** Optional-to-required `X-Firebase-AppCheck` header verification via `admin.appCheck().verifyToken(...)`.

### 4.2 Tenant Authorization & RBAC (`admin_web/src/server/authorization/`)
Every route & Server Component enforces explicit server-side checks:
- `requireAuth(req)` → returns `AuthContext` or throws `401 UNAUTHENTICATED`.
- `requireSuperadmin(ctx)` → verifies `ctx.superadmin === true` AND active `PlatformAdmin` record in SQL Connect (or throws `403 FORBIDDEN`).
- `requireOrgPermission(ctx, orgId, permission)` → loads active `OrganizationMember` + resolved effective permissions from SQL Connect (`Organization` role overrides + `OrganizationMember`), returning `403 FORBIDDEN` if inactive or missing permission.
- Record-level routes (`/api/v1/leads/:leadId` or `/api/v1/organizations/:orgId/...`) always assert tenant ownership (`record.organizationId === orgId`) before returning or modifying data.

### 4.3 Encrypted BYOK Secret Vault & SSRF Protection
- **Encryption:** AES-256-GCM + `scryptSync("${masterKey}:${uid}", random16ByteSalt, 32)` + AAD `${uid}` + `keyVersion` in `UserSecretKey` (migrating `ENCRYPTION_MASTER_KEY` cleanly to Cloud Secret Manager via Firebase App Hosting `apphosting.yaml` / Cloud Functions secrets).
- **Masked API responses only:** `GET /api/v1/ai/settings` returns active provider, models, baseUrl, and `{ provider: { configured: boolean, masked: string, keyVersion: number, updatedAt: string } }`. No plaintext key is ever serialized to HTTP responses.
- **Hardened AI Client (`src/server/ai/`):**
  - Supports `gemini`, `openai`, `anthropic`, `groq`, `grok`, `custom`.
  - For `custom` base URLs: parse URL, allow only `https:` (or `http://localhost`/`127.0.0.1` strictly in local dev), resolve DNS (`dns/promises.lookup(host, { all: true })`), reject any resolved IPv4/IPv6 address in loopback, RFC1918 private, CGNAT (`100.64.0.0/10`), link-local (`169.254.0.0/16`, `fe80::/10`), ULA (`fc00::/7`), multicast, or unspecified ranges; use `redirect: 'error'`, request timeouts (30s–180s), max response size limits, and per-user/org rate quotas.

### 4.4 GCS Signed URLs (`src/server/storage/`)
- Audio path convention: `organizations/${orgId}/meetings/${meetingId}/${sanitizedFileName}`.
- `POST /api/v1/organizations/:orgId/meetings/:meetingId/recording/upload-url`: verifies `meetings.record` + MIME allowlist (`audio/*`, `video/mp4`, `video/webm`) + max bytes (`100 * 1024 * 1024`) + meeting ownership/tenant; returns a 10-minute GCS v4 signed `PUT` URL constrained to exact `contentType`.
- `POST /api/v1/organizations/:orgId/meetings/:meetingId/recording/confirm`: verifies uploaded object metadata exists in GCS and size <= 100 MB, then updates SQL Connect `Meeting` row.
- `GET /api/v1/organizations/:orgId/meetings/:meetingId/recording/download-url`: verifies `meetings.view`, `recordings.download`, or author (`meeting.createdBy === ctx.uid`) and returns a 15-minute GCS v4 signed `GET` URL.

---

## 5. REST API Contract (`/api/v1`) & OpenAPI

Standard JSON envelope:
- Success: `{ ok: true, data: T, meta?: { nextCursor?: string | null, total?: number, requestId: string } }`
- Error: `{ ok: false, error: { code: string, message: string, details?: unknown }, meta: { requestId: string } }`

Versioned endpoints defined in `docs/api/openapi-v1.yaml` and implemented in `admin_web/src/app/api/v1/`:
- **Auth & Me:** `POST/DELETE /auth/session`, `GET /me`, `PATCH /me/preferences`
- **Organizations & Invitations:** `GET/POST /organizations`, `GET/PATCH /organizations/:orgId`, `POST /organizations/:orgId/invitations`, `DELETE /organizations/:orgId/invitations/:invitationId`, `POST /invitations/:invitationId/accept`, `POST /invitations/:invitationId/decline`
- **Members & Roles:** `GET /organizations/:orgId/members`, `PATCH /organizations/:orgId/members/:uid`, `DELETE /organizations/:orgId/members/:uid`, `PATCH /organizations/:orgId/roles/:role`
- **Leads & Notes:** `GET/POST /organizations/:orgId/leads`, `GET/PATCH/DELETE /organizations/:orgId/leads/:leadId`, `GET/POST /organizations/:orgId/leads/:leadId/notes`, `DELETE /organizations/:orgId/leads/:leadId/notes/:noteId`
- **Projects & AI Analyses:** `GET/POST /organizations/:orgId/projects`, `GET/PATCH/DELETE /organizations/:orgId/projects/:projectId`, `POST /organizations/:orgId/projects/:projectId/overview`
- **Meetings, Recordings & Async Jobs:** `GET/POST /organizations/:orgId/meetings`, `GET/PATCH/DELETE /organizations/:orgId/meetings/:meetingId`, `POST .../recording/upload-url`, `POST .../recording/confirm`, `GET .../recording/download-url`, `POST .../process`, `GET .../jobs/:jobId`
- **Activity:** `GET /organizations/:orgId/activity`
- **AI BYOK & Execution:** `GET/PATCH /ai/settings`, `PUT/DELETE /ai/keys/:provider`, `POST /ai/models`, `POST /ai/analyze`
- **Superadmin:** `GET /superadmin/overview`, `GET/POST /superadmin/organizations`, `PATCH /superadmin/organizations/:orgId`, `GET /superadmin/users`, `PATCH /superadmin/users/:uid`, `GET /superadmin/meetings`

---

## 6. Async Meeting AI Worker (`functions/`)

- Next.js `POST .../meetings/:meetingId/process` checks permissions + decrypted BYOK key availability + `audioStoragePath`, upserts an idempotent `MeetingProcessingJob` keyed on `(meetingId, idempotencyKey)`, and dispatches execution to a **Cloud Functions v2 worker** (`processMeetingJob` in `functions/src/workers/meeting_processor.ts`, backed by Cloud Tasks queue / authenticated internal worker endpoint with OIDC verification).
- Worker downloads/reads audio from GCS, runs server-side transcription & analysis using the encrypted BYOK key from `UserSecretKey`, persists `transcriptJson`, `analysisJson`, `summary`, `status`, and `AiAnalysis` + `ActivityLog` back to SQL Connect, and marks `MeetingProcessingJob` completed/failed with retry support.

---

## 7. Next.js Migration & Deployment (`admin_web/`)

- Upgrade `admin_web/` in-place from Vite + `react-router-dom` to **Next.js App Router (TypeScript)** (`next` version verified compatible with Firebase App Hosting Node 20/22 LTS runtime).
- Preserve CSS tokens (`#FBFAFD`, `#0E0A18`, `#6A2DE0`, `#BD2DA6`, `#FF3855`, `#D5A852`), Resiliencesoft logos, dark/light SSR theme cookie/profile sync, and UI primitives (`components/ui/*`).
- Route structure under `admin_web/src/app/`:
  - `(auth)/login/page.tsx`
  - `(workspace)/layout.tsx`, `page.tsx`, `leads/page.tsx`, `projects/page.tsx`, `meetings/page.tsx`, `team/page.tsx`, `roles/page.tsx`, `settings/page.tsx`, `ai-settings/page.tsx`, `activity/page.tsx`
  - `(superadmin)/superadmin/layout.tsx`, `page.tsx`, `organizations/page.tsx`, `users/page.tsx`, `recordings/page.tsx`
  - `api/v1/**`
- Configure `apphosting.yaml` for Firebase App Hosting in `us-central1` and update `firebase.json` accordingly.

---

## 8. Flutter REST Migration (`flutter_app/`)

- Add `ApiClient` (`lib/core/network/api_client.dart`) injecting `Authorization: Bearer <Firebase ID Token>`, parsing the standard `/api/v1` envelope, surfacing structured errors, and handling token refresh on `401`.
- Replace repository implementations (`auth`, `organizations`, `team`, `leads`, `projects`, `meetings`, `ai_analysis`, `activity`, `dashboard`) to call `/api/v1/*` and upload recordings via signed PUT URLs rather than calling Data Connect SDK or external LLM APIs directly from the device.
- Retain existing Cubit/BLoC state classes, Material 3 UI screens, waveform recorder, and local temp audio cache before upload.

---

## 9. Verification Strategy

1. **Cross-tenant & RBAC integration tests** (SQL Connect + `/api/v1`): verify Org A cannot read/write Org B leads, notes, projects, meetings, members, or signed URLs; verify non-superadmins receive `403` on `/api/v1/superadmin/*`.
2. **Security unit tests:** AES-256-GCM encryption/keyVersion + AAD checks; SSRF DNS/IPv4/IPv6/redirect blocking tests; masked-only `/api/v1/ai/settings` contract assertions; CSRF `Origin` checks for session cookies.
3. **API & Worker tests:** Zod schema validation, cursor pagination, idempotent `MeetingProcessingJob` replay checks.
4. **Frontend & Mobile checks:** `npm run lint && npm run typecheck && npm run build` for `admin_web`, `npm test` for `functions`, and `flutter analyze && flutter test` for `flutter_app`.
