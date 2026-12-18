# Mobile Version Manager & Superadmin Release Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Superadmin Mobile Versions CRUD in `admin_web` (backed by Firebase Data Connect) and runtime version checking, Dashboard update popups (optional & force), and a Profile → App Version screen in `flutter_app`.

**Architecture:** `MobileAppVersion` table in `dataconnect/schema/schema.gql` stores releases. Next.js `admin_web` exposes Superadmin CRUD routes (`/api/v1/superadmin/mobile-versions[/:id]`) and a public check route (`/api/v1/app-version/check`), plus `/admin/versions` UI linked from `AdminShell`. Flutter reads installed version via `package_info_plus`, calls `/api/v1/app-version/check`, opens Play Store / App Store via `url_launcher`, shows update popups on `DashboardScreen`, and exposes a dedicated `AppVersionScreen` from `ProfileScreen`.

**Tech Stack:** Firebase Data Connect (GraphQL/PostgreSQL), Next.js 15 + React 19 + Tailwind CSS 4 + Zod + Node test runner, Flutter + `package_info_plus` + `app_version_manager: ^2.1.1` (dev) + `url_launcher` + `flutter_test`.

## Global Constraints

- Data Connect (`dataconnect/schema/schema.gql`) is the canonical database; do not store business records in Firestore.
- Version format: `MAJOR.MINOR.PATCH` or `MAJOR.MINOR.PATCH+BUILD`; strip any leading `v`/`V` before persisting; display with a single `v` prefix.
- Force update rule: `forceUpdate = true` if ANY active release for the requested platform strictly greater than `currentVersion` has `forceUpdate = true`.
- Flutter packages: `package_info_plus` in `dependencies`, `app_version_manager: ^2.1.1` in `dev_dependencies`.
- Android Play Store URL: `https://play.google.com/store/apps/details?id=com.resiliencesoft.briefly_ai`.
- Force update popup in Flutter must be non-dismissible (`barrierDismissible: false`, `PopScope(canPop: false)`) with no "Later" button.

---

### Task 1: Data Connect Schema & Backend Version Logic + Tests

**Files:**
- Modify: `dataconnect/schema/schema.gql` (append `MobileAppVersion` table)
- Create: `admin_web/src/server/services/mobile_versions.logic.ts` (pure version parser, comparator, evaluator — no `server-only` so unit tests run cleanly)
- Create: `admin_web/src/server/services/mobile_versions.test.ts`
- Create: `admin_web/src/server/services/mobile_versions.service.ts` (Data Connect CRUD + Zod schemas)

**Interfaces:**
- Produces in `mobile_versions.logic.ts`:
  - `normalizeVersionString(raw: string): string`
  - `parseVersionTuple(raw: string): [number, number, number, number]`
  - `compareVersions(a: string, b: string): number`
  - `evaluateMobileUpdate(params: { platform: 'android' | 'ios'; currentVersion: string; versions: MobileVersionRecord[]; androidStoreUrl: string; iosStoreUrl: string }): MobileUpdateCheckResult`
- Produces in `mobile_versions.service.ts`:
  - `createMobileVersionSchema`, `updateMobileVersionSchema`
  - `listMobileVersions(ctx: AuthContext)`
  - `createMobileVersion(ctx: AuthContext, input)`
  - `updateMobileVersion(ctx: AuthContext, id: string, input)`
  - `deleteMobileVersion(ctx: AuthContext, id: string)`
  - `checkMobileAppUpdate(platform: 'android' | 'ios', currentVersion: string)`

- [ ] **Step 1: Add `MobileAppVersion` table to `dataconnect/schema/schema.gql`**
  Append `MobileAppVersion` type with `id`, `version` (`@unique`), `androidEnabled`, `iosEnabled`, `releaseNotes`, `forceUpdate`, `isActive`, `createdBy`, `createdAt`, `updatedAt`, and `@index(fields: ["isActive", "createdAt"], order: [ASC, DESC])`.

- [ ] **Step 2: Write failing unit tests in `admin_web/src/server/services/mobile_versions.test.ts`**
  Test:
  1. `normalizeVersionString` strips leading `v`, `V`, `vv` and trims whitespace.
  2. `compareVersions` compares `1.0.0+1 < 1.0.0+2 < 1.0.1+1 < 1.1.0 < 2.0.0`.
  3. `evaluateMobileUpdate` returns `updateAvailable: false` when on latest or newer version.
  4. `evaluateMobileUpdate` returns `updateAvailable: true, forceUpdate: false` for newer optional release.
  5. `evaluateMobileUpdate` returns `forceUpdate: true` when an intermediate version between `currentVersion` and `latestVersion` has `forceUpdate: true`.
  6. `evaluateMobileUpdate` ignores inactive releases and releases disabled for the requested platform.

- [ ] **Step 3: Run tests to verify failure**
  Run: `cd admin_web && npm test`
  Expected: FAIL (module not found).

- [ ] **Step 4: Implement `mobile_versions.logic.ts` and `mobile_versions.service.ts`**
  Implement pure logic in `mobile_versions.logic.ts` and Data Connect GraphQL CRUD + Zod validation in `mobile_versions.service.ts`.

- [ ] **Step 5: Run tests & typecheck**
  Run: `cd admin_web && npm test && npm run typecheck`
  Expected: PASS.

- [ ] **Step 6: Commit**
  `git add dataconnect/schema/schema.gql admin_web/src/server/services/mobile_versions.*`
  `git commit -m "feat(versions): add MobileAppVersion schema and backend version service"`

---

### Task 2: Next.js API Routes (`/api/v1/superadmin/mobile-versions` & `/api/v1/app-version/check`)

**Files:**
- Create: `admin_web/src/app/api/v1/superadmin/mobile-versions/route.ts` (`GET`, `POST`)
- Create: `admin_web/src/app/api/v1/superadmin/mobile-versions/[id]/route.ts` (`PATCH`, `DELETE`)
- Create: `admin_web/src/app/api/v1/app-version/check/route.ts` (`GET`, public)

**Interfaces:**
- Consumes `mobile_versions.service.ts` functions & schemas.
- Uses `withApiRoute`, `ok`, `requireAuth` from `@/server/http/response` and `@/server/auth/context`.

- [ ] **Step 1: Create `admin_web/src/app/api/v1/superadmin/mobile-versions/route.ts`**
  Implement `GET` (calls `listMobileVersions(ctx)`) and `POST` (validates with `createMobileVersionSchema`, calls `createMobileVersion(ctx, body)`, returns status `201`).

- [ ] **Step 2: Create `admin_web/src/app/api/v1/superadmin/mobile-versions/[id]/route.ts`**
  Implement `PATCH` (validates with `updateMobileVersionSchema`, calls `updateMobileVersion(ctx, id, body)`) and `DELETE` (calls `deleteMobileVersion(ctx, id)`).

- [ ] **Step 3: Create `admin_web/src/app/api/v1/app-version/check/route.ts`**
  Implement public `GET`: parses `platform` (`android` | `ios`) and `currentVersion` query params (Zod validated), calls `checkMobileAppUpdate(platform, currentVersion)`, returns `ok(result, { requestId })`.

- [ ] **Step 4: Run typecheck & lint**
  Run: `cd admin_web && npm run typecheck && npm run lint`
  Expected: PASS.

- [ ] **Step 5: Commit**
  `git add admin_web/src/app/api/v1/superadmin/mobile-versions admin_web/src/app/api/v1/app-version`
  `git commit -m "feat(api): add superadmin mobile-versions CRUD and public app-version check endpoints"`

---

### Task 3: Superadmin Web UI (`/admin/versions` + Sidebar Nav)

**Files:**
- Modify: `admin_web/src/components/layout/AdminShell.tsx` (add `Smartphone` icon, `Mobile Versions` item in `SUPERADMIN_NAV`, prefetch in `prefetchTab`)
- Create: `admin_web/src/features/superadmin/MobileVersionsPage.tsx`
- Create: `admin_web/src/app/(superadmin)/admin/versions/page.tsx`

**Interfaces:**
- Consumes `/api/v1/superadmin/mobile-versions` and `/api/v1/superadmin/mobile-versions/[id]` via `apiGet`, `apiPost`, `apiPatch`, `apiDelete` (`@/lib/api/client`).

- [ ] **Step 1: Add `Mobile Versions` to `AdminShell.tsx`**
  Import `Smartphone` from `lucide-react`, add `{ to: '/admin/versions', label: 'Mobile Versions', icon: Smartphone, group: 'governance' }` to `SUPERADMIN_NAV`, and add prefetch branch for `/admin/versions` → `prefetchApiGet('/superadmin/mobile-versions')`.

- [ ] **Step 2: Create `MobileVersionsPage.tsx`**
  Implement:
  - Header banner card (icon badge, title `Mobile Versions`, subtitle, Refresh button, `+ New version` button).
  - 4 KPI cards (`Total Releases`, `Active Android`, `Active iOS`, `Forced Updates`).
  - Filter bar (search input, platform select, sort select).
  - Responsive table (`Version`, `Platforms`, `Release Notes`, `Force Update`, `Status`, `Created At`, `Actions` edit/delete).
  - `Add New Version` / `Edit Version` `Modal` with Version Number input, Android/iOS toggle switches, Release Notes textarea, Force Update toggle, Status toggle, Cancel / Create Release (or Save Changes).
  - `ConfirmDialog` for deletion with toast feedback.

- [ ] **Step 3: Create `admin_web/src/app/(superadmin)/admin/versions/page.tsx`**
  Wrap `MobileVersionsPage` in `<Suspense fallback={<TableSkeleton rows={6} cols={7} />}>`.

- [ ] **Step 4: Run typecheck, lint, tests**
  Run: `cd admin_web && npm run typecheck && npm run lint && npm test`
  Expected: PASS.

- [ ] **Step 5: Commit**
  `git add admin_web/src/components/layout/AdminShell.tsx admin_web/src/features/superadmin/MobileVersionsPage.tsx admin_web/src/app/\(superadmin\)/admin/versions/page.tsx`
  `git commit -m "feat(admin): add Mobile Versions management page in superadmin console"`

---

### Task 4: Flutter Packages, `AppVersionService`, Update Dialog & App Version Screen

**Files:**
- Modify: `flutter_app/pubspec.yaml` (add `package_info_plus` to `dependencies` and `app_version_manager: ^2.1.1` to `dev_dependencies`)
- Modify: `flutter_app/lib/app/app_config.dart` (add `androidPlayStoreUrl`, `iosAppStoreUrl`)
- Create: `flutter_app/lib/features/app_version/domain/app_version_info.dart`
- Create: `flutter_app/lib/features/app_version/data/app_version_service.dart`
- Create: `flutter_app/lib/features/app_version/presentation/update_available_dialog.dart`
- Create: `flutter_app/lib/features/app_version/presentation/app_version_screen.dart`
- Create: `flutter_app/test/features/app_version/app_version_test.dart`

**Interfaces:**
- Produces:
  - `AppVersionInfo` (`currentVersion`, `latestVersion`, `updateAvailable`, `forceUpdate`, `releaseNotes`, `storeUrl`, `fromJson`)
  - `AppVersionService` (`getInstalledVersion()`, `checkForUpdate()`, `openStore(String? url)`, `markLaterDismissed()`, `isLaterDismissed`, `cachedInfo`)
  - `showUpdateAvailableDialog(BuildContext context, {required AppVersionInfo info, required AppVersionService service})`
  - `AppVersionScreen` widget

- [ ] **Step 1: Add packages to `flutter_app/pubspec.yaml`**
  Run `flutter pub add package_info_plus` and `flutter pub add --dev app_version_manager:^2.1.1` in `flutter_app/`.

- [ ] **Step 2: Add store URL constants to `flutter_app/lib/app/app_config.dart`**
  Add `androidPlayStoreUrl` and `iosAppStoreUrl`.

- [ ] **Step 3: Create `AppVersionInfo` and `AppVersionService`**
  Implement `app_version_info.dart` and `app_version_service.dart` (uses `PackageInfo.fromPlatform()`, `ApiClient.get('/app-version/check', query: ...)`, and `launchUrl`).

- [ ] **Step 4: Create `update_available_dialog.dart` and `app_version_screen.dart`**
  - `showUpdateAvailableDialog`: normal update (Update + Later buttons, dismissible) vs force update (`PopScope(canPop: false)`, `barrierDismissible: false`, Update Now button only, active-dialog guard).
  - `AppVersionScreen`: displays app logo/name, current version, update check status, release notes, Update button when available, and Check again button.

- [ ] **Step 5: Write unit & widget tests in `flutter_app/test/features/app_version/app_version_test.dart`**
  Test:
  1. `AppVersionInfo.fromJson` parsing.
  2. Normal update dialog shows `Later` and `Update`, tapping `Later` dismisses dialog.
  3. Force update dialog hides `Later`, blocks back-button / barrier dismiss, keeps dialog open on `Update Now`.

- [ ] **Step 6: Run Flutter tests & analyze**
  Run: `cd flutter_app && flutter test test/features/app_version/app_version_test.dart && flutter analyze`
  Expected: PASS.

- [ ] **Step 7: Commit**
  `git add flutter_app/pubspec.yaml flutter_app/pubspec.lock flutter_app/lib/app/app_config.dart flutter_app/lib/features/app_version flutter_app/test/features/app_version`
  `git commit -m "feat(flutter): add AppVersionService, update dialog, and AppVersionScreen"`

---

### Task 5: Wire Flutter DI, Router, Dashboard Popup & Profile Version Button

**Files:**
- Modify: `flutter_app/lib/core/firebase/app_dependencies.dart` (create & provide `AppVersionService`)
- Modify: `flutter_app/lib/app/app_stage.dart` (add `AppRoutes.appVersion = '/profile/version'`)
- Modify: `flutter_app/lib/app/router.dart` (register `version` route under `AppRoutes.profile`)
- Modify: `flutter_app/lib/features/dashboard/presentation/dashboard_screen.dart` (add `WidgetsBindingObserver`, check version on init + resume, show update popup)
- Modify: `flutter_app/lib/features/profile/presentation/profile_screen.dart` (add bottom Version button/tile showing current version + update badge, tapping pushes `AppRoutes.appVersion`)

- [ ] **Step 1: Register `AppVersionService` in `AppDependencies`**
  Add `appVersion` field, initialize `AppVersionService(api: api)`, expose in `MultiRepositoryProvider`.

- [ ] **Step 2: Register `AppRoutes.appVersion` in `app_stage.dart` and `router.dart`**
  Add `static const appVersion = '/profile/version';` and `GoRoute(path: 'version', parentNavigatorKey: rootKey, builder: (_, _) => const AppVersionScreen())`.

- [ ] **Step 3: Trigger update check & popup in `DashboardScreen`**
  Mix `WidgetsBindingObserver` into `_DashboardViewState`, call `_checkAppVersion()` in `initState` (post-frame) and `didChangeAppLifecycleState(resumed)`. Show `showUpdateAvailableDialog` when `info.updateAvailable` and (`info.forceUpdate || !service.isLaterDismissed`).

- [ ] **Step 4: Add Version button at bottom of `ProfileScreen`**
  Add a bottom `AppListGroup` tile displaying `App version`, current installed version (from `AppVersionService.getInstalledVersion()`), an `Update` pill if `cachedInfo?.updateAvailable == true`, and chevron navigating to `AppRoutes.appVersion`.

- [ ] **Step 5: Run full Flutter analyze & test suite**
  Run: `cd flutter_app && flutter analyze && flutter test`
  Expected: PASS.

- [ ] **Step 6: Commit**
  `git add flutter_app/lib/core/firebase/app_dependencies.dart flutter_app/lib/app/app_stage.dart flutter_app/lib/app/router.dart flutter_app/lib/features/dashboard/presentation/dashboard_screen.dart flutter_app/lib/features/profile/presentation/profile_screen.dart`
  `git commit -m "feat(flutter): wire dashboard update popup and profile app version screen"`
