# LangGraph + LangChain AI Pipeline & Live Stage Narration Design

**Date:** 2026-12-11  
**Scope:** `admin_web` (Next.js 15 backend + Web UI) & `flutter_app` (Flutter mobile/desktop UI)  
**Workflows:** Meeting Transcription & Analysis (short + long/chunked) and Project Plan Generation

---

## 1. Goals

1. **Higher AI Accuracy via LangGraph + LangChain**:
   - Orchestrate both **Meeting Analysis** and **Project Plan Generation** as stateful LangGraph (`@langchain/langgraph`) graphs using `@langchain/core` + `@langchain/google-genai` (`ChatGoogleGenerativeAI`) with strict Zod schemas.
   - Add an automatic **Self-Review / Fact-Check node** in both graphs that critiques and refines the draft output against the source transcript / meeting context before saving (catching missed requirements, hallucinated action items, wrong speaker attribution, or inconsistent timelines).
   - Preserve our existing **multi-key Gemini backup & automatic failover** (`resolveGeminiKeyChain` + model fallback) inside a shared LangChain model factory so failover works seamlessly across every graph node.
2. **Real-Time Human-Readable AI Stage Narration (Web & Flutter)**:
   - Track exact, live pipeline state per run (`aiRun` state) with:
     - `pipeline`: `'meeting' | 'plan'`
     - `currentStage`: stage ID (e.g. `'fetch_audio'`, `'preflight'`, `'transcribe'`, `'analyze'`, `'verify'`, `'save'`)
     - `stages`: ordered list of stages with `id`, `label`, `status` (`pending | running | done | skipped | failed`)
     - `headline`: human-readable present-tense action (e.g. *"Checking recording audio & detecting spoken language..."*, *"Transcribing speaker turns from the meeting audio..."*, *"Fact-checking action items & decisions against the transcript..."*)
     - `detail`: what it is fetching/processing right now (e.g. *"Fetching 3 meeting transcripts & project context"*, *"Cross-checking 6 action items and 4 decisions"*)
     - `nextUp`: what it will do next (e.g. *"Next: Extract key points, requirements & action items"*, *"Next: Save verified report"*)
     - `updatedAt`: ISO timestamp
   - Render a **minimal, compact inline stage stepper** on both **Web** and **Flutter** showing:
     - Compact horizontal stage pills/dots with active pulse
     - Live human-readable line: **Now** (`headline` + `detail`) and **Next** (`nextUp`)
     - Smooth optical transition when stages advance, with zero clutter once completed.

---

## 2. Architecture

### 2.1 Packages (`admin_web`)
- `@langchain/langgraph` — `StateGraph`, `Annotation`, `START`, `END`
- `@langchain/core` — `HumanMessage`, `SystemMessage`, structured output / runnable primitives
- `@langchain/google-genai` — `ChatGoogleGenerativeAI`

### 2.2 Shared LangChain Runner with Multi-Key Failover
- New module: `admin_web/src/server/ai/langchain/model-runner.ts`
  - Wraps `ChatGoogleGenerativeAI` with our existing `resolveGeminiKeyChain` and `runWithModelFallback` logic.
  - Supports both structured Zod output (`withStructuredOutput(schema)`) and plain text generation, automatically rotating through backup API keys and fallback models on quota/transient errors.
  - Note: Raw audio file uploads / multimodal transcription continue to use `@google/genai` Files API where needed (wrapped as a LangGraph node), while text analysis, plan section synthesis, and the Self-Review / Fact-Check nodes run through `ChatGoogleGenerativeAI` + Zod structured output.

### 2.3 Live AI Stage Tracker (`ai-stage-tracker.ts`)
- New module: `admin_web/src/server/ai/langchain/stage-tracker.ts`
  - Defines the canonical `AiPipelineStageState` type shared between Meeting and Plan pipelines.
  - Persists live stage snapshots in our existing lightweight progress store (in-memory + Firestore/GCS job state used by `/progress` endpoints, with a fast in-memory live map for short meetings so even 10-second short meetings emit real-time stages to Web and Flutter!).
  - Exposes `aiStage` on both:
    - Meeting progress endpoint (`GET /api/v1/orgs/[orgId]/meetings/[meetingId]/progress`) — now returns `{ job, aiStage, ... }` even for **short meetings** (previously only chunked long meetings returned data).
    - Plan progress endpoint (`GET /api/v1/orgs/[orgId]/projects/[projectId]/plans/[planId]/progress`) — returns `{ job, aiStage, ... }`.

### 2.4 Meeting Analysis LangGraph (`meeting-graph.ts`)
Nodes:
1. `fetch_audio` — *"Fetching meeting audio from secure storage"* → Next: *"Check audio quality & detect language"*
2. `preflight` — *"Inspecting audio & detecting spoken language"* → Next: *"Transcribe meeting audio"* (routes to `save` if no speech detected)
3. `transcribe` — *"Transcribing conversation & identifying speakers"* → Next: *"Extract summary, decisions & action items"*
4. `extract_insights` — *"Analyzing transcript for requirements, decisions & action items"* → Next: *"Fact-check & refine accuracy"*
5. `verify_and_refine` (**Self-Review / Fact-Check**) — *"Fact-checking extracted insights against the transcript"* (runs `ChatGoogleGenerativeAI` with a critic prompt + Zod schema to remove unsupported claims, fix speaker names, and tighten action items) → Next: *"Save verified meeting report"*
6. `persist` — *"Saving verified transcript & analysis"* → Done.

### 2.5 Project Plan LangGraph (`plan-graph.ts`)
Nodes:
1. `gather_context` — *"Fetching project brief & meeting transcripts"* → Next: *"Draft project plan sections"*
2. `draft_sections` — *"Drafting `<Section Name>` (X of Y)"* → Next: *"Draft `<Next Section>`"* / *"Fact-check & align plan"*
3. `verify_and_refine` (**Self-Review / Fact-Check**) — *"Reviewing full plan for consistency, scope gaps & timeline accuracy"* (cross-checks milestones, tech stack, and requirements against the meeting context and refines inconsistencies) → Next: *"Save verified project plan"*
4. `persist` — *"Saving verified project plan"* → Done.

### 2.6 Compact Inline UI (Web & Flutter)
- **Web**: New reusable `admin_web/src/components/ai/AiStageStepper.tsx`
  - Minimal inline strip: compact stage dots/pills (`Fetch → Check → Transcribe → Analyze → Verify → Save`) + single crisp live status line (`Now: <headline>` · `<detail>`) + muted right/sub-line (`Next: <nextUp>`).
  - Embedded in `LongMeetingProgress.tsx` (and rendered for short meetings too when `status` is processing/transcribing/analyzing) and in the Plan detail progress banner.
- **Flutter**: New reusable `flutter_app/lib/shared/widgets/ai_stage_stepper.dart`
  - Matches the exact same compact inline design using `AppPalette` and `Theme.of(context).textTheme` tokens.
  - Embedded in `LongMeetingProgressCard` (for both short and long meetings) and `PlanProgressCard`.

---

## 3. Verification Plan
- Unit tests (`node --experimental-strip-types --test`) for:
  - `stage-tracker.ts` (stage transitions, human-readable narration, cleanup)
  - `meeting-graph.ts` (happy path with `verify_and_refine`, no-speech early exit, error state)
  - `plan-graph.ts` (section drafting + `verify_and_refine` refinement pass)
- `npm run typecheck`, `npm test`, `npm run build` in `admin_web`.
- `flutter analyze` in `flutter_app`.
