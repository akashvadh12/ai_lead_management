# Client Ask Cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** One detailed card per client ask, on web and app.
**Architecture:** Pure extraction core with an injected AI call; a service that stores the result on the
latest analysis; two UIs that read `analysis.clientAsks`.
**Tech Stack:** Next.js, TypeScript (`node --test`), Gemini via `callJsonWithFallback`, Flutter.
**Spec:** docs/superpowers/specs/2026-12-14-client-ask-cards-design.md

## Global Constraints
- No Data Connect schema change, no new dependencies.
- Unverified quote => `quote: ''`, `time: ''`.
- Section length 900 s; stale "generating" after 10 minutes.
- Cards never enter client PDFs, emails or public Q&A.

## Review Focus
- Hindi (Devanagari) quotes must still match the transcript.
- Transcript with no timed segments (pasted text) still yields cards.
- One section failing must not lose the others.
- Regenerating cards must not wipe saved Q&A answers.
- A server restart mid-run must not leave "generating" forever.

### Task 1: Extraction core
**Files:** Create `admin_web/src/server/ai/client-asks/core.ts`, `core.test.ts`; types in `admin_web/src/lib/ai/types.ts`.
**Produces:** `ClientAsk`, `ClientAsksData`; `splitSections`, `findQuote`, `runClientAsks({segments, fullText, call}) => {asks, missed}`, `isAsksGenerating(data, now)`.
- [ ] Failing tests: sections split at 900 s; quote match across two segments and in Devanagari; invented quote dropped; no segments; one failed section reported; all failed throws; merge keeps unreferenced asks; merge failure falls back; stale generating.
- [ ] Implement; `npm test` passes. Commit.

### Task 2: Server wiring
**Files:** Create `services/client_asks.service.ts`, route `.../insights/client-asks/route.ts`; modify `meeting_ai.service.ts`, `meeting_chunked.service.ts`, `meeting-graph.ts`, `insights-generator.ts`.
**Produces:** `POST /organizations/{orgId}/meetings/{meetingId}/insights/client-asks` => `{clientAsks}`; `generateAsksAfterAnalysis({organizationId, meetingId, uid, cfg})`.
- [ ] Implement; remove 18,000 limit; `npm run typecheck && npm test`. Commit.

### Task 3: Web
**Files:** Create `features/meetings/ClientAsksSection.tsx`, `AnalysisDetailSections.tsx`; modify `MeetingStudioDrawer.tsx`.
- [ ] Cards, next-steps list, click-to-play, missing sections; `npm run typecheck && npm run lint && npm run build`. Commit.

### Task 4: App
**Files:** Create `meetings/presentation/widgets/meeting_client_asks_card.dart`; modify `meeting_analysis.dart`, `meeting_repository.dart`, `meeting_details_screen.dart`, `meeting_audio_player.dart`; test `test/features/meetings/client_asks_test.dart`.
- [ ] Failing test: `clientAsks` survives `MeetingAnalysis.fromMap/toMap`; card shows title, quote, next steps.
- [ ] Implement; `flutter analyze && flutter test`. Commit.
