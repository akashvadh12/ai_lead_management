# Next.js Unified `/api/v1` & Security Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden Firebase SQL Connect, Storage, and BYOK secret handling; convert `admin_web/` in-place into a Next.js App Router full-stack app exposing `/api/v1/*` backed by a framework-agnostic TypeScript service layer; add an idempotent Cloud Functions v2 async meeting AI worker; and migrate `flutter_app/` cleanly onto `/api/v1/*`.

**Architecture:** Next.js App Router (`admin_web/src/app/`) acts as both the Admin/Superadmin web UI and the versioned `/api/v1/*` backend for web and mobile. Route Handlers stay thin (auth + CSRF + Zod + HTTP envelope) and delegate to shared domain services (`admin_web/src/server/services/*`) calling Firebase Data Connect Admin SDK (`firebase-admin/data-connect`) and GCS signed URLs, while long-running meeting transcription/analysis runs asynchronously in Cloud Functions v2 (`functions/src/workers/`).

**Tech Stack:** Next.js `^15.5.0` (App Router, TypeScript, React 19), Tailwind CSS v4, Zod `^3.24.0`, `firebase-admin ^13.4.0` / `^14.5.1`, `@google-cloud/storage`, Firebase SQL Connect (Cloud SQL PostgreSQL), Cloud Functions v2, Flutter + Dio/HTTP + BLoC/Cubit.

## Global Constraints

- **Canonical DB:** Firebase SQL Connect (`dataconnect/` PostgreSQL) is the sole source of truth; no production data lives in Firestore.
- **No Plaintext Keys on Clients:** Decrypted BYOK API keys never serialize into browser JS, React Server Component props, or Flutter HTTP responses; only masked strings (`abcd••••wxyz`) and configuration metadata are returned.
- **Zero Business Logic Duplication:** Authorization, validation, limits, and audit logging execute exclusively in `admin_web/src/server/` (shared by Server Components & `/api/v1/*`) and `functions/src/workers/`.
- **App Hosting Compatibility:** Target Next.js `^15.5.0` on Node.js `22+` in `us-central1` via `apphosting.yaml`, reading secrets from Secret Manager (`ENCRYPTION_MASTER_KEY`, never `NEXT_PUBLIC_*`).
- **TDD & Verification:** Every security and service module is verified via Node/Vitest/Flutter unit & integration tests before moving to the next phase.

---

## File Map Overview

- `dataconnect/schema/schema.gql` — Add relational RBAC, project assignment, and `MeetingProcessingJob` tables.
- `dataconnect/connector/queries.gql`, `dataconnect/connector/mutations.gql` — Add `@check`/`@redact`/`@transaction` tenant checks for Phase 1 transition, plus `@auth(level: NO_ACCESS)` Admin queries/mutations for counts, pagination, and async jobs.
- `storage.rules`, `firestore.rules`, `functions/src/triggers.ts` — Remove Firestore dependency from Storage rules; lock down Firestore rules; delete unused Firestore triggers.
- `functions/src/lib/ssrf.ts`, `functions/src/ai_proxy.ts`, `functions/src/secrets.ts`, `functions/src/workers/meeting_processor.ts` — Hardened DNS+IPv4/IPv6+redirect SSRF guard, masked-only secret responses, and idempotent Cloud Functions v2 audio AI worker.
- `admin_web/package.json`, `admin_web/next.config.ts`, `admin_web/tsconfig.json`, `apphosting.yaml`, `firebase.json` — Next.js App Router + Firebase App Hosting config.
- `admin_web/src/server/{auth,authorization,dataconnect,storage,ai,services}/*` — Unified server backend (auth cookies + bearer tokens, RBAC, Data Connect Admin DAL, signed URLs, SSRF-hardened BYOK AI client, domain services).
- `admin_web/src/app/api/v1/**/route.ts`, `docs/api/openapi-v1.yaml` — Versioned REST contract & route handlers.
- `admin_web/src/app/{(auth),(workspace),(superadmin)}/**` — Migrated Next.js App Router pages reusing existing UI primitives and branding.
- `flutter_app/lib/core/network/api_client.dart`, `flutter_app/lib/features/*/data/*_repository.dart` — Typed Flutter REST client and migrated repositories.

---

## Phase 1: Backend & SQL Connect Security Foundation

### Task 1.1: Harden SQL Connect Operations & Extend Schema (`dataconnect/`)

**Files:**
- Modify: `dataconnect/schema/schema.gql`
- Modify: `dataconnect/connector/queries.gql`
- Modify: `dataconnect/connector/mutations.gql`

**Interfaces:**
- Produces relational tables `OrganizationRolePermission`, `OrganizationMemberPermission`, `ProjectMember`, `MeetingProcessingJob` and Data Connect operations including `@redact` + `@check` tenant guards on all `USER` operations plus `NO_ACCESS` admin operations for counts, paginated listings, and job tracking.

- [ ] **Step 1: Add relational RBAC, `ProjectMember`, and `MeetingProcessingJob` tables to `dataconnect/schema/schema.gql`**

Append to `dataconnect/schema/schema.gql`:

```graphql
type OrganizationRolePermission @table(key: ["organization", "role", "permission"]) {
  organization: Organization!
  role: String!
  permission: String!
  allowed: Boolean! @default(value: true)
  updatedBy: String!
  updatedAt: Timestamp! @default(expr: "request.time")
}

type OrganizationMemberPermission @table(key: ["organization", "user", "permission"]) {
  organization: Organization!
  user: UserProfile!
  permission: String!
  allowed: Boolean! @default(value: true)
  updatedAt: Timestamp! @default(expr: "request.time")
}

type ProjectMember @table(key: ["project", "user"]) {
  project: Project!
  organization: Organization!
  user: UserProfile!
  roleTag: String! @default(value: "member")
  assignedAt: Timestamp! @default(expr: "request.time")
}

type MeetingProcessingJob @table(key: "id") {
  id: UUID! @default(expr: "uuidV4()")
  organization: Organization!
  meeting: Meeting!
  idempotencyKey: String!
  status: String! @default(value: "queued")
  attempts: Int! @default(value: 0)
  errorMessage: String! @default(value: "")
  triggeredBy: String!
  startedAt: Timestamp
  completedAt: Timestamp
  createdAt: Timestamp! @default(expr: "request.time")
  updatedAt: Timestamp! @default(expr: "request.time")
}
```

- [ ] **Step 2: Add tenant `@redact` + `@check` authorization guards to all user-scoped queries & mutations**

Pattern for organization-scoped queries in `dataconnect/connector/queries.gql`:

```graphql
query ListLeads($organizationId: UUID!, $archived: Boolean!) @auth(level: USER) {
  _authMember: organizationMember(
    key: { organizationId: $organizationId, userUid_expr: "auth.uid" }
  ) @redact @check(expr: "this != null && this.status == 'active'", message: "Active organization membership required") {
    status
  }
  leads(
    where: { organizationId: { eq: $organizationId }, archived: { eq: $archived } }
    orderBy: [{ updatedAt: DESC }]
    limit: 100
  ) {
    id
    organizationId
    name
    companyName
    contactPerson
    email
    phone
    whatsapp
    source
    status
    priority
    assignedToUid
    assignedToName
    description
    tagsJson
    archived
    lastContactedAt
    createdBy
    createdAt
    updatedBy
    updatedAt
  }
}
```

Apply the same `_authMember` `@redact @check` guard to `GetOrganization`, `ListOrgMembers`, `ListOrgInvitations`, `ListOrgProjects`, `ListOrgMeetings`, `ListLeadNotes`, `ListLeadProjects`, `ListProjectAnalyses`, `ListActivityLogs`, `GetLead`, `GetProject`, `GetMeeting` (for single-record `Get*`/`Update*` without `$organizationId`, look up the record's `organizationId` and enforce `organizationMember` via nested selection or add `$organizationId: UUID!` + check record `organizationId == $organizationId`), and add `@transaction` + `_authMember` check to `UpdateOrganizationProfile`, `CreateLead`, `UpdateLead`, `AddLeadNote`, `DeleteLeadNote`, `CreateProject`, `UpdateProject`, `CreateAiAnalysis`, `DeleteAiAnalysis`, `CreateMeeting`, `UpdateMeeting`, `DeleteMeeting`.

Add admin-only (`@auth(level: NO_ACCESS)`) operations in `queries.gql` and `mutations.gql` for:
- `AdminListOrganizationsPage($limit: Int!, $offset: Int!)`
- `AdminListMeetingsPage($organizationId: UUID, $limit: Int!, $offset: Int!)`
- `AdminUpsertMeetingJob(...)`, `AdminUpdateMeetingJob(...)`, `AdminGetMeetingJobByKey(...)`

- [ ] **Step 3: Compile & regenerate SQL Connect SDKs**

Run:
```bash
firebase dataconnect:sdk:generate --project demo-lead-intel
```
Expected: `✔ dataconnect: Successfully Generated SDKs for services: ai-lead-management-fdc` with zero GraphQL schema/directive errors.

- [ ] **Step 4: Commit**

```bash
git add dataconnect/ admin_web/src/dataconnect-generated/ flutter_app/lib/generated/
git commit -m "feat(security): add relational SQL tables and Data Connect tenant @check guards"
```

---

### Task 1.2: Remove Legacy Firestore Rules Dependency & Delete Unused Triggers

**Files:**
- Modify: `storage.rules`
- Modify: `firestore.rules`
- Delete: `functions/src/triggers.ts`
- Modify: `functions/src/test/utils.test.ts` (verify `describeLeadChange` moved to `functions/src/lib/activity.ts` if tested)

- [ ] **Step 1: Verify `describeLeadChange` export location before deleting `triggers.ts`**

Move pure helper `describeLeadChange` (or keep it in `functions/src/lib/lead_diff.ts`) if `functions/src/test/` imports it; delete `functions/src/triggers.ts`.

- [ ] **Step 2: Lock down `firestore.rules` and clean `storage.rules`**

In `firestore.rules`:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

In `storage.rules` (until client uploads switch 100% to GCS signed URLs in Phase 4, remove `firestore.get` calls and permit only validated authenticated temp uploads or signed-URL access; set final locked state when signed URLs ship):
```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```
*(Note: Keep `allow create` gated behind signed PUT URLs issued by `/api/v1` in Phase 4; until Phase 6 completes Flutter cutover, keep existing authenticated audio size/MIME check gated behind `request.auth != null` OR cut storage rules strictly to signed URLs right after Flutter upload switches in Phase 6.)*

- [ ] **Step 3: Run Cloud Functions tests**

Run:
```bash
npm --prefix functions test
```
Expected: `14/14` passing.

- [ ] **Step 4: Commit**

```bash
git add firestore.rules storage.rules functions/src/
git commit -m "chore(security): retire legacy Firestore triggers and Firestore lookups in Storage rules"
```

---

### Task 1.3: Harden Secret Handling (`secrets.ts`) & SSRF Guard (`ssrf.ts` / `ai_proxy.ts`)

**Files:**
- Create: `functions/src/lib/ssrf.ts`
- Create: `functions/src/test/ssrf.test.ts`
- Modify: `functions/src/ai_proxy.ts`
- Modify: `functions/src/secrets.ts` (add `listMaskedUserApiKeys` and remove plaintext exposure helper once web switches to `/api/v1`)

**Interfaces:**
- Produces `assertSafeExternalUrl(rawUrl: string, opts?: { allowLocalhost?: boolean }): Promise<URL>` throwing an explicit `Error` on non-HTTPS schemes, credentials in URL, private/loopback/link-local/ULA/reserved DNS IPv4/IPv6 targets.

- [ ] **Step 1: Write failing SSRF unit tests (`functions/src/test/ssrf.test.ts`)**

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { isPrivateOrReservedIp, assertSafeExternalUrl } from "../lib/ssrf";

test("isPrivateOrReservedIp detects IPv4 and IPv6 internal ranges", () => {
  assert.equal(isPrivateOrReservedIp("127.0.0.1"), true);
  assert.equal(isPrivateOrReservedIp("10.0.0.5"), true);
  assert.equal(isPrivateOrReservedIp("172.16.10.2"), true);
  assert.equal(isPrivateOrReservedIp("192.168.1.1"), true);
  assert.equal(isPrivateOrReservedIp("169.254.169.254"), true);
  assert.equal(isPrivateOrReservedIp("100.64.0.1"), true);
  assert.equal(isPrivateOrReservedIp("::1"), true);
  assert.equal(isPrivateOrReservedIp("fe80::1"), true);
  assert.equal(isPrivateOrReservedIp("fc00::1"), true);
  assert.equal(isPrivateOrReservedIp("::ffff:169.254.169.254"), true);
  assert.equal(isPrivateOrReservedIp("8.8.8.8"), false);
});

test("assertSafeExternalUrl rejects disallowed schemes, creds, and private IPs", async () => {
  await assert.rejects(() => assertSafeExternalUrl("http://api.openai.com/v1"), /HTTPS/);
  await assert.rejects(() => assertSafeExternalUrl("https://user:pass@api.openai.com/v1"), /credentials/);
  await assert.rejects(() => assertSafeExternalUrl("https://169.254.169.254/latest"), /disallowed/i);
  await assert.rejects(() => assertSafeExternalUrl("https://[::1]/v1"), /disallowed/i);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm --prefix functions test`
Expected: FAIL (`Cannot find module '../lib/ssrf'`).

- [ ] **Step 3: Implement `functions/src/lib/ssrf.ts` and update `functions/src/ai_proxy.ts`**

```ts
import { lookup } from "node:dns/promises";
import net from "node:net";

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase().trim();
  if (normalized.startsWith("::ffff:")) {
    return isPrivateOrReservedIp(normalized.slice(7));
  }
  const kind = net.isIP(normalized);
  if (kind === 4) {
    const n = ipv4ToInt(normalized);
    const inCidr = (base: string, maskBits: number) => {
      const b = ipv4ToInt(base);
      const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
      return (n & mask) === (b & mask);
    };
    return (
      inCidr("0.0.0.0", 8) ||
      inCidr("10.0.0.0", 8) ||
      inCidr("100.64.0.0", 10) ||
      inCidr("127.0.0.0", 8) ||
      inCidr("169.254.0.0", 16) ||
      inCidr("172.16.0.0", 12) ||
      inCidr("192.0.0.0", 24) ||
      inCidr("192.168.0.0", 16) ||
      inCidr("224.0.0.0", 4) ||
      inCidr("240.0.0.0", 4)
    );
  }
  if (kind === 6) {
    if (normalized === "::" || normalized === "::1") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // fc00::/7
    if (/^fe[89ab]/.test(normalized)) return true; // fe80::/10
    if (normalized.startsWith("ff")) return true; // ff00::/8
    return false;
  }
  return true;
}

export async function assertSafeExternalUrl(
  rawUrl: string,
  opts: { allowLocalhost?: boolean } = {},
): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.username || parsed.password) {
    throw new Error("URLs with embedded credentials are not allowed.");
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const isLocalHost = host === "localhost" || host === "127.0.0.1" || host === "::1";
  const allowLocal = Boolean(opts.allowLocalhost && isLocalHost);

  if (parsed.protocol !== "https:" && !(allowLocal && parsed.protocol === "http:")) {
    throw new Error("Only HTTPS URLs are allowed.");
  }
  if (allowLocal) return parsed;
  if (host === "metadata.google.internal" || host.endsWith(".internal") || host.endsWith(".local")) {
    throw new Error("Disallowed target hostname.");
  }
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) throw new Error("Disallowed private/reserved IP address.");
    return parsed;
  }
  const records = await lookup(host, { all: true });
  if (!records.length) throw new Error("Unable to resolve provider host.");
  for (const r of records) {
    if (isPrivateOrReservedIp(r.address)) {
      throw new Error(`Resolved to disallowed IP address (${r.address}).`);
    }
  }
  return parsed;
}
```

Update `functions/src/ai_proxy.ts` to call `await assertSafeExternalUrl(urlStr, { allowLocalhost: process.env.FUNCTIONS_EMULATOR === "true" })` and `fetch(parsed.toString(), { method, headers, body, redirect: "error", signal: AbortSignal.timeout(120_000) })`, plus enforce max 8 MB response text truncation.

- [ ] **Step 4: Run tests**

Run: `npm --prefix functions test`
Expected: PASS (all existing + new SSRF tests).

- [ ] **Step 5: Commit**

```bash
git add functions/src/lib/ssrf.ts functions/src/test/ssrf.test.ts functions/src/ai_proxy.ts
git commit -m "feat(security): add DNS+IPv4/IPv6+redirect SSRF guard to AI proxy"
```

---

## Phase 2: Next.js Foundation & Unified `/api/v1` Backend Layer

### Task 2.1: Convert `admin_web/` Tooling to Next.js App Router + Firebase App Hosting

**Files:**
- Modify: `admin_web/package.json`
- Create: `admin_web/next.config.ts`
- Modify: `admin_web/tsconfig.json`
- Modify: `admin_web/postcss.config.mjs` (Tailwind v4 `@tailwindcss/postcss`)
- Create: `apphosting.yaml`
- Modify: `firebase.json` (retain `dataconnect`, `functions`, `storage`, `emulators`; configure App Hosting notes)

- [ ] **Step 1: Install Next.js + server dependencies in `admin_web/`**

Run:
```bash
npm --prefix admin_web install next@^15.5.0 firebase-admin@^13.4.0 zod@^3.24.0 @google-cloud/storage@^7.16.0 @tailwindcss/postcss@^4.1.0 server-only
npm --prefix admin_web uninstall react-router-dom @tailwindcss/vite @vitejs/plugin-react vite
```
Configure `admin_web/package.json` scripts:
```json
{
  "scripts": {
    "dev": "next dev --turbopack",
    "build": "next build",
    "start": "next start",
    "typecheck": "tsc --noEmit",
    "lint": "oxlint",
    "test": "node --experimental-strip-types --test \"src/**/*.test.ts\""
  }
}
```

- [ ] **Step 2: Configure `admin_web/next.config.ts`, `postcss.config.mjs`, and `apphosting.yaml`**

`admin_web/next.config.ts`:
```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: { unoptimized: true },
};

export default nextConfig;
```

`apphosting.yaml`:
```yaml
runConfig:
  cpu: 1
  memoryMiB: 512
  minInstances: 0
  maxInstances: 10
  concurrency: 80
env:
  - variable: NEXT_PUBLIC_FIREBASE_PROJECT_ID
    value: ai-lead-management-14396
    availability:
      - BUILD
      - RUNTIME
  - variable: ENCRYPTION_MASTER_KEY
    secret: ENCRYPTION_MASTER_KEY
    availability:
      - RUNTIME
```

- [ ] **Step 3: Verify `next build` & `tsc --noEmit` baseline**

Run: `npm --prefix admin_web run typecheck`
Expected: Succeeds or surfaces only Vite entry remnants (`index.html`/`main.tsx`) ready for App Router pages in Task 2.3/5.1.

- [ ] **Step 4: Commit**

```bash
git add admin_web/package.json admin_web/package-lock.json admin_web/next.config.ts admin_web/postcss.config.mjs admin_web/tsconfig.json apphosting.yaml
git commit -m "chore(web): scaffold Next.js 15 App Router and Firebase App Hosting config"
```

---

### Task 2.2: Server Auth, RBAC, Validation, Envelope & SSRF-Safe Server AI Utilities

**Files:**
- Create: `admin_web/src/server/firebase/admin.ts` (`adminAuth`, `adminStorage`, `adminDataConnect`, `gqlRead`, `gqlWrite`)
- Create: `admin_web/src/server/http/response.ts` (`ok`, `fail`, `ApiError`, `withApiRoute`, request ID + error map)
- Create: `admin_web/src/server/auth/context.ts` (`getAuthContext`, `requireAuth`, `requireSuperadmin`, `assertCsrfOrigin`)
- Create: `admin_web/src/server/authorization/rbac.ts` (`requireOrgPermission`, `canManageRole`, `resolveMemberPermissions`)
- Create: `admin_web/src/server/crypto/secrets.ts` (AES-256-GCM + `keyVersion` + per-record salt + `uid` AAD + mask formatter)
- Create: `admin_web/src/server/ai/ssrf.ts` & `admin_web/src/server/ai/provider.ts`
- Test: `admin_web/src/server/auth/context.test.ts` & `admin_web/src/server/authorization/rbac.test.ts`

**Interfaces:**
- Produces `AuthContext`, `ApiError`, `withApiRoute(handler)`, `requireOrgPermission(ctx, orgId, permission)`, `requireSuperadmin(ctx)`.

- [ ] **Step 1: Write failing unit tests for CSRF Origin check, API error mapping, and RBAC permission resolution**

```ts
// admin_web/src/server/authorization/rbac.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveEffectivePermissions, assertHasPermission } from './rbac.ts';

test('inactive member is always denied even if cached role is admin', () => {
  const perms = resolveEffectivePermissions({
    role: 'admin',
    status: 'inactive',
    orgRoleOverrides: {},
  });
  assert.deepEqual(perms, []);
  assert.throws(() => assertHasPermission(perms, 'leads.view'), /FORBIDDEN|Permission/);
});

test('custom org role overrides constrain developer permissions cleanly', () => {
  const perms = resolveEffectivePermissions({
    role: 'developer',
    status: 'active',
    orgRoleOverrides: { developer: ['leads.view', 'projects.view'] },
  });
  assert.deepEqual(perms, ['leads.view', 'projects.view']);
});
```

- [ ] **Step 2: Implement `admin_web/src/server/http/response.ts`, `auth/context.ts`, `authorization/rbac.ts`, `firebase/admin.ts`**

`withApiRoute` assigns `requestId = crypto.randomUUID()`, enforces `assertCsrfOrigin(req)` whenever `authSource === 'session_cookie'` and `req.method !== 'GET' && req.method !== 'HEAD'`, catches `ZodError` (`400 VALIDATION_ERROR`) and `ApiError` (`401`/`403`/`404`/`409`/`429`), and returns:
```json
{ "ok": true, "data": ..., "meta": { "requestId": "..." } }
```
or
```json
{ "ok": false, "error": { "code": "...", "message": "..." }, "meta": { "requestId": "..." } }
```

- [ ] **Step 3: Run unit tests**

Run: `npm --prefix admin_web test`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add admin_web/src/server/
git commit -m "feat(server): add unified Firebase auth context, RBAC guards, crypto vault, and API envelope"
```

---

### Task 2.3: OpenAPI 3.1 Spec & Auth / Me / Health Endpoints

**Files:**
- Create: `docs/api/openapi-v1.yaml`
- Create: `admin_web/src/app/api/v1/health/route.ts`
- Create: `admin_web/src/app/api/v1/auth/session/route.ts` (`POST`, `DELETE`)
- Create: `admin_web/src/app/api/v1/me/route.ts` (`GET`)
- Create: `admin_web/src/app/api/v1/me/preferences/route.ts` (`PATCH`)

- [ ] **Step 1: Author `docs/api/openapi-v1.yaml` defining schemas (`ApiSuccess`, `ApiError`, `UserProfile`, `Organization`, `Lead`, `Project`, `Meeting`, `AiSettingsMasked`, `MeetingJob`, `SuperadminOverview`) and all `/api/v1/*` paths**
- [ ] **Step 2: Implement `/api/v1/auth/session` (Firebase `createSessionCookie`, `__session` `HttpOnly`/`Secure`/`SameSite=Lax`), `/api/v1/me`, `/api/v1/me/preferences`, and `/api/v1/health`**
- [ ] **Step 3: Test session/CSRF/preferences route handlers via Node test runner**
- [ ] **Step 4: Commit**

```bash
git add docs/api/openapi-v1.yaml admin_web/src/app/api/v1/
git commit -m "feat(api): add OpenAPI v1 spec, session cookie auth, and /api/v1/me routes"
```

---

## Phase 3: Organization Workspace Services & Core APIs

### Task 3.1: `organization.service.ts`, `team.service.ts`, Invitations & Role Matrices

**Files:**
- Create: `admin_web/src/server/services/organization.service.ts`
- Create: `admin_web/src/server/services/team.service.ts`
- Create: `admin_web/src/app/api/v1/organizations/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/members/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/members/[uid]/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/invitations/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/invitations/[invitationId]/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/roles/[role]/route.ts`
- Create: `admin_web/src/app/api/v1/invitations/[invitationId]/accept/route.ts`
- Create: `admin_web/src/app/api/v1/invitations/[invitationId]/decline/route.ts`
- Test: `admin_web/src/server/services/team.service.test.ts`

- [ ] **Step 1: Write unit + cross-tenant tests verifying Org A cannot update Org B roles/members, owner protection (`nobody manages owner`), and authority hierarchy (`actorLevel > targetLevel`)**
- [ ] **Step 2: Implement `organization.service.ts`, `team.service.ts` (dual-writing normalized `OrganizationRolePermission` & `OrganizationMemberPermission` rows alongside existing fields cleanly), and route handlers with Zod schemas**
- [ ] **Step 3: Run tests & typecheck**

Run: `npm --prefix admin_web test && npm --prefix admin_web run typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add admin_web/src/server/services/ admin_web/src/app/api/v1/organizations/ admin_web/src/app/api/v1/invitations/
git commit -m "feat(api): add organization, member, invitation, and RBAC matrix APIs"
```

---

### Task 3.2: `lead.service.ts`, `project.service.ts`, `activity.service.ts` & Cursor Pagination

**Files:**
- Create: `admin_web/src/server/services/activity.service.ts`
- Create: `admin_web/src/server/services/lead.service.ts`
- Create: `admin_web/src/server/services/project.service.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/leads/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/leads/[leadId]/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/leads/[leadId]/notes/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/leads/[leadId]/notes/[noteId]/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/projects/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/projects/[projectId]/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/projects/[projectId]/overview/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/activity/route.ts`
- Test: `admin_web/src/server/services/lead.service.test.ts`

- [ ] **Step 1: Write cross-tenant isolation tests proving `getLead(ctx, orgA, leadFromOrgB)` throws `404`/`403` and enforces `leads.view` / `leads.create` / `leads.edit` / `leads.delete` / `projects.manage`**
- [ ] **Step 2: Implement `lead.service.ts` (including automatic `ActivityLog` writes previously in Firestore triggers), `project.service.ts` (including `ProjectMember` sync), cursor pagination (`limit`, `cursor`), and route handlers**
- [ ] **Step 3: Run tests**

Run: `npm --prefix admin_web test && npm --prefix admin_web run typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add admin_web/src/server/services/ admin_web/src/app/api/v1/organizations/
git commit -m "feat(api): add tenant-isolated leads, notes, projects, and activity endpoints"
```

---

## Phase 4: GCS Signed URLs, Server-Only BYOK AI & Async Meeting Worker

### Task 4.1: GCS V4 Signed Upload / Confirm / Download URLs & Meetings CRUD

**Files:**
- Create: `admin_web/src/server/storage/gcs.ts`
- Create: `admin_web/src/server/services/meeting.service.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/meetings/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/meetings/[meetingId]/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/meetings/[meetingId]/recording/upload-url/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/meetings/[meetingId]/recording/confirm/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/meetings/[meetingId]/recording/download-url/route.ts`
- Test: `admin_web/src/server/services/meeting.service.test.ts`

- [ ] **Step 1: Write unit tests checking MIME allowlist (`audio/*`, `video/mp4`, `video/webm`), 100 MB cap, sanitized storage path `organizations/{orgId}/meetings/{meetingId}/{fileName}`, and signed URL permission gates (`meetings.record`, `recordings.download`, author fallback)**
- [ ] **Step 2: Implement `gcs.ts` (`getSignedUrl({ action: 'write' | 'read', version: 'v4', ... })`), `meeting.service.ts`, and routes**
- [ ] **Step 3: Run tests & typecheck**

Run: `npm --prefix admin_web test && npm --prefix admin_web run typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add admin_web/src/server/storage/ admin_web/src/server/services/meeting.service.ts admin_web/src/app/api/v1/organizations/
git commit -m "feat(api): add meetings service and permission-checked GCS signed upload/download URLs"
```

---

### Task 4.2: Server-Only BYOK AI Service & Masked Settings APIs

**Files:**
- Create: `admin_web/src/server/services/ai.service.ts`
- Create: `admin_web/src/app/api/v1/ai/settings/route.ts` (`GET`, `PATCH`)
- Create: `admin_web/src/app/api/v1/ai/keys/[provider]/route.ts` (`PUT`, `DELETE`)
- Create: `admin_web/src/app/api/v1/ai/models/route.ts` (`POST`)
- Create: `admin_web/src/app/api/v1/ai/analyze/route.ts` (`POST`)
- Test: `admin_web/src/server/services/ai.service.test.ts`

- [ ] **Step 1: Write security unit tests verifying `getMaskedAiSettings` never leaks plaintext `apiKey` fields and `analyzeText` executes SSRF check + quota enforcement before decrypting `UserSecretKey` server-side**
- [ ] **Step 2: Implement `ai.service.ts` (server-side Gemini, OpenAI, Anthropic, Groq, Grok, custom provider adapters + masked-only settings serializer) and `/api/v1/ai/*` routes**
- [ ] **Step 3: Run tests**

Run: `npm --prefix admin_web test && npm --prefix admin_web run typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add admin_web/src/server/services/ai.service.ts admin_web/src/server/ai/ admin_web/src/app/api/v1/ai/
git commit -m "feat(ai): enforce server-only BYOK decryption and masked settings API"
```

---

### Task 4.3: Idempotent `MeetingProcessingJob` & Cloud Functions v2 Async Worker

**Files:**
- Create: `functions/src/workers/meeting_processor.ts`
- Modify: `functions/src/index.ts` (export `processMeetingJob`)
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/meetings/[meetingId]/process/route.ts`
- Create: `admin_web/src/app/api/v1/organizations/[orgId]/meetings/[meetingId]/jobs/[jobId]/route.ts`
- Test: `functions/src/test/meeting_processor.test.ts`

- [ ] **Step 1: Write idempotency unit tests checking duplicate `idempotencyKey` submissions return existing job ID without re-running audio transcription**
- [ ] **Step 2: Implement `processMeetingJob` (`onTaskDispatched` / authenticated OIDC task handler reading GCS audio + decrypting `UserSecretKey` server-side + persisting transcript/analysis/status + `ActivityLog`) and Next.js enqueue/status routes**
- [ ] **Step 3: Run Cloud Functions & Next.js tests**

Run: `npm --prefix functions test && npm --prefix admin_web test`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add functions/src/workers/ functions/src/index.ts admin_web/src/app/api/v1/organizations/
git commit -m "feat(worker): add idempotent async meeting transcription and AI analysis pipeline"
```

---

## Phase 5: Next.js UI & Paginated Superadmin Migration

### Task 5.1: Migrate Auth, Workspace Shell & Feature Pages to Next.js App Router

**Files:**
- Create: `admin_web/src/app/layout.tsx`, `admin_web/src/app/globals.css`
- Create: `admin_web/src/app/(auth)/login/page.tsx`
- Create: `admin_web/src/app/(workspace)/layout.tsx`, `page.tsx`, `leads/page.tsx`, `projects/page.tsx`, `meetings/page.tsx`, `team/page.tsx`, `roles/page.tsx`, `settings/page.tsx`, `ai-settings/page.tsx`, `activity/page.tsx`
- Create: `admin_web/src/lib/api/client.ts` (browser `fetch('/api/v1/...')` wrapper)
- Update existing feature UI modules to consume server initial props + `/api/v1/*` instead of direct Data Connect SDK calls or browser plaintext BYOK keys; remove obsolete Vite `src/main.tsx`, `src/App.tsx`, `src/app/router.tsx`, `index.html`.

- [ ] **Step 1: Migrate root layout, `ThemeProvider`, and `(auth)/login` session cookie flow**
- [ ] **Step 2: Migrate `(workspace)` layouts & pages (`AdminShell` using `next/link` + `usePathname`, plus Leads, Projects, Meetings/Studio, Team, Roles, Org Settings, AI Settings, Activity)**
- [ ] **Step 3: Verify `oxlint`, `tsc --noEmit`, and `next build`**

Run: `npm --prefix admin_web run lint && npm --prefix admin_web run typecheck && npm --prefix admin_web run build`
Expected: PASS cleanly with zero TypeScript or bundler errors.

- [ ] **Step 4: Commit**

```bash
git add admin_web/
git commit -m "feat(web): migrate workspace UI and AI settings onto Next.js App Router and /api/v1"
```

---

### Task 5.2: Paginated Superadmin Service, Endpoints & App Router Pages

**Files:**
- Create: `admin_web/src/server/services/superadmin.service.ts`
- Create: `admin_web/src/app/api/v1/superadmin/{overview,organizations,users,meetings}/route.ts` and dynamic `[id]` routes
- Create: `admin_web/src/app/(superadmin)/superadmin/{layout,page,organizations/page,users/page,recordings/page}.tsx`
- Test: `admin_web/src/server/services/superadmin.service.test.ts`

- [ ] **Step 1: Write tests for paginated Auth `listUsers(pageSize, pageToken)`, SQL Connect count queries + cursor pagination, and `403` enforcement when non-superadmin calls `superadmin.*`**
- [ ] **Step 2: Implement `superadmin.service.ts`, `/api/v1/superadmin/*` routes, and App Router pages**
- [ ] **Step 3: Run full `admin_web` checks**

Run: `npm --prefix admin_web test && npm --prefix admin_web run lint && npm --prefix admin_web run typecheck && npm --prefix admin_web run build`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add admin_web/src/server/services/superadmin.service.ts admin_web/src/app/api/v1/superadmin/ admin_web/src/app/\(superadmin\)/
git commit -m "feat(superadmin): migrate paginated superadmin APIs and App Router console"
```

---

## Phase 6: Flutter Typed REST Client Migration (`flutter_app/`)

### Task 6.1: Build Typed `ApiClient` with Firebase Bearer ID Token Auth

**Files:**
- Create: `flutter_app/lib/core/network/api_client.dart`
- Modify: `flutter_app/pubspec.yaml` (ensure `http` / `dio` available cleanly without direct DB leakage)
- Modify: `flutter_app/lib/app/app_config.dart` (`API_BASE_URL` env/define)
- Test: `flutter_app/test/core/api_client_test.dart`

- [ ] **Step 1: Write unit tests verifying Bearer token injection, `401` force-refresh retry, and `ApiException` mapping from `/api/v1` error envelopes**
- [ ] **Step 2: Implement `ApiClient` (`get`, `post`, `patch`, `put`, `delete`, `uploadToSignedUrl`)**
- [ ] **Step 3: Run Flutter tests**

Run: `cd flutter_app && flutter test test/core/api_client_test.dart`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add flutter_app/
git commit -m "feat(flutter): add typed /api/v1 HTTP client with Firebase ID token injection"
```

---

### Task 6.2: Migrate Flutter Repositories onto `/api/v1/*`

**Files:**
- Modify: `flutter_app/lib/features/authentication/data/auth_repository.dart`
- Modify: `flutter_app/lib/features/organizations/data/organization_repository.dart`
- Modify: `flutter_app/lib/features/team/data/team_repository.dart`
- Modify: `flutter_app/lib/features/leads/data/lead_repository.dart`
- Modify: `flutter_app/lib/features/projects/data/project_repository.dart`
- Modify: `flutter_app/lib/features/meetings/data/{meeting_repository.dart,meeting_storage_service.dart}`
- Modify: `flutter_app/lib/features/ai_analysis/data/{ai_settings_repository.dart,ai_analysis_repository.dart}`
- Modify: `flutter_app/lib/features/activity/data/activity_repository.dart`
- Modify: `flutter_app/lib/features/dashboard/data/dashboard_repository.dart`
- Update matching Flutter unit/widget tests under `flutter_app/test/`

- [ ] **Step 1: Migrate repositories + signed-URL audio upload + server-triggered `/process` polling while preserving existing Cubit/BLoC & Material UI signatures**
- [ ] **Step 2: Remove `getDecryptedApiKeys` & direct LLM provider calls from Flutter client (`AiService` HTTP replaced by `/api/v1/ai/*` endpoints)**
- [ ] **Step 3: Run `flutter analyze --no-fatal-infos && flutter test`**

Run: `cd flutter_app && flutter analyze --no-fatal-infos && flutter test`
Expected: 0 analyzer errors, all non-live unit/widget tests pass.

- [ ] **Step 4: Commit**

```bash
git add flutter_app/
git commit -m "feat(flutter): migrate all repositories and AI/recording flows to /api/v1"
```

---

## Phase 7: Production Lock-Down, Documentation & Cleanup

### Task 7.1: Final Lock-Down of Client Data Connect Ops, Legacy Callables & Docs

**Files:**
- Modify: `dataconnect/connector/queries.gql`, `dataconnect/connector/mutations.gql` (convert retired direct client operations to `@auth(level: NO_ACCESS)`)
- Modify: `functions/src/index.ts`, `functions/src/secrets.ts` (remove `getDecryptedApiKeys` and legacy duplicate callables superseded by `/api/v1`)
- Modify: `admin_web/src/server/auth/context.ts` (optional-to-enforced App Check verification middleware)
- Modify: `README.md` (document unified Next.js `/api/v1` + SQL Connect + App Hosting + Cloud Functions worker architecture)

- [ ] **Step 1: Set all GraphQL operations in `dataconnect/connector/{queries,mutations}.gql` to `@auth(level: NO_ACCESS)` and regenerate SDK**
- [ ] **Step 2: Remove plaintext `getDecryptedApiKeys` & duplicate CRUD callables from `functions/src/`; keep worker functions + CLI superadmin bootstrap cleanly**
- [ ] **Step 3: Rewrite `README.md` and run final clean verification across all packages (`dataconnect:sdk:generate`, `functions test`, `admin_web lint/typecheck/build/test`, `flutter analyze && flutter test`)**
- [ ] **Step 4: Commit**

```bash
git add .
git commit -m "chore(release): lock down direct Data Connect access, retire legacy callables, and update README"
```

---

## Plan Self-Review Notes
- Covers every section of `docs/superpowers/specs/2026-12-09-nextjs-unified-api-design.md`: Phase 1 `@check` + `storage.rules` + SSRF + plaintext BYOK removal, Phase 2 Next.js App Router + App Hosting + auth cookies/bearer/CSRF + OpenAPI, Phase 3 org/lead/project/activity services & endpoints, Phase 4 GCS signed URLs + server AI + idempotent Cloud Functions worker, Phase 5 UI + paginated Superadmin, Phase 6 Flutter `/api/v1` migration, Phase 7 `NO_ACCESS` lock-down & README update.
- Consistent file paths and module names across tasks (`admin_web/src/server/`, `admin_web/src/app/api/v1/`, `functions/src/lib/ssrf.ts`, `functions/src/workers/meeting_processor.ts`, `flutter_app/lib/core/network/api_client.dart`).
