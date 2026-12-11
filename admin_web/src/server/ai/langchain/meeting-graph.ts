/**
 * LangGraph stateful pipeline for Meeting Transcription & Analysis.
 *
 * Graph flow:
 *   START -> preflight -> (no speech -> persist -> END)
 *                      -> transcribe -> (shouldAnalyze ? extract_insights -> verify_and_refine : persist) -> persist -> END
 *
 * Every node updates the live `stage-tracker` with human-readable narration
 * ("what it is fetching, what it is doing right now, and what it will do next")
 * so Web and Flutter render a compact, accurate inline stage stepper.
 */
import { Annotation, END, START, StateGraph } from '@langchain/langgraph';
import { z } from 'zod';
import type { CanonicalMeetingLanguage } from '../../../lib/ai/gemini-models.ts';
import type { MeetingAnalysisData, TranscriptData } from '../../../lib/ai/types.ts';
import type { AudioPreFlightDecision } from '../gemini/decisions-core.ts';
import { resolveLanguagePlan } from '../../services/meeting-pipeline.ts';
import { invokeLangChainJson } from './model-runner.ts';
import { generateMeetingInsights } from './insights-generator.ts';
import { startAiTrace } from './langfuse.ts';
import { advanceStage, completeStageRun, failStageRun } from './stage-tracker.ts';

const VerifiedAnalysisPatchSchema = z.object({
  title: z.string().min(1).describe('Concise, accurate meeting title grounded in the transcript'),
  summary: z.string().min(1).describe('Refined executive summary free of hallucinations'),
  keyPoints: z.array(z.string()).describe('Verified key discussion points'),
  decisions: z.array(z.string()).describe('Verified decisions actually agreed upon in the transcript'),
  actionItems: z
    .array(
      z.object({
        task: z.string(),
        owner: z.string().optional().default('Unassigned'),
        dueDate: z.string().optional().default(''),
        priority: z.enum(['low', 'medium', 'high']).optional().default('medium'),
      }),
    )
    .describe('Verified action items with accurate owners from the transcript'),
  pendingQuestions: z.array(z.string()).describe('Open questions still unresolved in the transcript'),
});

const MeetingGraphState = Annotation.Root({
  hasSpeech: Annotation<boolean>,
  complexity: Annotation<'light' | 'standard' | 'dense'>,
  primaryLanguage: Annotation<CanonicalMeetingLanguage>,
  backgroundTargets: Annotation<CanonicalMeetingLanguage[]>,
  transcript: Annotation<TranscriptData | null>,
  analysis: Annotation<MeetingAnalysisData | null>,
  verified: Annotation<boolean>,
});

export interface MeetingGraphDeps {
  meetingId: string;
  requestedPrimary: 'auto' | CanonicalMeetingLanguage;
  requestedExtras: ReadonlyArray<'auto' | CanonicalMeetingLanguage>;
  shouldAnalyze: boolean;
  /** Gemini API key chain for the LangChain Self-Review / Fact-Check node. */
  geminiKeys?: string[];
  model?: string;
  preFlight: () => Promise<AudioPreFlightDecision>;
  transcribePrimary: (language: CanonicalMeetingLanguage) => Promise<TranscriptData>;
  analyzeTranscript: (
    transcript: TranscriptData,
    routing: { complexity: 'light' | 'standard' | 'dense'; primaryLanguage: CanonicalMeetingLanguage },
  ) => Promise<MeetingAnalysisData>;
  /** Optional custom verifier (used in tests or to override default LangChain verifier). */
  verifyAnalysis?: (
    transcript: TranscriptData,
    draft: MeetingAnalysisData,
  ) => Promise<MeetingAnalysisData>;
  /** Optional custom gap/improvement discoverer (used in tests or to override default). */
  discoverGaps?: (
    transcript: TranscriptData,
    analysis: MeetingAnalysisData,
  ) => Promise<MeetingAnalysisData['insights']>;
  saveStage1: (payload: {
    primaryLanguage: CanonicalMeetingLanguage;
    transcript: TranscriptData;
    analysis: MeetingAnalysisData | null;
    backgroundTargets: CanonicalMeetingLanguage[];
  }) => Promise<void>;
}

async function defaultVerifyAnalysis(
  transcript: TranscriptData,
  draft: MeetingAnalysisData,
  keys: string[],
  model?: string,
): Promise<MeetingAnalysisData> {
  if (!keys.length) return draft;
  const transcriptExcerpt = (transcript.fullText || '')
    .trim()
    .slice(0, 18_000);
  if (!transcriptExcerpt) return draft;

  const { data: patch } = await invokeLangChainJson({
    keys,
    model,
    temperature: 0.1,
    system:
      'You are a strict fact-checking editor reviewing a draft meeting analysis against the raw transcript. ' +
      'Remove any hallucinated claims, fix misattributed speakers or owners, tighten vague action items, ' +
      'and ensure every decision and key point is directly supported by the transcript. Preserve the original language.',
    prompt:
      `TRANSCRIPT:\n${transcriptExcerpt}\n\n` +
      `DRAFT ANALYSIS (JSON):\n${JSON.stringify(
        {
          title: draft.title,
          summary: draft.summary,
          keyPoints: draft.keyPoints,
          decisions: draft.decisions,
          actionItems: draft.actionItems,
          pendingQuestions: draft.pendingQuestions,
        },
        null,
        2,
      )}\n\nReturn the verified and refined fields.`,
    schema: VerifiedAnalysisPatchSchema,
  });

  return {
    ...draft,
    title: patch.title || draft.title,
    summary: patch.summary || draft.summary,
    keyPoints: patch.keyPoints?.length ? patch.keyPoints : draft.keyPoints,
    decisions: patch.decisions ?? draft.decisions,
    actionItems: patch.actionItems?.length
      ? patch.actionItems.map((a) => ({
          task: a.task,
          owner: a.owner || 'Unassigned',
          dueDate: a.dueDate || '',
          priority: a.priority ?? 'medium',
        }))
      : draft.actionItems,
    pendingQuestions: patch.pendingQuestions ?? draft.pendingQuestions,
  };
}

export async function runMeetingLangGraph(deps: MeetingGraphDeps): Promise<{
  primaryLanguage: CanonicalMeetingLanguage;
  transcript: TranscriptData;
  analysis: MeetingAnalysisData | null;
  backgroundTargets: CanonicalMeetingLanguage[];
  verified: boolean;
}> {
  const trace = startAiTrace({
    name: 'meeting.langgraph.pipeline',
    entityId: deps.meetingId,
    pipeline: 'meeting',
    metadata: { shouldAnalyze: deps.shouldAnalyze, requestedPrimary: deps.requestedPrimary },
  });

  const graph = new StateGraph(MeetingGraphState)
    .addNode('preflight', async () => {
      advanceStage({
        pipeline: 'meeting',
        entityId: deps.meetingId,
        stageId: 'preflight',
        headline: 'Checking audio quality & detecting spoken language',
        detail: 'Scanning recording for speech activity and language mix',
        nextUp: 'Transcribe meeting audio with speaker labels',
        traceId: trace.traceId,
        traceUrl: trace.traceUrl,
      });
      const pre = await deps.preFlight();
      const { primary, backgroundTargets } = resolveLanguagePlan({
        requestedPrimary: deps.requestedPrimary,
        detectedSpoken: pre.spokenLanguage,
        requestedExtras: deps.requestedExtras,
      });

      if (!pre.hasSpeech) {
        const emptyTx: TranscriptData = {
          language: primary,
          speakers: [],
          segments: [],
          fullText: 'No speech detected.',
        };
        const emptyAnalysis: MeetingAnalysisData | null = deps.shouldAnalyze
          ? {
              title: 'Recording (No Speech Detected)',
              summary: 'No intelligible human speech was detected in this recording.',
              keyPoints: [],
              sentiment: { overall: 'neutral', notes: 'No speech detected.' },
              requirements: [],
              decisions: [],
              actionItems: [],
              pendingQuestions: [],
            }
          : null;
        return {
          hasSpeech: false,
          complexity: pre.complexity,
          primaryLanguage: primary,
          backgroundTargets: [],
          transcript: emptyTx,
          analysis: emptyAnalysis,
          verified: false,
        };
      }

      return {
        hasSpeech: true,
        complexity: pre.complexity,
        primaryLanguage: primary,
        backgroundTargets,
      };
    })
    .addNode('transcribe', async (state) => {
      advanceStage({
        pipeline: 'meeting',
        entityId: deps.meetingId,
        stageId: 'transcribe',
        headline: 'Transcribing meeting audio & identifying speakers',
        detail: `Converting speech to timestamped ${state.primaryLanguage.toUpperCase()} transcript`,
        nextUp: deps.shouldAnalyze
          ? 'Extract summary, decisions, requirements & action items'
          : 'Save transcript to meeting',
      });
      const transcript = await deps.transcribePrimary(state.primaryLanguage);
      return { transcript };
    })
    .addNode('extract_insights', async (state) => {
      const segCount = state.transcript?.segments?.length ?? 0;
      advanceStage({
        pipeline: 'meeting',
        entityId: deps.meetingId,
        stageId: 'extract_insights',
        headline: 'Analyzing transcript for key insights & action items',
        detail: segCount
          ? `Reading ${segCount} transcript segments to extract decisions & tasks`
          : 'Extracting summary, decisions, requirements & action items',
        nextUp: 'Fact-check & refine accuracy against the transcript',
      });
      const analysis = await deps.analyzeTranscript(state.transcript!, {
        complexity: state.complexity,
        primaryLanguage: state.primaryLanguage,
      });
      return { analysis };
    })
    .addNode('verify_and_refine', async (state) => {
      if (!state.transcript || !state.analysis) return { verified: false };
      const itemCount =
        (state.analysis.actionItems?.length ?? 0) + (state.analysis.decisions?.length ?? 0);
      advanceStage({
        pipeline: 'meeting',
        entityId: deps.meetingId,
        stageId: 'verify_and_refine',
        headline: 'Fact-checking insights & refining accuracy',
        detail: itemCount
          ? `Cross-checking ${itemCount} decisions & action items against the transcript`
          : 'Verifying summary and speaker attribution against the transcript',
        nextUp: 'Scan for gaps, improvements & client follow-up questions',
      });
      try {
        const refined = deps.verifyAnalysis
          ? await deps.verifyAnalysis(state.transcript, state.analysis)
          : await defaultVerifyAnalysis(
              state.transcript,
              state.analysis,
              deps.geminiKeys ?? [],
              deps.model,
            );
        return { analysis: refined, verified: true };
      } catch {
        // Non-fatal: keep the draft analysis if the self-review call hits a transient issue.
        return { verified: false };
      }
    })
    .addNode('discover_gaps', async (state) => {
      if (!state.transcript || !state.analysis) return {};
      advanceStage({
        pipeline: 'meeting',
        entityId: deps.meetingId,
        stageId: 'discover_gaps',
        headline: 'Finding gaps, improvements & client follow-up questions',
        detail: 'Scanning transcript & requirements for blind spots and value-add suggestions',
        nextUp: 'Save verified meeting report',
      });
      try {
        const insights = deps.discoverGaps
          ? await deps.discoverGaps(state.transcript, state.analysis)
          : await generateMeetingInsights({
              transcript: state.transcript,
              analysis: state.analysis,
              keys: deps.geminiKeys ?? [],
              model: deps.model,
            });
        return {
          analysis: insights ? { ...state.analysis, insights } : state.analysis,
        };
      } catch {
        return {};
      }
    })
    .addNode('persist', async (state) => {
      const skipped = !state.hasSpeech
        ? ['transcribe', 'extract_insights', 'verify_and_refine', 'discover_gaps']
        : !deps.shouldAnalyze
          ? ['extract_insights', 'verify_and_refine', 'discover_gaps']
          : [];
      advanceStage({
        pipeline: 'meeting',
        entityId: deps.meetingId,
        stageId: 'persist',
        headline: 'Saving verified transcript & meeting report',
        detail: 'Writing final results and syncing workspace',
        nextUp: 'Ready to view',
        skippedStageIds: skipped,
      });
      await deps.saveStage1({
        primaryLanguage: state.primaryLanguage,
        transcript: state.transcript!,
        analysis: state.analysis,
        backgroundTargets: state.backgroundTargets,
      });
      return {};
    })
    .addEdge(START, 'preflight')
    .addConditionalEdges('preflight', (state) => (state.hasSpeech ? 'transcribe' : 'persist'))
    .addConditionalEdges('transcribe', () => (deps.shouldAnalyze ? 'extract_insights' : 'persist'))
    .addEdge('extract_insights', 'verify_and_refine')
    .addEdge('verify_and_refine', 'discover_gaps')
    .addEdge('discover_gaps', 'persist')
    .addEdge('persist', END)
    .compile();

  try {
    const finalState = await graph.invoke({
      hasSpeech: true,
      complexity: 'standard',
      primaryLanguage: 'en',
      backgroundTargets: [],
      transcript: null,
      analysis: null,
      verified: false,
    });
    completeStageRun({
      pipeline: 'meeting',
      entityId: deps.meetingId,
      headline: finalState.verified
        ? 'Verified meeting report ready'
        : 'Meeting processing complete',
      detail: `${finalState.transcript?.segments?.length ?? 0} transcript segments saved`,
      model: deps.model,
    });
    trace.span({ name: 'meeting.pipeline.completed', output: { verified: finalState.verified } });
    await trace.flush();
    return {
      primaryLanguage: finalState.primaryLanguage,
      transcript: finalState.transcript!,
      analysis: finalState.analysis,
      backgroundTargets: finalState.backgroundTargets,
      verified: finalState.verified,
    };
  } catch (err) {
    failStageRun({
      pipeline: 'meeting',
      entityId: deps.meetingId,
      error: err instanceof Error ? err.message : String(err),
    });
    trace.span({
      name: 'meeting.pipeline.failed',
      level: 'ERROR',
      statusMessage: err instanceof Error ? err.message : String(err),
    });
    await trace.flush();
    throw err;
  }
}
