/**
 * Converters from today's PDF content (lib/pdf/meeting.ts, lib/pdf/plan.ts) into page
 * documents, with client/team filtering and stable AI keys (pure).
 *
 * Keys come from an English, untranslated build of the same sections, so they do not change
 * with the document language or with the position of an item in its list:
 * `meeting.requirements:<hash of the English item text>`.
 */

import type { PdfSection } from '../pdf/document.ts';
import { pdfFileName } from '../pdf/document.ts';
import { pdfLabels, type DocLanguage, type PdfLabels } from '../pdf/labels.ts';
import { buildMeetingPdfSections, type MeetingPdfAnalysis, type MeetingPdfInput } from '../pdf/meeting.ts';
import { buildPlanPdfSections } from '../pdf/plan.ts';
import { translatorFrom, type Tr } from '../pdf/translate.ts';
import type { ProjectPlanData } from '../plans/types.ts';
import { layoutPageDoc, type ContentBlock, type ContentSection, type LayoutOptions } from './layout.ts';
import type { DocAudience, DocScopeKind, PageDoc } from './types.ts';
import { hashText, normalizeForKey } from './units.ts';

/** Meeting sections only the team version shows (same as Flutter's ExportVersion.client). */
export const TEAM_ONLY_MEETING_SECTIONS = ['keyPoints', 'objectives', 'tech', 'integrations', 'design', 'risks', 'dependencies', 'scope', 'transcript'] as const;

/** Parses "• " / "- " lines into bullets and other lines into paragraphs (like blockHtml). */
export function parseSectionText(text: string): Array<Omit<ContentBlock, 'aiKey'>> {
  const out: Array<Omit<ContentBlock, 'aiKey'>> = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('• ') || line.startsWith('- ')) out.push({ kind: 'bullet', text: line.slice(2).trim() });
    else out.push({ kind: 'paragraph', text: line });
  }
  return out;
}

/**
 * Turns display sections into content sections with stable item keys taken from the
 * matching [keySections] (same builder, English, untranslated).
 */
export function sectionsToContent(
  scope: DocScopeKind,
  display: ReadonlyArray<PdfSection>,
  keySections: ReadonlyArray<PdfSection>,
  nonAi: ReadonlyArray<string> = [],
): ContentSection[] {
  const keyById = new Map(keySections.map((s) => [s.id, parseSectionText(s.text)]));
  return display.map((section) => {
    const key = `${scope}.${section.id}`;
    const blocks = parseSectionText(section.text);
    const source = keyById.get(section.id);
    const aligned = source && source.length === blocks.length;
    const seen = new Map<string, number>();
    const ai = !nonAi.includes(section.id);
    return {
      key,
      title: section.title,
      ai,
      transcript: section.id === 'transcript',
      blocks: blocks.map((b, i) => {
        if (!ai) return b;
        let itemKey = aligned ? `${key}:${hashText(normalizeForKey(source[i]!.text))}` : `${key}:i${i}`;
        const n = (seen.get(itemKey) ?? 0) + 1;
        seen.set(itemKey, n);
        if (n > 1) itemKey = `${itemKey}~${n}`;
        return { ...b, aiKey: itemKey };
      }),
    };
  });
}

/** The analysis as the client version sees it: confirmed requirements only, no budget or status. */
export function clientMeetingAnalysis(a: MeetingPdfAnalysis | null | undefined): MeetingPdfAnalysis {
  const src = a ?? {};
  const reqs = Array.isArray(src.requirements) ? src.requirements : [];
  return {
    ...src,
    requirements: reqs
      .filter((r) => r && typeof r === 'object' && String((r as Record<string, unknown>).status ?? '') === 'confirmed')
      .map((r) => {
        const { status: _s, priority: _p, ...rest } = r as Record<string, unknown>;
        return rest;
      }),
    budget: null,
  };
}

/** Meeting sections for one audience (client mirrors Flutter's ExportVersion.client). */
export function buildMeetingAudienceSections(
  input: MeetingPdfInput,
  labels: PdfLabels,
  language: DocLanguage,
  audience: DocAudience,
  tr: Tr,
): PdfSection[] {
  if (audience === 'team') return buildMeetingPdfSections(input, labels, language, tr);
  const sections = buildMeetingPdfSections({ ...input, analysis: clientMeetingAnalysis(input.analysis), transcriptText: '' }, labels, language, tr);
  const rename: Record<string, string> = { requirements: labels.agreedRequirements, timeline: labels.timeline, questions: labels.nextSteps };
  return sections
    .filter((s) => !(TEAM_ONLY_MEETING_SECTIONS as readonly string[]).includes(s.id))
    .map((s) => (rename[s.id] ? { ...s, title: rename[s.id]! } : s));
}

export interface MeetingDocInput {
  id: string;
  meetingId: string;
  /** Meeting docs are per meeting; project docs reuse the same converter with scope "project". */
  scope?: 'meeting' | 'project';
  scopeId?: string;
  audience: DocAudience;
  language: DocLanguage;
  brand: string;
  title: string;
  subtitle?: string;
  content: MeetingPdfInput;
  /** Translations by id (see lib/pdf/translate.ts); omitted for English. */
  translations?: Record<string, string> | null;
  now?: string;
}

export function meetingPageDoc(input: MeetingDocInput, opts: LayoutOptions = {}): PageDoc {
  const labels = pdfLabels(input.language);
  const scope = input.scope ?? 'meeting';
  const display = buildMeetingAudienceSections(input.content, labels, input.language, input.audience, translatorFrom(input.translations));
  const keys = buildMeetingAudienceSections(input.content, pdfLabels('en'), 'en', input.audience, translatorFrom(null));
  const footerLabel = input.audience === 'client' ? labels.preparedForClient : labels.internalTeam;
  return layoutPageDoc(
    {
      brand: input.brand,
      title: input.title,
      subtitle: input.subtitle,
      footer: `${footerLabel} · ${input.brand}`,
      sections: sectionsToContent(scope, display, keys, ['transcript']),
    },
    {
      id: input.id,
      fileTitle: pdfFileName(input.title, `${input.audience}_${input.language}`).replace(/\.pdf$/, ''),
      scope: { kind: scope, id: input.scopeId ?? input.meetingId },
      audience: input.audience,
      language: input.language,
      generator: 'meeting@1',
      now: input.now,
    },
    opts,
  );
}

export interface PlanDocInput {
  id: string;
  planId: string;
  audience: DocAudience;
  language: DocLanguage;
  brand: string;
  /** Plan title (already translated when needed). */
  title: string;
  subtitle?: string;
  projectName?: string;
  version: number;
  plan: ProjectPlanData;
  translations?: Record<string, string> | null;
  now?: string;
}

export function planPageDoc(input: PlanDocInput, opts: LayoutOptions = {}): PageDoc {
  const labels = pdfLabels(input.language);
  const display = buildPlanPdfSections(input.plan, labels, translatorFrom(input.translations));
  const keys = buildPlanPdfSections(input.plan, pdfLabels('en'), translatorFrom(null));
  return layoutPageDoc(
    {
      brand: input.brand,
      title: input.title,
      subtitle: input.subtitle,
      footer: `${labels.plan} · ${input.brand}`,
      sections: sectionsToContent('plan', display, keys),
    },
    {
      id: input.id,
      fileTitle: pdfFileName(`${input.projectName ?? input.title} ${labels.plan} v${input.version}`, input.language).replace(/\.pdf$/, ''),
      scope: { kind: 'plan', id: input.planId },
      audience: input.audience,
      language: input.language,
      generator: 'plan@1',
      now: input.now,
    },
    opts,
  );
}
