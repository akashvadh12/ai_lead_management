# Firebase SQL Connect (Data Connect) Migration & Zero-Local-DB Design

**Date:** 2026-12-09
**Status:** Approved
**Backend:** Firebase SQL Connect (Cloud SQL PostgreSQL), Firebase Auth, Firebase Storage, Cloud Functions v2

## 1. Overview
Migrate the entire application database layer from Cloud Firestore (and local `hive` / `shared_preferences` in Flutter and `localStorage` AI keys in Web) to **Firebase SQL Connect** (`dataconnect/` PostgreSQL schema + GraphQL operations + generated Dart & TypeScript SDKs), paired with **Firebase Storage** for meeting audio and **AES-256-GCM** encrypted BYOK API key storage (`ENCRYPTION_MASTER_KEY` + `userId` + per-record random 16-byte salt).

## 2. Architecture
1. **`dataconnect/` (PostgreSQL Schema & Operations):**
   - `dataconnect/dataconnect.yaml` (`location: us-central1`, `serviceId: ai-lead-management-fdc`, Cloud SQL `instanceId: ai-lead-management-fdc`, `database: lead_intel`).
   - `dataconnect/schema/schema.gql`: Relational tables for `UserProfile`, `UserSecretKey` (`@auth(level: NO_ACCESS)`), `PlatformAdmin`, `Organization`, `OrganizationMember`, `Invitation`, `Lead`, `LeadNote`, `Project`, `Meeting`, `AiAnalysis`, `ActivityLog`.
   - `dataconnect/connector/connector.yaml`: Generates TypeScript SDK (`admin_web/src/dataconnect-generated`) and Dart SDK (`flutter_app/lib/generated/dataconnect`).
   - `dataconnect/connector/queries.gql` & `mutations.gql`: Typed queries & mutations for user preferences, AI settings, organizations, members, invitations, leads, notes, projects, meetings, AI analyses, activity logs, and superadmin operations.
2. **Cloud Functions (`functions/`):**
   - `secrets.ts`: `saveUserApiKey`, `getDecryptedApiKeys`, `deleteUserApiKey` using `crypto.scryptSync("${masterSecret}:${uid}", salt, 32)` + `aes-256-gcm` (`12-byte iv` + `16-byte authTag`) backed by SQL Connect `UserSecretKey`.
   - `organizations.ts`, `members.ts`, `data.ts`, `superadmin.ts`: Migrated to `firebase-admin/data-connect` (`getDataConnect`) executing typed GraphQL operations against SQL Connect.
3. **Flutter App (`flutter_app/`):**
   - Remove `hive`, `hive_flutter`, `shared_preferences`, and local secret persistence; add `firebase_data_connect`.
   - Store `themeMode`, `activeOrganizationId`, `aiProvider`, `aiBaseUrl`, `aiTranscriptionModel`, `aiAnalysisModel`, `aiSpeechModel` in SQL Connect `UserProfile`, and BYOK keys via encrypted SQL Connect callables.
   - Replace `MeetingAudioStore` (Hive) with `MeetingAudioCache` (OS temp directory buffer during recording/playback) + Firebase Storage (`organizations/{orgId}/meetings/{meetingId}/{fileName}`) + SQL Connect `Meeting` metadata.
   - Migrate all domain repositories (`AuthRepository`, `OrganizationRepository`, `TeamRepository`, `LeadRepository`, `ProjectRepository`, `MeetingRepository`, `AiAnalysisRepository`, `ActivityRepository`, `DashboardRepository`) to SQL Connect.
4. **Admin Web (`admin_web/`):**
   - Connect `getDataConnect` (with Data Connect emulator support on port `9399` when `USE_FIREBASE_EMULATOR=true`).
   - Migrate `AuthContext`, `OrgContext`, `ThemeProvider`, `AiSettingsPage`, `NoOrganizationView`, Org Workspace pages (`Dashboard`, `Leads`, `Projects`, `Meetings`, `Team`, `Roles`, `Activity`, `Settings`), and Superadmin Console pages to SQL Connect + encrypted BYOK callables + Firebase Storage.
