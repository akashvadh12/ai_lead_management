# Firebase SQL Connect Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate all persistence across `functions`, `admin_web`, and `flutter_app` to Firebase SQL Connect (Cloud SQL PostgreSQL) + Firebase Storage, remove `hive` and `shared_preferences` from Flutter, and encrypt BYOK API keys with AES-256-GCM + per-user random salt + `userId`.

**Architecture:** `dataconnect/schema/schema.gql` defines relational PostgreSQL tables and `dataconnect/connector/*.gql` defines typed GraphQL operations compiled into native Dart and TypeScript SDKs. Cloud Functions (`firebase-admin/data-connect`) enforce multi-tenant RBAC, Superadmin operations, and AES-256-GCM secret vaulting (`ENCRYPTION_MASTER_KEY` + `uid` + 16-byte salt).

**Tech Stack:** Firebase SQL Connect (Data Connect), PostgreSQL, GraphQL, `firebase-admin/data-connect`, `firebase/data-connect`, `firebase_data_connect` (Dart), Node `crypto` AES-256-GCM.

---

### Task 1: Initialize `dataconnect/` Schema, Operations, `firebase.json` & SDK Generation
- Create `dataconnect/dataconnect.yaml`, `dataconnect/schema/schema.gql`, `dataconnect/connector/connector.yaml`, `dataconnect/connector/queries.gql`, `dataconnect/connector/mutations.gql`.
- Add `dataconnect` config and emulator port (`9399`) to `firebase.json`.
- Run `firebase dataconnect:compile` and `firebase dataconnect:sdk:generate` to verify schema + generate `admin_web/src/dataconnect-generated/` and `flutter_app/lib/generated/dataconnect/`.

### Task 2: Cloud Functions — AES-256-GCM Secret Vault & SQL Connect Backend (`functions/`)
- Create `functions/src/lib/dataconnect.ts` initializing `getDataConnect` (with Data Connect emulator support) + GraphQL helpers.
- Create `functions/src/lib/crypto.ts` + `functions/src/secrets.ts` (`saveUserApiKey`, `getDecryptedApiKeys`, `deleteUserApiKey`) with `scryptSync` + `aes-256-gcm` unit tests.
- Migrate `functions/src/organizations.ts`, `members.ts`, `data.ts`, `superadmin.ts`, and `index.ts` to execute against SQL Connect via `firebase-admin/data-connect`.
- Update `scripts/set_superadmin.mjs` to also upsert `PlatformAdmin` in SQL Connect.
- Run `npm --prefix functions test`.

### Task 3: Flutter App Migration to SQL Connect & Removal of Hive / SharedPreferences (`flutter_app/`)
- Update `flutter_app/pubspec.yaml`: add `firebase_data_connect`, remove `hive`, `hive_flutter`, `shared_preferences`, `flutter_secure_storage`.
- Update `firebase_bootstrap.dart` (connect Data Connect emulator) and `main.dart` / `app.dart` / `app_dependencies.dart` (remove Hive/SharedPreferences init).
- Update `ThemeCubit`, `OrganizationCubit`, `AiSettingsRepository`, and `AiSettingsCubit` to persist preferences & models in SQL Connect `UserProfile` and BYOK API keys via encrypted Cloud Functions.
- Replace `MeetingAudioStore` (Hive) with temp-file buffer + `MeetingStorageService` (Firebase Storage) + SQL Connect `Meeting` metadata.
- Migrate `AuthRepository`, `OrganizationRepository`, `TeamRepository`, `LeadRepository`, `ProjectRepository`, `MeetingRepository`, `AiAnalysisRepository`, `ActivityRepository`, and `DashboardRepository` to generated SQL Connect Dart SDK + callables.
- Update Flutter tests and run `flutter analyze && flutter test`.

### Task 4: Web App Migration to SQL Connect & Encrypted BYOK Vault (`admin_web/`)
- Update `admin_web/src/app/firebase.ts` (init `dataConnect` + emulator) and `theme.tsx` (sync signed-in `themeMode` to SQL Connect).
- Update `AuthContext.tsx`, `OrgContext.tsx`, `NoOrganizationView.tsx`.
- Update `src/lib/ai/settings.ts` & `AiSettingsPage.tsx` to read/write provider/models in SQL Connect `UserProfile` and BYOK API keys via `saveUserApiKey` / `getDecryptedApiKeys` / `deleteUserApiKey`.
- Migrate `DashboardPage`, `LeadsPage`, `ProjectsPage`, `MeetingsPage`, `AudioRecorderModal`, `MeetingStudioDrawer`, `TeamPage`, `RolePermissionsPage`, `ActivityPage`, `OrganizationSettingsPage`, and all 4 `superadmin/*` pages to SQL Connect + callables.
- Run `npm --prefix admin_web run lint && npm --prefix admin_web run build`.

### Task 5: End-to-End Verification
- Verify `firebase dataconnect:compile`, `functions` build & unit tests, `admin_web` lint & build, `flutter analyze` & `flutter test`, and Data Connect emulator checks.
