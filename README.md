# Resiliencesoft Leads AI — AI Lead Management & Meeting Intelligence

Flutter + Firebase app for agencies and software teams: organizations, team
roles, leads, projects and (in later phases) meeting recordings, AI
transcription and AI-generated project overviews.

> **Name is temporary.** The product display name ("Resiliencesoft Leads AI"), the Dart
> package (`lead_intel`) and the app ids (`com.resiliencesoft.leads_AI` /
> `com.example.leadIntel`) are neutral placeholders. The folder name
> `ai_lead_management` is not used anywhere in code. See
> [Renaming the app](#renaming-the-app).

## Main flow — start a meeting

1. **Home → Start a meeting**: type a meeting name and tap **Start**. Recording
   starts at once (the microphone permission is requested the first time).
2. While recording: live timer and input level, **Pause / Resume**, **Stop**,
   **Discard**. The screen stays awake.
3. **Stop** saves the meeting (`organizations/{orgId}/meetings/{id}`, status
   *Processing*), then Gemini transcribes and analyses the audio. Results
   (summary, requirements, decisions, action items, transcript) appear on the
   meeting. If AI fails, the meeting is kept as *Failed* with the reason and a
   **Try again** button (the audio stays on the device for retries).
4. Optional: **Link to a project** before starting (or later from the meeting).
   Linked results are also saved to the project (Project → *Meetings*) and feed
   the AI project overview.
5. Secondary options on the same screen: **Upload audio** (existing recording)
   and **Paste text** (transcript or notes).
6. **Meetings** tab lists every meeting with its status and summary.

Recording: AAC (m4a), mono, 16 kHz, 64 kbps (~0.5 MB/min) via the `record`
package. Audio stays on the device (Firebase Storage needs the Blaze plan).

## Features

| Area | Status |
|---|---|
| Material 3 theme in the brand palette (light + deep-indigo dark), GoRouter stateful shell (Home, Meetings, Leads, Projects, Profile) | done |
| State management: Cubit (`flutter_bloc`); repositories via `RepositoryProvider` | done |
| Auth: login, register, forgot password, email verification, persistent session | done |
| Organizations: create, settings, select & switch, multiple orgs per user | done |
| Meetings: record in-app, upload audio, paste transcript; AI transcript + insights; list with status; link to a project | done |
| Leads: create, edit, archive/restore, delete (client-side cascade), search, filter, assign, notes | done |
| Projects: create/edit/delete under a lead, org-wide list with status filter, details (Overview, Meetings, Team) | done |
| Team: member list and details; invitations and role changes need Cloud Functions (Blaze) and are hidden otherwise | partial |
| Dashboard counts (Firestore aggregate queries) | done |
| Tests: Firestore rules (emulator), Flutter unit/widget | done |

### Spark plan (no Cloud Functions)

The Firebase project is on the free Spark plan. Everything above runs
client-side under Firestore rules. Features that need Cloud Functions (team
invitations, role/permission changes, activity log) are hidden or read-only
with an explanation unless the app is built with
`--dart-define=CLOUD_FUNCTIONS_ENABLED=true` against a Blaze project with the
functions deployed.

## AI (Gemini) — transcripts, voice analysis, meeting intelligence ✅

| Feature | Where in the app |
|---|---|
| Transcript from a recording or audio file (English / Hindi / Hinglish), timestamped segments, speaker labels | **Start a meeting** (record) or *Upload audio* |
| Voice analysis from the audio (mood, energy, each speaker's tone, role and talk share) | Meeting → *Insights* → "Tone & voice analysis" |
| Meeting intelligence (spec §10): summary, key points, sentiment, objectives, requirements (Confirmed vs Suggested, category, priority), decisions, action items, pending questions, budget, timeline, deliverables, tech stack, integrations, design preferences, risks, dependencies, scope changes | Meeting → *Insights* |
| Analyse a pasted / typed transcript or notes | New meeting → *Paste text* |
| Consolidated project overview generated from all saved analyses (versioned) | Project → *Overview* → **Generate / Refresh overview with AI** |
| AI management: provider, separate transcription and analysis models (live list from the provider, custom model id), your own API key (verified, stored securely on the device), test connection, remove key | Profile → Settings → **AI management** |

How it works

- `lib/features/ai_analysis/` — `data/gemini_client.dart` (Gemini REST:
  list models, `generateContent` with JSON schema output, resumable Files API
  upload for audio over 14 MB, typed errors, retries with backoff),
  `data/ai_service.dart` (transcribe / analyse / overview / test connection;
  falls back to another model if the selected one is overloaded),
  `data/ai_prompts.dart` (prompts + response schemas),
  `data/ai_settings_repository.dart` (models in SharedPreferences, user key in
  `flutter_secure_storage`), `data/ai_analysis_repository.dart` (Firestore).
- Results are saved to
  `organizations/{orgId}/leads/{leadId}/projects/{projectId}/aiAnalyses/{id}`
  (transcript + analysis). Rules: project readers can read; `meetings.record`
  can create (validated, tenant-checked); documents are immutable; the author
  or `projects.manage` can delete. The project overview can be replaced by
  `projects.update` only with `overviewVersion + 1`.
- Supported audio: wav, mp3, aiff, aac, ogg/opus, flac, m4a/mp4, webm, up to
  100 MB.

### API key setup

1. `cp .env.example .env` and set `GEMINI_API_KEY=...` (get a key at
   https://aistudio.google.com/apikey). `.env` is git-ignored.
2. Run with the key compiled in:
   ```bash
   flutter run --dart-define-from-file=.env
   flutter build apk --debug --dart-define-from-file=.env
   flutter build web --dart-define-from-file=.env
   ```
   VS Code (`.vscode/launch.json`) and the Android Studio `main.dart` run
   configuration already pass `--dart-define-from-file=.env`. The `.env` file
   must exist when that flag is used (an empty `GEMINI_API_KEY=` is fine).
3. Without a build-time key, each user can add their own key in
   **Profile → AI management**. Key precedence: the user's own key (this
   device) → the `.env` default → none. The key in use is shown masked.

Security note: calls go directly from the app to Gemini, so a key compiled in
from `.env` is embedded in the app binary / web bundle and can be extracted.
That is acceptable for development and internal builds; for a public release
move AI calls to Cloud Functions (requires the Blaze plan) and keep the key in
Secret Manager, as the spec recommends. Restrict the key in Google Cloud
Console (API restriction: Generative Language API; app/website restrictions).

Optional live test (uses quota):
`flutter test test/live --dart-define-from-file=.env --dart-define=RUN_LIVE_AI=true --dart-define=LIVE_AI_AUDIO=/path/to/meeting.m4a`

## Tech

- Flutter 3.47 / Dart 3.13, Material 3
- `flutter_bloc` (Cubit) + `equatable`, `go_router`
- AI: Google Gemini API over REST (`http`), `file_picker`, `flutter_secure_storage`
- Firebase: Auth (email/password), Cloud Firestore, Cloud Functions v2
  (TypeScript, Node 22, region `us-central1`)
- Tests: `flutter_test`, `bloc_test`, `fake_cloud_firestore`,
  `firebase_auth_mocks`, `@firebase/rules-unit-testing`, `node:test`

## Project layout

```
lib/
  main.dart                     bootstrap (Firebase or emulator) → App
  firebase_options.dart         generated by flutterfire (project ai-lead-management-14396)
  app/                          App widget, router, redirect logic, theme, AppConfig
  core/                         firebase bootstrap & DI, permissions, ViewState/Cubit helpers, utils, errors
  shared/widgets/               state views (loading/empty/error), shell, common widgets
  features/
    authentication/             session cubit + auth screens
    organizations/              org repository, OrganizationCubit, select/create/settings
    team/                       members, invitations, roles & permissions
    leads/                      lead repository, cubits, list/form/details
    projects/                   project repository, cubits, list/form/10-tab details
    dashboard/                  aggregate counts
    activity/                   activity log
    profile/                    profile, theme, org switch, logout
    ai_analysis/                Gemini client, AI service, AI settings, project AI tab, analyses
functions/                      Cloud Functions (TypeScript); src/config/roles.json is the
                                canonical role/permission catalogue
firestore.rules, firestore.indexes.json, storage.rules, firebase.json, .firebaserc
tests/firebase/                 rules + functions emulator tests
scripts/                        emulator & test helpers
test/                           Flutter unit/widget tests
```

### Firestore structure (spec §14)

```
users/{uid}                                   profile (owner-writable, limited fields)
users/{uid}/memberships/{orgId}               mirror of membership (functions only)
organizations/{orgId}                         org profile, usageLimits, rolePermissions
  members/{uid}                               role, status, effective permissions[] (functions only)
  invitations/{id}                            pending/accepted/declined/revoked (functions only)
  activityLogs/{id}                           written by triggers/functions only
  leads/{leadId}                              client writes validated by rules
    notes/{noteId}
    projects/{projectId}                      client writes validated by rules
      aiAnalyses/{id}                         meeting results saved to the project
      recordings | requirements | tasks | …   (reserved, read-only for clients)
```

Deviation from spec: `activityLogs` is stored per organization rather than
top-level, so tenancy is enforced by path.

### Roles & permissions

Roles: owner, admin, manager, sales, developer, tester, designer, viewer.
Default permissions live in `functions/src/config/roles.json` (mirrored in
`lib/core/permissions/app_permissions.dart`; a unit test fails if they drift).
Admins can override a role's permissions per organization (Team → Roles &
permissions). Functions compute each member's effective `permissions` array;
rules check it. Rules: an actor can only assign/manage roles strictly below
their own rank; nobody can change the owner; the owner always has every
permission; deactivated members lose access immediately.

## Setup

Prerequisites: Flutter 3.47+, Node 22+ (24 works), Firebase CLI 15+,
**Java 21+** for the emulators (Firebase CLI 15 requires it). On this laptop
a portable JDK 21 lives in `~/.local/share/lead-intel-tools/`;
`scripts/_java.sh` finds it automatically (system Java 17 is untouched).

```bash
flutter pub get
(cd functions && npm install)
(cd tests/firebase && npm install)
```

### Run against the local emulators (no cloud needed)

```bash
bash scripts/emulators.sh            # add --persist to keep data in .emulator-data/
flutter run --dart-define=USE_FIREBASE_EMULATOR=true          # Android emulator uses 10.0.2.2
# physical device: add --dart-define=FIREBASE_EMULATOR_HOST=<laptop LAN IP>
```

Emulator ports (non-default to avoid clashes): Auth 9095, Firestore 8095,
Functions 5095, Storage 9195, UI http://localhost:4095. Emulator project id:
`demo-lead-intel`. In the Auth emulator, verification links are printed in the
emulator log / UI.

### Run against the real project

```bash
flutter run --dart-define-from-file=.env   # uses lib/firebase_options.dart (project ai-lead-management-14396)
```

If `firebase_options.dart` is missing or invalid the app shows a
"Firebase setup required" screen instead of crashing.

## Tests

```bash
flutter analyze
flutter test                       # 64 unit/widget tests (+3 opt-in live AI tests, skipped by default)
bash scripts/test_firebase.sh      # functions unit + rules (37) + functions e2e (14) on emulators
```

## Connecting Firebase (project `ai-lead-management-14396`)

Already done from the CLI (account Dewashishhatekar@resiliencesoft.com):

- Registered apps: Android `com.resiliencesoft.leads_AI`, iOS `com.example.leadIntel`,
  Web — `lib/firebase_options.dart`, `android/app/google-services.json`,
  `ios/Runner/GoogleService-Info.plist` generated.
- Cloud Firestore API enabled; `(default)` database created (location **nam5**, see note).
- Email/password sign-in enabled.
- `firestore.rules` and `firestore.indexes.json` deployed (after the rules tests passed).

Still required (needs the console / billing):

1. **Upgrade to the Blaze plan** (Console → ⚙ → Usage and billing → Details &
   settings → Modify plan → Blaze). Cloud Functions (2nd gen) cannot be
   deployed on Spark. Without Functions you can sign up/sign in, but cannot
   create an organization, invite or manage members, or delete leads/projects.
2. Then deploy the backend: `firebase deploy --only functions --project ai-lead-management-14396`
   (first deploy enables Cloud Build, Artifact Registry, Cloud Run, Eventarc APIs).
3. Optional: Authentication → Templates to customise verification/reset emails
   and sender name; Authentication → Settings → Authorized domains when hosting the web app.
4. iOS: open `ios/Runner.xcworkspace` on a Mac and add
   `GoogleService-Info.plist` to the Runner target (the Dart-side options
   already work without it).

Note on Firestore location: the database was created in `nam5` (United
States multi-region) by the CLI before an explicit `asia-south1` create could
run. It works, and matches the Functions region `us-central1`. A database's
location cannot be changed; to move it to `asia-south1` (Mumbai) while it is
still empty: Firestore → Databases → (default) → Delete, wait a few minutes,
then `firebase firestore:databases:create "(default)" --location=asia-south1`
and redeploy rules/indexes (and change `REGION`/`AppConfig.functionsRegion` to
`asia-south1` if you want Functions co-located).

`firebase.json` also contains a `googleSignIn` provider block added by a
`firebase init` run; Google sign-in is **not** used and was not enabled.

## Renaming the app

Display name:

- `lib/app/app_config.dart` → `AppConfig.appName`, `appTagline` (the only place in Dart)
- `android/app/src/main/AndroidManifest.xml` → `android:label`
- `ios/Runner/Info.plist` → `CFBundleDisplayName`, `CFBundleName`
- `web/index.html` → `<title>`, `apple-mobile-web-app-title`; `web/manifest.json` → `name`, `short_name`
- `firebase.json` → `auth.providers.googleSignIn.oAuthBrandDisplayName`
- `pubspec.yaml` → `description` (optional); this README title

App ids (do before release; changing them requires re-running `flutterfire configure`):

- Android: `namespace` and `applicationId` in `android/app/build.gradle.kts`,
  and move `android/app/src/main/kotlin/com/resiliencesoft/leads_AI/MainActivity.kt`
  (update its `package` line)
- iOS: `PRODUCT_BUNDLE_IDENTIFIER` in `ios/Runner.xcodeproj/project.pbxproj`
  (Runner + RunnerTests)
- Then: `flutterfire configure --project=<id> --platforms=android,ios,web
  --android-package-name=<pkg> --ios-bundle-id=<bundle>`

Dart package (`lead_intel`) is internal and normally doesn't need to change; if
it must, update `name:` in `pubspec.yaml` and every `package:lead_intel/` import.

Firebase project: `.firebaserc` (`default`), `lib/firebase_options.dart`, the
google-services files. The emulator project id `demo-lead-intel` appears in
`AppConfig.emulatorProjectId`, `.firebaserc`, `scripts/` and `tests/firebase/`.

## Remaining work

- Team invitations and role management without Cloud Functions (or upgrade
  to Blaze and deploy `functions/`)
- Cloud backup of recordings (Firebase Storage, Blaze) and server-side AI
  (Cloud Functions + Secret Manager) so processing continues if the app closes
- Requirements / tasks / documents, notifications (FCM), invitation emails
- Hardening: App Check, Crashlytics, Analytics, server-side full-text search
