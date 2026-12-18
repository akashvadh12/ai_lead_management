/**
 * LangGraph stateful pipeline for Meeting Transcription & Analysis.
 *
 * Graph flow:
 *   START -> preflight -> (no speech -> persist -> END)
 *                      -> transcribe -> (shouldAnalyze ? extract_insights -> verify_and_discover -> (confidence < 80 & pass < 2 ? verify_and_discover : persist) : persist) -> END
 *
 * - Runs `verify_and_refine` (Self-Review / Fact-Check) AND `discover_gaps`
 *   (Gaps, Improvements & Client Q&A) in PARALLEL to save ~3–5s per run.
 * - Quality-Gate Confidence Loop: if self-review confidence < 80 on pass 1,
 *   automatically runs one targeted second refinement pass before saving.
 * - Emits live human-readable stage narration + Langfuse trace & confidence score.
 */
import { Annotation, END, START, StateGraph } from '@langchain/langgraph';
import { z } from 'zod';
import { GEMINI_FAST_MODEL, type CanonicalMeetingLanguage } from '../../../lib/ai/gemini-models.ts';
import type { MeetingAnalysisData, TranscriptData } from '../../../lib/ai/types.ts';
import type { AudioPreFlightDecision } from '../gemini/decisions-core.ts';
import { resolveLanguagePlan } from '../../services/meeting-pipeline.ts';
import { invokeLangChainJson } from './model-runner.ts';
import { generateMeetingInsights, MAX_TRANSCRIPT_CHARS } from './insights-generator.ts';
import { startAiTrace, type AiTraceHandle } from './langfuse.ts';
import { advanceStage, completeStageRun, failStageRun } from './stage-tracker.ts';

const QUALITY_GATE_THRESHOLD = 80;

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
  confidence: z
    .number()
    .min(0)
    .max(100)
    .default(90)
    .describe('Self-review accuracy confidence score from 0 to 100 after refinement'),
  issuesFound: z
    .array(z.string())
    .optional()
    .default([])
    .describe('Brief list of inaccuracies or omissions fixed during review'),
});

const MeetingGraphState = Annotation.Root({
  hasSpeech: Annotation<boolean>,
  complexity: Annotation<'light' | 'standard' | 'dense'>,
  primaryLanguage: Annotation<CanonicalMeetingLanguage>,
  backgroundTargets: Annotation<CanonicalMeetingLanguage[]>,
  transcript: Annotation<TranscriptData | null>,
  analysis: Annotation<MeetingAnalysisData | null>,
  verified: Annotation<boolean>,
  confidence: Annotation<number>,
  verifyPass: Annotation<number>,
  issuesFound: Annotation<string[]>,
});

export interface MeetingGraphDeps {
  meetingId: string;
  requestedPrimary: 'auto' | CanonicalMeetingLanguage;
  requestedExtras: ReadonlyArray<'auto' | CanonicalMeetingLanguage>;
  shouldAnalyze: boolean;
  /** Gemini API key chain for the LangChain Self-Review & Gap Discovery nodes. */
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
    pass?: number,
  ) => Promise<MeetingAnalysisData | { analysis: MeetingAnalysisData; confidence: number; issuesFound?: string[] }>;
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
  model: string | undefined,
  trace: AiTraceHandle,
  pass: number,
  priorIssues: string[],
): Promise<{ analysis: MeetingAnalysisData; confidence: number; issuesFound: string[] }> {
  if (!keys.length) return { analysis: draft, confidence: 85, issuesFound: [] };
  const transcriptExcerpt = (transcript.fullText || '').trim().slice(0, MAX_TRANSCRIPT_CHARS);
  if (!transcriptExcerpt) return { analysis: draft, confidence: 85, issuesFound: [] };

  const priorNote =
    pass > 1 && priorIssues.length
      ? `\n\nPREVIOUS REVIEW FLAGGED THESE ISSUES — RESOLVE EVERY ONE:\n- ${priorIssues.join('\n- ')}`
      : '';

  const { data: patch } = await invokeLangChainJson({
    keys,
    model,
    fallbackModels: [GEMINI_FAST_MODEL],
    temperature: 0.1,
    thinkingLevel: 'minimal',
    attemptTimeoutMs: 25_000,
    trace,
    traceName: `meeting.verify_pass_${pass}`,
    system:
      'You are a strict fact-checking editor reviewing a draft meeting analysis against the raw transcript. ' +
      'Remove any hallucinated claims, fix misattributed speakers or owners, tighten vague action items, ' +
      'and ensure every decision and key point is directly supported by the transcript. ' +
      'Return a realistic confidence score (0-100) and list any issues you fixed. Preserve the original language.',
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
      )}${priorNote}\n\nReturn the verified and refined fields.`,
    schema: VerifiedAnalysisPatchSchema,
  });

  return {
    analysis: {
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
    },
    confidence: Math.round(patch.confidence ?? 90),
    issuesFound: patch.issuesFound ?? [],
  };
}

export async function runMeetingLangGraph(deps: MeetingGraphDeps): Promise<{
  primaryLanguage: CanonicalMeetingLanguage;
  transcript: TranscriptData;
  analysis: MeetingAnalysisData | null;
  backgroundTargets: CanonicalMeetingLanguage[];
  verified: boolean;
  confidence: number;
  verifyPasses: number;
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
          confidence: 100,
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
        nextUp: 'Fact-check accuracy & scan for gaps in parallel',
      });
      const analysis = await deps.analyzeTranscript(state.transcript!, {
        complexity: state.complexity,
        primaryLanguage: state.primaryLanguage,
      });
      return { analysis };
    })
    .addNode('verify_and_discover', async (state) => {
      if (!state.transcript || !state.analysis) return { verified: false };
      const nextPass = state.verifyPass + 1;
      const isRefinementPass = nextPass > 1;

      const isFastEligible =
        state.complexity !== 'dense' && (state.transcript.fullText?.length ?? 0) <= 24_000;
      const reviewModel = isFastEligible ? GEMINI_FAST_MODEL : deps.model;

      advanceStage({
        pipeline: 'meeting',
        entityId: deps.meetingId,
        stageId: 'verify_and_refine',
        headline: isRefinementPass
          ? `Quality gate (${state.confidence}%) — running targeted refinement pass`
          : 'Fact-checking accuracy & scanning for gaps in parallel',
        thinking: isRefinementPass
          ? `Resolving ${state.issuesFound.length || 'flagged'} review items`
          : 'Cross-checking claims while finding missing scope & client questions',
        nextUp: 'Save verified meeting report',
        model: reviewModel,
      });

      const verifyPromise = (async () => {
        if (deps.verifyAnalysis) {
          const out = await deps.verifyAnalysis(state.transcript!, state.analysis!, nextPass);
          if ('analysis' in out && 'confidence' in out) {
            return {
              analysis: out.analysis,
              confidence: out.confidence,
              issuesFound: out.issuesFound ?? [],
            };
          }
          return { analysis: out as MeetingAnalysisData, confidence: 92, issuesFound: [] };
        }
        return defaultVerifyAnalysis(
          state.transcript!,
          state.analysis!,
          deps.geminiKeys ?? [],
          reviewModel,
          trace,
          nextPass,
          state.issuesFound,
        );
      })();

      // Run gap & improvement discovery in parallel on pass 1 (reuse on pass 2).
      const gapsPromise =
        !isRefinementPass && !state.analysis.insights
          ? (deps.discoverGaps
              ? deps.discoverGaps(state.transcript, state.analysis)
              : generateMeetingInsights({
                  transcript: state.transcript,
                  analysis: state.analysis,
                  keys: deps.geminiKeys ?? [],
                  model: reviewModel,
                  thinkingLevel: 'minimal',
                })
            ).catch(() => undefined)
          : Promise.resolve(state.analysis.insights);

      try {
        const [verifiedOut, insights] = await Promise.all([verifyPromise, gapsPromise]);
        const mergedAnalysis: MeetingAnalysisData = insights
          ? { ...verifiedOut.analysis, insights }
          : verifiedOut.analysis;
        trace.score({
          name: `self_review_confidence_pass_${nextPass}`,
          value: Math.max(0, Math.min(1, verifiedOut.confidence / 100)),
          comment: verifiedOut.issuesFound.join('; ') || undefined,
        });
        return {
          analysis: mergedAnalysis,
          verified: true,
          confidence: verifiedOut.confidence,
          verifyPass: nextPass,
          issuesFound: verifiedOut.issuesFound,
        };
      } catch {
        const insights = await gapsPromise;
        return {
          analysis: insights ? { ...state.analysis, insights } : state.analysis,
          verified: false,
          confidence: 80,
          verifyPass: nextPass,
        };
      }
    })
    .addNode('persist', async (state) => {
      const skipped = !state.hasSpeech
        ? ['transcribe', 'extract_insights', 'verify_and_refine']
        : !deps.shouldAnalyze
          ? ['extract_insights', 'verify_and_refine']
          : [];
      advanceStage({
        pipeline: 'meeting',
        entityId: deps.meetingId,
        stageId: 'persist',
        headline: 'Saving verified transcript & meeting report',
        detail: state.verified
          ? `Confidence ${state.confidence}% · writing final results`
          : 'Writing final results and syncing workspace',
        nextUp: 'Ready to view',
        confidence: state.confidence,
        verified: state.verified,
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
    .addEdge('extract_insights', 'verify_and_discover')
    .addConditionalEdges('verify_and_discover', (state) =>
      state.verified && state.confidence < QUALITY_GATE_THRESHOLD && state.verifyPass < 2
        ? 'verify_and_discover'
        : 'persist',
    )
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
      confidence: 100,
      verifyPass: 0,
      issuesFound: [],
    });
    completeStageRun({
      pipeline: 'meeting',
      entityId: deps.meetingId,
      headline: finalState.verified
        ? `Verified meeting report ready (${finalState.confidence}% confidence)`
        : 'Meeting processing complete',
      detail: `${finalState.transcript?.segments?.length ?? 0} transcript segments saved`,
      model: deps.model,
      confidence: finalState.confidence,
      verified: finalState.verified,
    });
    trace.span({
      name: 'meeting.pipeline.completed',
      output: {
        verified: finalState.verified,
        confidence: finalState.confidence,
        verifyPasses: finalState.verifyPass,
      },
    });
    await trace.flush();
    return {
      primaryLanguage: finalState.primaryLanguage,
      transcript: finalState.transcript!,
      analysis: finalState.analysis,
      backgroundTargets: finalState.backgroundTargets,
      verified: finalState.verified,
      confidence: finalState.confidence,
      verifyPasses: finalState.verifyPass,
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
