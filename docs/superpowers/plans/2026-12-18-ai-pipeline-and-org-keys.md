# AI Pipeline Speed, Timeouts & Org-Level Keys Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix slow/stalled meeting transcription & analysis, share Gemini BYOK keys across organization members (with Hostinger env backup), and surface `/transcribe` errors immediately in Flutter.

**Architecture:** Extract pure org-key-pool merging and LangChain runner failover/timeout logic so unit tests verify every rule without network/DB I/O, wire org-scoped key resolution into `ai.service.ts` and all AI service callers, tune timeouts and fast-model routing in the meeting pipeline, and fix Flutter's premature `markProcessing` and 4xx error swallowing.

**Tech Stack:** TypeScript (`node --test`, Next.js 16), `@google/genai`, `@langchain/google-genai`, `@langchain/langgraph`, Flutter/Dart (`flutter test`).

**Spec:** `docs/superpowers/specs/2026-12-18-ai-pipeline-and-org-keys-design.md`

## Global Constraints
- Never hardcode any Gemini API key in source code; `process.env.GEMINI_API_KEY` is backup-only after BYOK keys.
- No Data Connect schema migration; reuse `UserSecretKey` and `OrganizationMember` / `Organization`.
- Keep changes surgical and preserve existing comments/tests.

## Review Focus
- Member with no personal key in an org where the owner added a key: `resolveServerAiConfigForUser` and `getAiSettingsMasked` must both resolve the owner's key and return `configured: true`.
- Member clicks Remove or Reorder when viewing org-shared keys: personal keys mutate cleanly; org-inherited keys from teammates are never corrupted or deleted by another member.
- `invokeLangChainJson` hanging on a stalled HTTP socket: timeout triggers cleanly at `attemptTimeoutMs` and fails over to next model/key with `maxRetries: 0`.
- `transcribeBufferServer` on 5-min audio (>15s): does not abort at 15s and does not poison `gemini-3.5-flash-lite` overload cache.
- Flutter `/transcribe` returns HTTP 400 (e.g. missing key): surfaces error immediately instead of polling for 10 minutes.

---

### Task 1: Pure Org Key Pool & Masked Settings Alignment
**Files:**
- Create: `admin_web/src/server/ai/org-keys.ts`
- Test: `admin_web/src/server/ai/org-keys.test.ts`
- Modify: `admin_web/src/server/ai/mask.ts`
- Modify: `admin_web/src/server/ai/mask.test.ts`

- [ ] **Step 1:** Write failing unit tests in `org-keys.test.ts` and `mask.test.ts` covering:
  - Priority order: caller keys -> org owner keys -> other active org members -> env backup keys.
  - Deduplication preserving first owner attribution in `keyOwners`.
  - Masked settings with `personal` vs `organization` vs `server` sources (`personalKeyCount`, `sharedKeyCount`, `keySources`).
- [ ] **Step 2:** Run `npm test` on those files to confirm RED.
- [ ] **Step 3:** Implement `mergeOrgGeminiKeys` in `admin_web/src/server/ai/org-keys.ts` and extend `buildMaskedAiSettings` in `admin_web/src/server/ai/mask.ts`.
- [ ] **Step 4:** Run tests to confirm GREEN.

### Task 2: Wire Org-Level Key Resolution into `ai.service.ts`, Callers & `AiSettingsPage.tsx`
**Files:**
- Modify: `admin_web/src/server/services/ai.service.ts`
- Modify: `admin_web/src/server/ai/provider.ts` (keyOwners usage attribution)
- Modify: `admin_web/src/server/services/meeting_ai.service.ts`
- Modify: `admin_web/src/server/services/meeting_chunked.service.ts`
- Modify: `admin_web/src/server/services/meeting_insights.service.ts`
- Modify: `admin_web/src/server/services/client_asks.service.ts`
- Modify: `admin_web/src/server/services/plan.service.ts`
- Modify: `admin_web/src/server/services/plan_progressive.service.ts`
- Modify: `admin_web/src/server/services/document_assistant.service.ts`
- Modify: `admin_web/src/server/services/pdf_document.service.ts`
- Modify: `admin_web/src/lib/ai/settings.ts`
- Modify: `admin_web/src/features/ai/AiSettingsPage.tsx`

- [ ] **Step 1:** Update `resolveServerAiConfigForUser(uid, { candidateApiKey, model, organizationId })` and `getAiSettingsMasked(ctx)` to load active org members' Gemini keys and merge via `mergeOrgGeminiKeys`, plus notify active org members on key changes.
- [ ] **Step 2:** Pass `organizationId` from all org-scoped services and attribute key usage via `keyOwners`.
- [ ] **Step 3:** Update `AiSettingsPage.tsx` and `settings.ts` to show `Personal` vs `Org shared` badges and protect non-personal keys from personal remove/drag-reorder.
- [ ] **Step 4:** Run `npm run typecheck && npm test`.

### Task 3: Fix LangChain Runner Timeouts/Retries/Thinking & Meeting Pipeline Speed
**Files:**
- Modify: `admin_web/src/server/ai/langchain/model-runner.ts`
- Modify: `admin_web/src/server/ai/langchain/langchain-pipeline.test.ts`
- Modify: `admin_web/src/server/ai/provider.ts`
- Modify: `admin_web/src/server/ai/langchain/meeting-graph.ts`
- Modify: `admin_web/src/server/ai/langchain/insights-generator.ts`
- Modify: `admin_web/src/server/services/meeting_ai.service.ts`

- [ ] **Step 1:** Write failing unit tests in `langchain-pipeline.test.ts` for `invokeLangChainJson` timeout/abort failover, `geminiAcceptsTemperature` guard, `maxRetries: 0`, and fast-model routing in `runMeetingLangGraph`.
- [ ] **Step 2:** Run test to confirm RED.
- [ ] **Step 3:** Update `model-runner.ts` (timeout + `Promise.race`, `maxRetries: 0`, `geminiAcceptsTemperature`, `thinkingConfig`, quota/overload health tracking), `provider.ts` (`attemptTimeoutMs: 120_000` on `transcribeBufferServer`, `45_000` on `analyzeTranscriptServer`), `meeting-graph.ts` & `insights-generator.ts` (fast model + minimal thinking for light/standard transcripts), and `meeting_ai.service.ts` (pass `fastModel` / raise fast-path threshold to `24_000` chars).
- [ ] **Step 4:** Run `npm run typecheck && npm test` to confirm GREEN.

### Task 4: Fix Flutter Transcription Status & Error Handling
**Files:**
- Modify: `flutter_app/lib/features/meetings/presentation/meeting_details_screen.dart`
- Modify: `flutter_app/lib/features/meetings/data/meeting_processor.dart`
- Test: `flutter_app/test/features/meetings/meeting_processor_test.dart` (or existing test directory)

- [ ] **Step 1:** Write failing Flutter unit test reproducing 400 error on `/transcribe` not getting swallowed into `_waitForMeetingReady`.
- [ ] **Step 2:** Run `flutter test` on that file to confirm RED.
- [ ] **Step 3:** Update `meeting_details_screen.dart` (remove premature `markProcessing` before `/transcribe`) and `meeting_processor.dart` (rethrow 4xx `AppException` immediately).
- [ ] **Step 4:** Run `flutter analyze && flutter test` to confirm GREEN.

### Task 5: Full Verification & Hostinger Packaging
- [ ] Run `cd admin_web && npm run typecheck && npm run lint && npm test && npm run build`
- [ ] Run `cd flutter_app && flutter analyze && flutter test`
- [ ] Check if Hostinger deploy can be run cleanly (or provide exact packaged `build/admin_web-hostinger.zip` + env instructions for `GEMINI_API_KEY` backup).
