# Mobile App Version Manager & Superadmin Release Panel — Design Spec

**Date:** 2026-12-18
**Scope:** Firebase Data Connect schema, Next.js `admin_web` API + Superadmin UI, Flutter `flutter_app` runtime version check, Dashboard update popup, and Profile → App Version screen.

---

## 1. Goals

1. Allow Superadmins on `admin_web` (`/admin/versions`, linked from the Superadmin sidebar drawer) to create, edit, filter, search, and delete mobile app releases (Android / iOS), toggle active status, and mark releases as optional or forced updates.
2. Allow the Flutter app (`flutter_app`) to read its installed version at runtime, check the backend for newer active releases, and:
   - On **Dashboard**: show an update popup when a newer version is available:
     - **Normal update**: shows release notes with **Update** (opens Play Store / App Store) and **Later** (dismisses popup for current session).
     - **Force update**: shows an unclosable popup (`barrierDismissible: false`, `PopScope(canPop: false)`) with **Update Now** only; stays open until the app is updated.
   - On **Profile** (bottom section): display a Version button/tile showing the current version; tapping opens a dedicated **App Version** screen (`/app-version`) showing current installed version, update status, release notes, a manual re-check action, and an **Update** button when a newer version is available.
3. Add `package_info_plus` to `dependencies` (runtime version reading) and `app_version_manager: ^2.1.1` to `dev_dependencies` (CLI version bumping).

---

## 2. Data Model (Firebase Data Connect)

Add `MobileAppVersion` to `dataconnect/schema/schema.gql`:

```graphql
type MobileAppVersion
  @table(key: "id")
  @unique(fields: ["version"])
  @index(fields: ["isActive", "createdAt"], order: [ASC, DESC]) {
  id: UUID! @default(expr: "uuidV4()")
  version: String!
  androidEnabled: Boolean! @default(value: true)
  iosEnabled: Boolean! @default(value: true)
  releaseNotes: String! @default(value: "")
  forceUpdate: Boolean! @default(value: false)
  isActive: Boolean! @default(value: true)
  createdBy: UserProfile
  createdAt: Timestamp! @default(expr: "request.time")
  updatedAt: Timestamp! @default(expr: "request.time")
}
```

### Version Format & Normalization
- Accepted input format: `MAJOR.MINOR.PATCH` or `MAJOR.MINOR.PATCH+BUILD` (optional leading `v`/`V` stripped on save, e.g., `v1.0.1+24` → `1.0.1+24`).
- Display format in UI: always prefixed with a single `v` (e.g., `v1.0.1+24`).
- Comparison rule: compare `(major, minor, patch, build ?? 0)` numerically in order.

---

## 3. Backend API (`admin_web/src/app/api/v1/`)

### 3.1 Superadmin Management Endpoints
All require `requireSuperadmin(ctx)`.

- `GET /api/v1/superadmin/mobile-versions`
  - Returns `{ items: MobileVersionDto[], counts: { total, activeAndroid, activeIos, forcedUpdates } }` sorted newest first.
- `POST /api/v1/superadmin/mobile-versions`
  - Body (Zod validated):
    - `version`: string matching `/^[vV]?\d+\.\d+\.\d+(?:\+\d+)?$/`
    - `androidEnabled`: boolean (default `true`)
    - `iosEnabled`: boolean (default `true`)
    - `releaseNotes`: string (max 4000, default `""`)
    - `forceUpdate`: boolean (default `false`)
    - `isActive`: boolean (default `true`)
  - Validation: at least one of `androidEnabled` or `iosEnabled` must be `true`; duplicate `version` returns `409 Conflict`.
- `PATCH /api/v1/superadmin/mobile-versions/[id]`
  - Partial update of the same fields; validates at least one platform remains enabled; returns `404` if not found, `409` on version collision.
- `DELETE /api/v1/superadmin/mobile-versions/[id]`
  - Deletes release by UUID; returns `404` if not found.

### 3.2 Public Mobile Version Check Endpoint
- `GET /api/v1/app-version/check?platform=android|ios&currentVersion=1.0.0+1`
  - Public endpoint (no auth token required, so outdated builds can be evaluated even before sign-in).
  - Evaluates all rows where `isActive === true` and the matching platform flag (`androidEnabled` / `iosEnabled`) is `true`.
  - Finds all active rows strictly greater than `currentVersion` using numeric `(major, minor, patch, build)` comparison.
  - Picks the highest version among them as `latestVersion`.
  - Sets `forceUpdate = true` if **any** active version strictly greater than `currentVersion` has `forceUpdate === true` (prevents bypassing a forced release when a newer optional release is published later).
  - Returns:
    ```json
    {
      "updateAvailable": true,
      "forceUpdate": false,
      "currentVersion": "1.0.0+1",
      "latestVersion": "1.0.1+24",
      "releaseNotes": "Added tutorials",
      "storeUrl": "https://play.google.com/store/apps/details?id=com.resiliencesoft.briefly_ai"
    }
    ```
  - When up to date (or no active releases exist for the platform), returns `updateAvailable: false`, `forceUpdate: false`, `latestVersion: currentVersion`, `releaseNotes: ""`.
  - Store URLs resolved server-side from env with sensible defaults:
    - Android: `process.env.ANDROID_PLAY_STORE_URL || 'https://play.google.com/store/apps/details?id=com.resiliencesoft.briefly_ai'`
    - iOS: `process.env.IOS_APP_STORE_URL || ''`

---

## 4. Superadmin Web UI (`admin_web`)

### 4.1 Sidebar Navigation
- File: `admin_web/src/components/layout/AdminShell.tsx`
- Add `{ to: '/admin/versions', label: 'Mobile Versions', icon: Smartphone, group: 'governance' }` to `SUPERADMIN_NAV`.
- Add prefetch for `/admin/versions` → `/superadmin/mobile-versions` in `prefetchTab`.

### 4.2 Page (`/admin/versions`)
- Route: `admin_web/src/app/(superadmin)/admin/versions/page.tsx`
- Component: `admin_web/src/features/superadmin/MobileVersionsPage.tsx`
- Layout matching reference screenshots and `admin_web` theme tokens (light & dark mode):
  1. **Header card**: Smartphone icon badge, title `Mobile Versions`, subtitle `Manage mobile application updates, release notes, and force-update rules for Flutter.`, Refresh icon button, `+ New version` primary button.
  2. **4 KPI cards**: `Total Releases`, `Active Android`, `Active iOS`, `Forced Updates`.
  3. **Filter bar**: Search input (`Search versions by number or release notes...`), Platform filter select (`All Platforms`, `Android`, `iOS`), Sort select (`Newest Release`, `Oldest Release`).
  4. **Versions Table**:
     - Columns: `Version` (`v1.0.1+24`), `Platforms` (`Android` / `iOS` pills), `Release Notes` (or italic `No notes`), `Force Update` (`Optional` neutral badge / `Required` danger badge), `Status` (`Active` success badge / `Inactive` neutral badge), `Created At`, `Actions` (Edit icon button, Delete icon button).
     - Loading skeleton (`TableSkeleton`), error banner (`ErrorBanner`), empty state (`EmptyState`).
  5. **Add / Edit Version Modal** (`Modal` component):
     - `Version Number` text input (`e.g. 1.0.0` or `1.0.1+24`)
     - `Platforms`: two toggle cards — `Android` switch, `iOS` switch
     - `Release Notes` textarea (`List new features, bugs fixed, and improvements...`)
     - `Force Update` switch + helper text (`Block older app versions from accessing backend services.`)
     - `Status` switch + helper text (`Active versions are evaluated. Disabled versions are ignored.`)
     - Footer: `Cancel` + `Create Release` (or `Save Changes` when editing)
  6. **Delete Confirmation** (`ConfirmDialog`).

---

## 5. Flutter App (`flutter_app`)

### 5.1 Dependencies & Config
- `pubspec.yaml`:
  - `dependencies`: `package_info_plus: ^8.3.0` (or latest compatible with Dart SDK `^3.13.1`)
  - `dev_dependencies`: `app_version_manager: ^2.1.1`
- `lib/app/app_config.dart`:
  - `androidPlayStoreUrl = 'https://play.google.com/store/apps/details?id=com.resiliencesoft.briefly_ai'`
  - `iosAppStoreUrl = String.fromEnvironment('IOS_APP_STORE_URL')`

### 5.2 Version Feature (`lib/features/app_version/`)
- `domain/app_version_info.dart`: `AppVersionInfo` model (`currentVersion`, `latestVersion`, `updateAvailable`, `forceUpdate`, `releaseNotes`, `storeUrl`) + `fromJson`.
- `data/app_version_service.dart`:
  - `getInstalledVersion()` → reads `PackageInfo.fromPlatform()`, returns `version+buildNumber` (or `version` if buildNumber is empty).
  - `checkForUpdate()` → calls public `GET /api/v1/app-version/check` with current platform (`android` / `ios`) and installed version. Returns `AppVersionInfo?` (returns `null` on network/parse error or unsupported platform like web/desktop, never throws to crash startup).
  - `openStore(String? storeUrl)` → opens `storeUrl` (falling back to `AppConfig` platform URL) via `url_launcher` (`LaunchMode.externalApplication`).
  - Session dismissal flag (`bool _laterDismissed = false`) so tapping **Later** on a normal update suppresses re-showing the popup during the same app session, while **Force update** is never suppressed.
- `presentation/update_available_dialog.dart`:
  - `showUpdateAvailableDialog(BuildContext context, AppVersionInfo info, AppVersionService service)`:
    - Prevents duplicate stacked dialogs via an active-dialog guard.
    - Displays title (`Update Required` vs `Update Available`), version badge (`v<current> → v<latest>`), and release notes (if non-empty).
    - **Normal update**: `barrierDismissible: true`, buttons `Later` (sets session dismissed & pops) and `Update` (launches store URL).
    - **Force update**: `barrierDismissible: false`, wrapped in `PopScope(canPop: false)`, single primary button `Update Now` (launches store URL without popping the dialog, so returning to the app still shows the blocking dialog until updated).
- `presentation/app_version_screen.dart`:
  - Route: `AppRoutes.appVersion = '/app-version'` (registered in `lib/app/router.dart`).
  - Displays:
    - App icon + `AppConfig.appName`
    - Current installed version (`v1.0.0+1`)
    - Status card:
      - Checking indicator while fetching
      - If `updateAvailable`: highlights latest version (`v1.0.1+24`), `Required` / `Optional` badge, release notes, and full-width **Update** button (opens Play Store / App Store)
      - If up to date: checkmark + "You're on the latest version"
      - If offline / check failed: friendly retry message
    - **Check for updates** refresh button.

### 5.3 Dashboard & Profile Integration
- **Dashboard (`DashboardScreen`)**:
  - Observes app lifecycle (`WidgetsBindingObserver`) and checks `AppVersionService.checkForUpdate()` on initial mount and on `AppLifecycleState.resumed`.
  - Shows `showUpdateAvailableDialog` when `info.updateAvailable` is true (respecting session dismissal for normal updates; always showing for force updates).
- **Profile (`ProfileScreen`)**:
  - Bottom of `ProfileScreen` (above/replacing the plain app name footer): clickable `AppListGroup` tile / button showing `App version` + current version (`v1.0.0+1`), with an `"Update"` badge if an update is available. Tapping pushes `AppRoutes.appVersion`.

---

## 6. Error Handling & Edge Cases

- Network failure during `/api/v1/app-version/check` fails silently on Dashboard (never blocks user when offline) and shows a retryable message on `AppVersionScreen`.
- Leading `v`/`vv` typos in admin input are normalized server-side so `vv1.0.1+24` cannot occur.
- Duplicate dialogs prevented if `resumed` fires while a force-update dialog is already open.
- Intermediate forced version rule ensures a user on `1.0.0+1` still gets force-updated if `1.0.0+2` was forced and `1.0.0+3` is optional.

---

## 7. Verification Plan

1. `admin_web`: unit tests for version parsing/comparison and update evaluation (`src/server/services/mobile_versions.test.ts`) + `npm run typecheck` + `npm run lint` + `npm test`.
2. `flutter_app`: unit + widget tests for `AppVersionInfo`, normal vs force update dialog behavior (`test/features/app_version/`), + `flutter analyze` + `flutter test`.
