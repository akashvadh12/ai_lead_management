# Organization-Scoped AI API Keys & Flutter Multi-Key Management

**Date:** 2026-12-18
**Scope:** AI API keys (`gemini`) only. User AI model preferences and all other settings remain unchanged.

## Problem

1. Gemini API keys are currently stored per-user in `UserSecretKey` (`key: ["user", "provider"]`) and merged across members at read time. Keys follow the individual user instead of belonging to the organization, and other org members cannot reorder or delete shared keys.
2. Flutter's `AiSettingsScreen` only supports single-key replace — users cannot view multiple keys, add backup keys, remove individual keys, or reorder (move up/down) keys from the mobile app.

## Design

### 1. Data Connect Schema (`dataconnect/schema/schema.gql`)
- Add `OrganizationSecretKey` (`@table(key: ["organization", "provider"])`) with:
  - `organization: Organization!`
  - `provider: String!`
  - `encryptedKey: String!`
  - `iv: String!`
  - `salt: String!`
  - `authTag: String!`
  - `keyVersion: Int! @default(value: 1)`
  - `updatedByUid: String`
  - `updatedAt: Timestamp! @default(expr: "request.time")`
- Keep `UserSecretKey` intact as a read-only legacy fallback.

### 2. Backend (`admin_web/src/server/services/ai.service.ts` + API Routes)
- **Organization resolution**: Accept optional `orgId` query/body param (validated as active member of that org); default to `userProfile.activeOrganizationId` or first active org membership.
- **Permissions**: Any active member of the organization can view, add, reorder (move up/down / drag), promote, or remove the organization's Gemini API keys.
- **Read & AI execution**:
  - Load `OrganizationSecretKey(organizationId, 'gemini')` decrypted with `organizationId` as AAD.
  - If no `OrganizationSecretKey` exists yet for that org, fall back to legacy `UserSecretKey` merge (`loadOrgKeyBundles`) so existing orgs continue working with zero downtime.
  - If user has no active organization, fall back to personal `UserSecretKey`.
- **Write (`add`, `remove`, `promote`, `reorder`, replace, `delete`)**:
  - When user belongs to an organization: load current org keys (seeding from legacy `UserSecretKey` merge if `OrganizationSecretKey` does not exist yet), apply the mutation, encrypt with `orgId` AAD, upsert/delete `OrganizationSecretKey`, and broadcast realtime signal to all active org members.
  - Mark org-stored keys with `source: 'organization'` and expose `canManageOrgKeys: true` (and `organizationId`) in masked settings so both web and Flutter allow any active member to manage/reorder all org keys.

### 3. Web (`admin_web/src/lib/ai/settings.ts` & `AiSettingsPage.tsx`)
- Pass active `orgId` (from `OrgContext`) when syncing or mutating AI keys.
- Allow dragging/reordering and removing all org keys (not just `source === 'personal'`), plus Move Up / Move Down buttons for accessibility.

### 4. Flutter (`flutter_app/lib/features/ai_analysis/`)
- Update `ActiveAiKey` / `AiSettingsRepository` to parse `maskedList`, `keyCount`, and `organizationId` from `/api/v1/ai/settings`.
- Add repository + cubit methods: `addKey(String)`, `removeKeyAt(int)`, `moveKeyUp(int)`, `moveKeyDown(int)` (calling `PUT /api/v1/ai/keys/gemini` with `action: 'add' | 'remove' | 'reorder'`).
- Update `AiSettingsScreen` to render the full priority-ordered list (`Primary`, `Backup 2`, …) with **Add API key**, **Move Up**, **Move Down**, and **Remove** controls, plus pull-to-refresh.

### 5. Testing
- Backend unit tests for org-key CRUD, reorder, legacy fallback + lazy migration, and non-member rejection.
- Flutter tests for multi-key parsing, add, remove, and move up/down actions.
