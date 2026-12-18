/**
 * LangChain generator & normalizer for Meeting Gaps, Improvement Suggestions,
 * and Client Follow-Up Questions.
 */
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { GEMINI_FAST_MODEL, type GeminiThinkingLevel } from '../../../lib/ai/gemini-models.ts';
import type {
  MeetingAnalysisData,
  MeetingInsightsData,
  MeetingInsightsPdfOptions,
  TranscriptData,
} from '../../../lib/ai/types.ts';
import { invokeLangChainJson } from './model-runner.ts';

/** About 7 hours of speech: the whole meeting, with a guard against runaway input. */
export const MAX_TRANSCRIPT_CHARS = 400_000;

export const DEFAULT_INSIGHTS_PDF_OPTIONS: MeetingInsightsPdfOptions = {
  includeGaps: true,
  includeImprovements: true,
  includeUnansweredQuestions: true,
  includeAnsweredQa: true,
};

export const GeneratedInsightsSchema = z.object({
  gaps: z
    .array(
      z.object({
        title: z.string().min(1).describe('Short title of the missing requirement, ambiguity, or blind spot'),
        detail: z.string().min(1).describe('Why this gap matters and what information is missing'),
        severity: z.enum(['high', 'medium', 'low']).default('medium'),
      }),
    )
    .max(10)
    .describe('Missing details, unclear scope, or blind spots not resolved in the meeting'),
  improvements: z
    .array(
      z.object({
        title: z.string().min(1).describe('Proactive product, UX, or technical improvement suggestion'),
        detail: z.string().min(1).describe('Concrete description of the improvement we can propose to the client'),
        impact: z.string().optional().default('').describe('Expected client value or impact'),
      }),
    )
    .max(8)
    .describe('High-value suggestions and improvements we can pitch to the client'),
  followUpQuestions: z
    .array(
      z.object({
        question: z.string().min(1).describe('Polite, clear, client-ready question to ask the client'),
        reason: z.string().optional().default('').describe('Why asking this question clarifies scope or improves delivery'),
        category: z.string().optional().default('Scope').describe('Category such as Scope, Timeline, Budget, Design, Tech, Access'),
      }),
    )
    .max(12)
    .describe('Targeted follow-up questions to ask the client directly or via shareable Q&A link'),
});

export function normalizeMeetingInsights(raw: unknown): MeetingInsightsData {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const pdfRaw =
    src.pdfOptions && typeof src.pdfOptions === 'object'
      ? (src.pdfOptions as Record<string, unknown>)
      : {};

  const gaps = Array.isArray(src.gaps)
    ? src.gaps
        .filter((g): g is Record<string, unknown> => Boolean(g && typeof g === 'object'))
        .map((g) => ({
          id: typeof g.id === 'string' && g.id.trim() ? g.id.trim() : `gap_${randomUUID().slice(0, 8)}`,
          title: String(g.title ?? '').trim(),
          detail: String(g.detail ?? '').trim(),
          severity: (['high', 'medium', 'low'].includes(String(g.severity))
            ? String(g.severity)
            : 'medium') as 'high' | 'medium' | 'low',
          includeInPdf: g.includeInPdf !== false,
        }))
        .filter((g) => g.title.length > 0)
    : [];

  const improvements = Array.isArray(src.improvements)
    ? src.improvements
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
        .map((x) => ({
          id: typeof x.id === 'string' && x.id.trim() ? x.id.trim() : `imp_${randomUUID().slice(0, 8)}`,
          title: String(x.title ?? '').trim(),
          detail: String(x.detail ?? '').trim(),
          impact: String(x.impact ?? '').trim(),
          includeInPdf: x.includeInPdf !== false,
        }))
        .filter((x) => x.title.length > 0)
    : [];

  const followUpQuestions = Array.isArray(src.followUpQuestions)
    ? src.followUpQuestions
        .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
        .map((q) => ({
          id: typeof q.id === 'string' && q.id.trim() ? q.id.trim() : `qa_${randomUUID().slice(0, 8)}`,
          question: String(q.question ?? '').trim(),
          reason: String(q.reason ?? '').trim(),
          category: String(q.category ?? 'Scope').trim() || 'Scope',
          answer: String(q.answer ?? '').trim(),
          remarks: String(q.remarks ?? '').trim(),
          answeredBy: (q.answeredBy === 'client'
            ? 'client'
            : q.answeredBy === 'team'
              ? 'team'
              : undefined) as 'team' | 'client' | undefined,
          answeredAt: typeof q.answeredAt === 'string' ? q.answeredAt : undefined,
          includeInPdf: q.includeInPdf !== false,
        }))
        .filter((q) => q.question.length > 0)
    : [];

  return {
    gaps,
    improvements,
    followUpQuestions,
    clientExtraRemarks: typeof src.clientExtraRemarks === 'string' ? src.clientExtraRemarks : '',
    pdfOptions: {
      includeGaps: pdfRaw.includeGaps !== false,
      includeImprovements: pdfRaw.includeImprovements !== false,
      includeUnansweredQuestions: pdfRaw.includeUnansweredQuestions !== false,
      includeAnsweredQa: pdfRaw.includeAnsweredQa !== false,
    },
    qaShareToken: typeof src.qaShareToken === 'string' ? src.qaShareToken : undefined,
    generatedAt: typeof src.generatedAt === 'string' ? src.generatedAt : new Date().toISOString(),
  };
}

export async function generateMeetingInsights(opts: {
  transcript: TranscriptData;
  analysis: MeetingAnalysisData;
  keys: string[];
  model?: string;
  thinkingLevel?: GeminiThinkingLevel;
  attemptTimeoutMs?: number;
}): Promise<MeetingInsightsData> {
  const transcriptText = (opts.transcript.fullText || '').trim().slice(0, MAX_TRANSCRIPT_CHARS);
  if (!opts.keys.length || !transcriptText) {
    return normalizeMeetingInsights({});
  }

  const { data } = await invokeLangChainJson({
    keys: opts.keys,
    model: opts.model,
    fallbackModels: [GEMINI_FAST_MODEL],
    temperature: 0.25,
    thinkingLevel: opts.thinkingLevel ?? 'minimal',
    attemptTimeoutMs: opts.attemptTimeoutMs ?? 25_000,
    system:
      'You are a senior product strategist & technical consultant reviewing a client discovery/project meeting transcript and its analysis. ' +
      'Identify (1) concrete GAPS / missing details (budget, deadlines, user roles, integrations, security/compliance, acceptance criteria, hosting, etc.), ' +
      '(2) proactive IMPROVEMENT SUGGESTIONS we can propose to the client to make their product stronger, and ' +
      '(3) clear, polite, client-ready FOLLOW-UP QUESTIONS we should ask the client next. ' +
      'Be specific to the actual conversation — never output generic filler. Match the language of the analysis.',
    prompt:
      `TRANSCRIPT:\n${transcriptText}\n\n` +
      `ANALYSIS SUMMARY:\n${JSON.stringify(
        {
          title: opts.analysis.title,
          summary: opts.analysis.summary,
          requirements: opts.analysis.requirements,
          decisions: opts.analysis.decisions,
          pendingQuestions: opts.analysis.pendingQuestions,
          timeline: opts.analysis.timeline,
          budget: opts.analysis.budget,
        },
        null,
        2,
      )}\n\nReturn structured gaps, improvements, and followUpQuestions.`,
    schema: GeneratedInsightsSchema,
  });

  return normalizeMeetingInsights({
    ...data,
    pdfOptions: DEFAULT_INSIGHTS_PDF_OPTIONS,
    generatedAt: new Date().toISOString(),
  });
}
