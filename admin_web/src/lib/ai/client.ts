import { apiPost, apiRequest } from '@/lib/api/client';
import type {
  AiProviderKey,
  AiSettingsState,
  MeetingAnalysisData,
  MeetingLanguage,
  TranscriptData,
  TranscriptSegment,
} from './types';

export function transcriptToPromptText(t: TranscriptData): string {
  if (t.segments.length > 0) {
    return t.segments.map((s) => `[${s.start}] ${s.speaker}: ${s.text}`).join('\n');
  }
  return t.fullText;
}

export function buildTranscriptFromText(text: string, language?: string): TranscriptData {
  const clean = text.trim();
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const segments: TranscriptSegment[] = lines.map((line, idx) => ({
    start: `00:${String(Math.min(idx * 10, 59)).padStart(2, '0')}`,
    speaker: 'Transcript',
    text: line.trim(),
  }));
  return {
    language,
    speakers: ['Transcript'],
    segments,
    fullText: clean,
  };
}

export async function fetchProviderModels(opts: {
  candidateApiKey?: string;
}): Promise<string[]> {
  const res = await apiPost<{ models: string[] }>('/ai/models', {
    candidateApiKey: opts.candidateApiKey?.trim() || undefined,
  });
  return res.models;
}

export async function testAiConnection(opts: {
  settings: AiSettingsState;
  candidateApiKey?: string;
}): Promise<string> {
  const res = await apiPost<{ reply: string }>('/ai/analyze', {
    task: 'test',
    model: opts.settings.analysisModel,
    candidateApiKey: opts.candidateApiKey?.trim() || undefined,
  });
  return res.reply;
}

export async function transcribeAudioWithAi(opts: {
  file: File;
  language: MeetingLanguage;
}): Promise<TranscriptData> {
  const form = new FormData();
  form.set('audio', opts.file);
  form.set('language', opts.language);
  const res = await apiRequest<{ transcript: TranscriptData }>('/ai/transcribe', {
    method: 'POST',
    body: form,
  });
  return res.data.transcript;
}

export async function convertTranscriptLanguageWithAi(opts: {
  segments: TranscriptSegment[];
  targetLanguage: Exclude<MeetingLanguage, 'auto'>;
}): Promise<TranscriptSegment[]> {
  const res = await apiPost<{ segments: TranscriptSegment[] }>('/ai/analyze', {
    task: 'convert_transcript',
    segments: opts.segments,
    targetLanguage: opts.targetLanguage,
  });
  return res.segments;
}

export async function analyzeTranscriptWithAi(opts: {
  transcript: TranscriptData;
  language: MeetingLanguage;
  context?: {
    projectName?: string;
    projectDescription?: string;
    leadName?: string;
    existingOverview?: string;
  };
}): Promise<MeetingAnalysisData> {
  const res = await apiPost<{ analysis: MeetingAnalysisData }>('/ai/analyze', {
    task: 'transcribe_text',
    transcriptText: transcriptToPromptText(opts.transcript),
    language: opts.language,
    ...opts.context,
  });
  return res.analysis;
}

export async function generateProjectOverviewWithAi(opts: {
  project: Record<string, unknown>;
  analyses: Array<Record<string, unknown>>;
}): Promise<string> {
  const res = await apiPost<{ overview: string }>('/ai/analyze', {
    task: 'project_overview',
    project: opts.project,
    analyses: opts.analyses,
  });
  return res.overview;
}
