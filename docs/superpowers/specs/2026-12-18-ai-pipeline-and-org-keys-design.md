# Design: Org-Level Gemini Keys, Pipeline Timeouts, Speedups & Flutter Error Handling

**Date:** 2026-12-18  
**Scope:** `admin_web` (server AI key resolution, Gemini/LangChain pipeline, AI Settings UI) and `flutter_app` (meeting transcription error/status handling).

## 1. Root Causes Addressed
1. **Per-user-only Gemini keys:** `resolveServerAiConfigForUser` and `getAiSettingsMasked` only checked the caller's own `userSecretKeys` row plus `process.env.GEMINI_API_KEY`. Team members without personal keys failed immediately when Hostinger had no `GEMINI_API_KEY`, and AI Settings showed "Setup required" even when the org owner had keys configured.
2. **Audio transcription aborted at 15s:** `transcribeBufferServer` omitted `attemptTimeoutMs`, inheriting `hasFallback ? 15_000 : 90_000`. A 5-minute audio clip normally takes ~15-35s, causing two 15s aborts, 5-minute overload cooldowns on `gemini-3.5-flash-lite`, and ~115s total latency.
3. **LangChain `verify_and_refine` & `discover_gaps` stalls:** `invokeLangChainJson` used `ChatGoogleGenerativeAI` with no request timeout, default `maxRetries = 6`, unconditional `temperature` (deprecated on Gemini 3.6+), no `thinkingConfig`, and heavy default analysis models even for short/standard meetings.
4. **Flutter swallowed `/transcribe` errors for 10 minutes:** `meeting_details_screen.dart` called `repo.markProcessing` before `POST /transcribe`, so `meeting_processor.dart` saw `status == processing` in its `catch` block, suppressed 4xx/5xx errors, and polled for 10 minutes until timeout.

## 2. Design

### A. Org-Level Shared BYOK Keys + Env Backup (`admin_web`)
- **Storage:** Keep existing `UserSecretKey` table (`[userUid, provider]`) — zero Data Connect schema migration required.
- **Resolution order (`resolveOrgGeminiKeyPool`):**
  1. Explicit `candidateApiKey` override (when testing a draft key).
  2. Caller's own BYOK keys (`uid`).
  3. Active organization owner's BYOK keys (if caller != owner).
  4. Other active organization members' BYOK keys (sorted deterministically: admins/managers before other members, then earlier `joinedAt`).
  5. Server backup from `process.env.GEMINI_API_KEY` (`envGeminiKeys()`), always last and never hardcoded in source.
- **Org lookup:** Use explicit `organizationId` from org-scoped services (`meeting_ai`, `meeting_chunked`, `meeting_insights`, `client_asks`, `plan`, `plan_progressive`, `document_assistant`, `pdf_document`) or fall back to `userProfile.activeOrganizationId` / first active membership.
- **AI Settings alignment (`getAiSettingsMasked`):**
  - Merge personal keys + org-shared keys (when BYOK keys exist, env backup is not needed in the BYOK list; when no personal or org BYOK keys exist, fall back to `GEMINI_API_KEY` env if configured).
  - Return `personalKeyCount` and `sharedKeyCount` + `keySources` (`'personal' | 'organization' | 'server'`) alongside existing `configured`, `masked`, `maskedList`, `keyCount`, `keyUsage` so both existing Flutter clients and the web UI immediately show `"Connected"` / `"API key configured"`.
  - When a user adds, removes, promotes, reorders, or deletes personal keys, notify all active org member UIDs via `scheduleRealtimeSignal` on `profile`.
  - In `AiSettingsPage.tsx`, display `"Personal"` vs `"Org shared"` badges cleanly; allow remove/drag-reorder on personal keys, and prevent out-of-range actions on org-inherited keys.
- **Usage attribution:** Track `keyOwners` (`key -> ownerUid`) in `ResolvedAiExecutionConfig` so `recordAiKeyUsage` attributes rate limits / usage to the key's actual owner.

### B. Pipeline Timeout & Speed Fixes (`admin_web`)
- `transcribeBufferServer`: pass `attemptTimeoutMs: 120_000` (sufficient for single-chunk recordings up to 12 min) and `maxOutputTokens: 65_536`.
- `analyzeTranscriptServer`: pass `attemptTimeoutMs: 45_000`.
- `invokeLangChainJson` (`model-runner.ts`):
  - Add `attemptTimeoutMs` (default `25_000`) enforced with `AbortSignal.timeout` + a `Promise.race` guard, and set `maxRetries: 0` so failover across keys/models happens immediately without 6x hidden LangChain backoff.
  - Guard `temperature` with `geminiAcceptsTemperature(modelName)`.
  - Pass `thinkingConfig` (`thinkingLevel: 'LOW' | ...` / `thinkingBudget: 0` when `'minimal'`) when `geminiSupportsThinkingConfig(modelName)`.
  - Reuse `isQuotaLimited` / `markQuotaLimited` / `markModelOverloaded` / `isTransientModelOverload` so overloaded models are skipped immediately.
- `runMeetingLangGraph` (`meeting-graph.ts`) & `meeting_ai.service.ts`:
  - Route `light` and `standard` transcripts (`<= 24_000` chars) to `GEMINI_FAST_MODEL` (`gemini-3.5-flash-lite`) with `thinkingLevel: 'minimal'` for `extract_insights`, `verify_and_refine`, and `discover_gaps` (which run in parallel during `verify_and_discover`).
  - Keep `cfg.analysisModel` for `dense` or long (`> 24_000` chars) meetings.

### C. Flutter Error & Status Handling (`flutter_app`)
- Remove premature `repo.markProcessing(...)` before `processor.transcribeMeeting(...)` in `meeting_details_screen.dart` (the server transitions status to `transcribing` atomically once accepted).
- In `meeting_processor.dart`:
  - Rethrow 4xx `AppException` (`statusCode >= 400 && statusCode < 500`) immediately instead of checking `getMeeting` and entering `_waitForMeetingReady`.
  - When recovering from 5xx / network timeout, only enter `_waitForMeetingReady` if `latest.status == MeetingStatus.processing`.
