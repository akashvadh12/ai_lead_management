import {
  normalizeLanguageKey,
  type CanonicalMeetingLanguage,
} from '../../lib/ai/gemini-models.ts';
import { formatTranscriptFullText, type SpeakerMap } from '../../lib/speakers.ts';
import type { MeetingAnalysisData, TranscriptData, TranscriptSegment } from '../../lib/ai/types.ts';
import type { AudioPreFlightDecision } from '../ai/gemini/decisions-core.ts';

export interface TranscriptBgMeta {
  pendingLanguages: CanonicalMeetingLanguage[];
  errors?: Record<string, string>;
  startedAt: string;
}

export function attachBgMeta<T extends Record<string, unknown>>(
  transcript: T,
  meta: TranscriptBgMeta,
): T & { _bg?: TranscriptBgMeta } {
  if (!meta.pendingLanguages.length && (!meta.errors || !Object.keys(meta.errors).length)) {
    const { _bg: _ignored, ...clean } = transcript as T & { _bg?: unknown };
    return clean as T;
  }
  return { ...transcript, _bg: meta };
}

export function resolveLanguagePlan(opts: {
  requestedPrimary: 'auto' | CanonicalMeetingLanguage;
  detectedSpoken?: CanonicalMeetingLanguage;
  requestedExtras?: ReadonlyArray<'auto' | CanonicalMeetingLanguage>;
}): { primary: CanonicalMeetingLanguage; backgroundTargets: CanonicalMeetingLanguage[] } {
  const primary: CanonicalMeetingLanguage =
    opts.requestedPrimary === 'auto'
      ? (opts.detectedSpoken ?? 'en')
      : normalizeLanguageKey(opts.requestedPrimary);

  const seen = new Set<CanonicalMeetingLanguage>();
  const backgroundTargets: CanonicalMeetingLanguage[] = [];
  for (const raw of opts.requestedExtras ?? []) {
    if (raw === 'auto') continue;
    const lang = normalizeLanguageKey(raw);
    if (lang !== primary && !seen.has(lang)) {
      seen.add(lang);
      backgroundTargets.push(lang);
    }
  }
  return { primary, backgroundTargets };
}

export async function runStage1Pipeline(opts: {
  requestedPrimary: 'auto' | CanonicalMeetingLanguage;
  requestedExtras: ReadonlyArray<'auto' | CanonicalMeetingLanguage>;
  shouldAnalyze: boolean;
  preFlight: () => Promise<AudioPreFlightDecision>;
  transcribePrimary: (language: CanonicalMeetingLanguage) => Promise<TranscriptData>;
  analyzeTranscript: (
    transcript: TranscriptData,
    routing: { complexity: 'light' | 'standard' | 'dense'; primaryLanguage: CanonicalMeetingLanguage },
  ) => Promise<MeetingAnalysisData>;
  saveStage1: (payload: {
    primaryLanguage: CanonicalMeetingLanguage;
    transcript: TranscriptData;
    analysis: MeetingAnalysisData | null;
    backgroundTargets: CanonicalMeetingLanguage[];
  }) => Promise<void>;
  scheduleBackground: (task: () => Promise<void>) => void;
  backgroundTaskFactory?: (payload: {
    primaryLanguage: CanonicalMeetingLanguage;
    transcript: TranscriptData;
    backgroundTargets: CanonicalMeetingLanguage[];
  }) => () => Promise<void>;
}): Promise<{
  primaryLanguage: CanonicalMeetingLanguage;
  transcript: TranscriptData;
  analysis: MeetingAnalysisData | null;
  backgroundTargets: CanonicalMeetingLanguage[];
}> {
  const pre = await opts.preFlight();
  const { primary, backgroundTargets } = resolveLanguagePlan({
    requestedPrimary: opts.requestedPrimary,
    detectedSpoken: pre.spokenLanguage,
    requestedExtras: opts.requestedExtras,
  });

  if (!pre.hasSpeech) {
    const emptyTx: TranscriptData = {
      language: primary,
      speakers: [],
      segments: [],
      fullText: 'No speech detected.',
    };
    const emptyAnalysis: MeetingAnalysisData | null = opts.shouldAnalyze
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

    await opts.saveStage1({
      primaryLanguage: primary,
      transcript: emptyTx,
      analysis: emptyAnalysis,
      backgroundTargets: [],
    });
    return {
      primaryLanguage: primary,
      transcript: emptyTx,
      analysis: emptyAnalysis,
      backgroundTargets: [],
    };
  }

  const transcript = await opts.transcribePrimary(primary);
  const analysis = opts.shouldAnalyze
    ? await opts.analyzeTranscript(transcript, {
        complexity: pre.complexity,
        primaryLanguage: primary,
      })
    : null;

  await opts.saveStage1({
    primaryLanguage: primary,
    transcript,
    analysis,
    backgroundTargets,
  });

  if (opts.backgroundTaskFactory) {
    opts.scheduleBackground(
      opts.backgroundTaskFactory({
        primaryLanguage: primary,
        transcript,
        backgroundTargets,
      }),
    );
  } else {
    opts.scheduleBackground(async () => undefined);
  }

  return {
    primaryLanguage: primary,
    transcript,
    analysis,
    backgroundTargets,
  };
}

export async function runBackgroundTranslations(opts: {
  primaryLanguage: CanonicalMeetingLanguage;
  primaryTranscript: TranscriptData;
  targets: ReadonlyArray<CanonicalMeetingLanguage>;
  convertLanguage: (segments: TranscriptSegment[], target: CanonicalMeetingLanguage) => Promise<TranscriptSegment[]>;
  upsertLanguageRow: (language: CanonicalMeetingLanguage, transcript: TranscriptData) => Promise<void>;
  updatePrimaryBgMeta: (meta: TranscriptBgMeta) => Promise<void>;
  syncArchive: () => Promise<void>;
  onLanguageCompleted?: (language: CanonicalMeetingLanguage) => Promise<void> | void;
  onBackgroundSettled?: () => Promise<void> | void;
}): Promise<void> {
  const startedAt = new Date().toISOString();
  const errors: Record<string, string> = {};

  if (opts.targets.length > 0 && opts.primaryTranscript.segments?.length > 0) {
    await Promise.allSettled(
      opts.targets.map(async (target) => {
        try {
          const segments = await opts.convertLanguage(opts.primaryTranscript.segments, target);
          const speakerMap = opts.primaryTranscript.speakerMap;
          const translated: TranscriptData = {
            language: target,
            speakers: opts.primaryTranscript.speakers,
            segments,
            ...(speakerMap ? { speakerMap } : {}),
            fullText: formatTranscriptFullText(segments, speakerMap as SpeakerMap | undefined),
          };
          await opts.upsertLanguageRow(target, translated);
          await opts.onLanguageCompleted?.(target);
        } catch (err) {
          errors[target] = err instanceof Error ? err.message.slice(0, 300) : 'Translation failed.';
        }
      }),
    );
  }

  try {
    await opts.updatePrimaryBgMeta({
      pendingLanguages: [],
      ...(Object.keys(errors).length ? { errors } : {}),
      startedAt,
    });
    await opts.onBackgroundSettled?.();
  } catch {
    // Non-fatal: stale guard expires pending flags cleanly if DB write fails.
  }

  try {
    await opts.syncArchive();
  } catch {
    // Archive sync is best-effort background storage mirroring.
  }
}
