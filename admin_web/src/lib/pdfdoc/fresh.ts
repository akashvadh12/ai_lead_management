/**
 * Fresh generated content for an existing document, from the latest meeting / project data
 * (pure apart from the injected translator). Used by AI sync on the server; the editor's
 * "Edit PDF" creation uses the same inputs so the first sync sees no spurious changes.
 *
 * Translated documents keep a translation memory (`meta.translationMemory`, keyed by the hash
 * of the English source text): unchanged English text reuses its earlier translation, so a
 * re-translation never makes untouched content look changed, and only new text is sent to
 * the model.
 */

import { pdfLabels, normalizeDocLanguage, type DocLanguage } from '../pdf/labels.ts';
import type { MeetingPdfInput } from '../pdf/meeting.ts';
import { collectTexts } from '../pdf/translate.ts';
import { buildMeetingAudienceSections, buildProjectPdfContent, meetingDocContent, projectDocContent, type ProjectContentInput } from './convert.ts';
import type { DocContent } from './layout.ts';
import type { PageDoc } from './types.ts';
import { hashText } from './units.ts';

/** The part of a meeting (session) a document needs. */
export interface MeetingSource {
  id: string;
  title: string;
  createdAt: string;
  summary?: string;
  analysis: Record<string, unknown> | null;
  transcript?: { language?: string; fullText: string } | null;
  transcripts?: Partial<Record<string, { language?: string; fullText: string }>> | null;
}

/** The part of a project a document needs. */
export interface ProjectSource {
  id: string;
  name: string;
  leadName?: string;
  description?: string;
  timeline?: string;
  budget?: number | null;
  currency?: string;
  overview?: string;
}

export type Translator = (texts: Record<string, string>, target: DocLanguage) => Promise<Record<string, string>>;

/** Date shown for a meeting in project documents (same on server and browser: India time). */
export function docDateLabel(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(d);
}

/** A meeting's PDF content: the analysis plus the transcript in (or closest to) [language]. */
export function meetingInputFor(language: DocLanguage, m: Pick<MeetingSource, 'analysis' | 'summary' | 'transcript' | 'transcripts'>): MeetingPdfInput {
  const exact = m.transcripts?.[language];
  const transcript = exact ?? m.transcript ?? null;
  return {
    analysis: (m.analysis ?? null) as MeetingPdfInput['analysis'],
    summary: m.summary,
    transcriptText: transcript?.fullText ?? '',
    transcriptLanguage: exact ? language : normalizeDocLanguage(transcript?.language),
  };
}

export function projectContentInput(language: DocLanguage, project: ProjectSource, meetings: ReadonlyArray<MeetingSource>): ProjectContentInput {
  return {
    projectName: project.name,
    order: 'newest',
    overview: {
      clientName: project.leadName,
      description: project.description,
      timeline: project.timeline,
      budget: project.budget ?? null,
      currency: project.currency,
      internalOverview: project.overview,
    },
    meetings: meetings.map((m) => ({ meetingId: m.id, title: m.title, dateLabel: docDateLabel(m.createdAt), createdAt: m.createdAt, content: meetingInputFor(language, m) })),
  };
}

/** Translation memory entries (hash of source → translation) for [texts] translated as [translations]. */
export function translationMemoryOf(texts: Record<string, string>, translations: Record<string, string> | null | undefined): Record<string, string> {
  const mem: Record<string, string> = {};
  for (const [id, src] of Object.entries(texts)) {
    const t = translations?.[id];
    if (typeof t === 'string' && t.trim()) mem[hashText(src)] = t;
  }
  return mem;
}

/**
 * Translations for [texts] using [memory] first and [translate] for the rest. Returns the
 * id → translation map and the memory pruned to what this content uses.
 */
export async function translateWithMemory(
  texts: Record<string, string>,
  target: DocLanguage,
  memory: Record<string, string> | undefined,
  translate: Translator | undefined,
): Promise<{ translations: Record<string, string>; memory: Record<string, string> }> {
  const known = memory ?? {};
  const missing: Record<string, string> = {};
  for (const [id, src] of Object.entries(texts)) if (!known[hashText(src)]) missing[id] = src;
  let fresh: Record<string, string> = {};
  if (Object.keys(missing).length) {
    if (!translate) throw new Error('A translation is needed to sync this document.');
    fresh = await translate(missing, target);
  }
  const used: Record<string, string> = {};
  const translations: Record<string, string> = {};
  for (const [id, src] of Object.entries(texts)) {
    const h = hashText(src);
    const t = known[h] ?? (typeof fresh[id] === 'string' && fresh[id]!.trim() ? fresh[id]! : undefined);
    if (t) {
      used[h] = t;
      translations[id] = t;
    }
  }
  return { translations, memory: used };
}

export interface FreshSources {
  brand: string;
  meeting?: MeetingSource | null;
  project?: ProjectSource | null;
  /** Project meetings (any order; documents show them newest first). */
  meetings?: ReadonlyArray<MeetingSource>;
}

/**
 * Generated content for [doc]'s scope, audience and language from the latest data, plus the
 * translation memory to store. Plans are versioned (a new plan is a new document), so they
 * have no fresh content.
 */
export async function freshContentFor(doc: PageDoc, src: FreshSources, translate?: Translator): Promise<{ content: DocContent; translationMemory?: Record<string, string> } | null> {
  const language = doc.language;
  const labels = pdfLabels(language);
  const needsTranslation = language !== 'en';
  if (doc.scope.kind === 'meeting') {
    const m = src.meeting;
    if (!m) return null;
    const content = meetingInputFor(language, m);
    let translations: Record<string, string> | null = null;
    let memory: Record<string, string> | undefined;
    if (needsTranslation) {
      const { texts } = collectTexts((tr) => buildMeetingAudienceSections(content, labels, language, doc.audience, tr));
      ({ translations, memory } = await translateWithMemory(texts, language, doc.meta?.translationMemory, translate));
    }
    return {
      content: meetingDocContent({ id: doc.id, meetingId: m.id, audience: doc.audience, language, brand: src.brand, title: doc.title, content, translations }),
      ...(memory ? { translationMemory: memory } : {}),
    };
  }
  if (doc.scope.kind === 'project') {
    if (!src.project) return null;
    const input = projectContentInput(language, src.project, src.meetings ?? []);
    let translations: Record<string, string> | null = null;
    let memory: Record<string, string> | undefined;
    if (needsTranslation) {
      const { texts } = collectTexts((tr) => buildProjectPdfContent(input, labels, language, doc.audience, tr));
      ({ translations, memory } = await translateWithMemory(texts, language, doc.meta?.translationMemory, translate));
    }
    return {
      content: projectDocContent({ ...input, id: doc.id, projectId: src.project.id, audience: doc.audience, language, brand: src.brand, translations }),
      ...(memory ? { translationMemory: memory } : {}),
    };
  }
  return null;
}
