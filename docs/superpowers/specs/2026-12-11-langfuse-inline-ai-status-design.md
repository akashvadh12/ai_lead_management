# Langfuse Observability & Compact Single-Line Inline AI Status Design

**Date:** 2026-12-11  
**Scope:** `admin_web` (Langfuse + LangChain/LangGraph telemetry, compact single-line Web UI) & `flutter_app` (compact single-line Flutter UI)

---

## 1. Goals

1. **Langfuse Tracing Across All LangChain / LangGraph Runs**:
   - Wire `langfuse` + `langfuse-langchain` (`CallbackHandler`) into `model-runner.ts` (`invokeLangChainJson`) and our LangGraph pipelines (`meeting-graph.ts`, `plan-graph.ts`, `meeting_insights.service.ts`).
   - Gracefully no-op when `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` are not configured so local dev and tests never fail.
   - Flush traces cleanly at pipeline completion so Next.js serverless routes never drop spans.
   - Expose `traceId` and optional `traceUrl` on `AiPipelineStageState` (`stage-tracker.ts`).

2. **Compact Single-Line Inline AI Status Everywhere AI Is Working**:
   - Redesign `AiStageStepper.tsx` (Web) and `ai_stage_stepper.dart` (Flutter) into a **sleek single-line inline strip**:
     - Compact progress dots + active stage pill (`[Verify]`) + live human-readable action/thinking (`Fact-checking action items against transcript…`) + `→ Next: ...` + optional `Trace ↗` link when Langfuse is active.
   - Show this single-line inline bar in **every place where AI runs**:
     - **Web**: `LongMeetingProgress.tsx`, `PlanProgress.tsx`, `MeetingInsightsPanel.tsx`
     - **Flutter**: `long_meeting_progress.dart`, `plan_progress_card.dart`, `meeting_insights_card.dart`

---

## 2. Verification Plan
- Unit tests in `langchain-pipeline.test.ts` for `langfuse.ts` (disabled fallback + trace metadata) and `stage-tracker.ts` (`traceId` / `thinking` fields).
- `npm run typecheck && npm test` in `admin_web`.
- `flutter analyze` in `flutter_app`.
