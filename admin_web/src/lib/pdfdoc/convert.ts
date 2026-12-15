/**
 * Converters from today's PDF content (lib/pdf/meeting.ts, lib/pdf/plan.ts) into page
 * documents, with client/team filtering and stable AI keys (pure).
 *
 * Item keys use the analysis' stable item ids (lib/ai/item-ids.ts) when present:
 * `meeting.requirements:req_1a2b3c4d`, so a reworded item keeps its key. Older analyses fall
 * back to a hash of the English, untranslated item text, which does not change with the
 * document language or the item's position: `meeting.requirements:<hash>`.
 */

import type { PdfSection } from '../pdf/document.ts';
import { pdfFileName } from '../pdf/document.ts';
import { pdfLabels, type DocLanguage, type PdfLabels } from '../pdf/labels.ts';
import { buildMeetingPdfSections, type MeetingPdfAnalysis, type MeetingPdfInput } from '../pdf/meeting.ts';
import { buildPlanPdfSections } from '../pdf/plan.ts';
import { translatorFrom, type Tr } from '../pdf/translate.ts';
import type { ProjectPlanData } from '../plans/types.ts';
import { layoutPageDoc, type ContentBlock, type ContentSection, type DocContent, type LayoutOptions } from './layout.ts';
import type { DocAudience, DocScopeKind, PageDoc } from './types.ts';
import { withTranscripts } from './transcripts.ts';
import { hashText, normalizeForKey } from './units.ts';

/** Meeting sections only the team version shows (same as Flutter's ExportVersion.client). The transcript is not one of them: it is offered on every version, but only switched on at export. */
export const TEAM_ONLY_MEETING_SECTIONS = ['keyPoints', 'objectives', 'tech', 'integrations', 'design', 'gaps', 'risks', 'dependencies', 'scope'] as const;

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
  /** Key prefix: the scope kind, or e.g. `project.m.<meetingId>` inside a project document. */
  scope: DocScopeKind | string,
  display: ReadonlyArray<PdfSection>,
  keySections: ReadonlyArray<PdfSection>,
  nonAi: ReadonlyArray<string> = [],
  /** Stable item ids per section id, aligned with the section's items. */
  itemIds: Readonly<Record<string, string[]>> = {},
): ContentSection[] {
  const keyById = new Map(keySections.map((s) => [s.id, parseSectionText(s.text)]));
  return display.map((section) => {
    const key = `${scope}.${section.id}`;
    const blocks = parseSectionText(section.text);
    const source = keyById.get(section.id);
    const aligned = source && source.length === blocks.length;
    const ids = itemIds[section.id];
    const useIds = !!ids && ids.length === blocks.length && ids.every(Boolean);
    const seen = new Map<string, number>();
    const ai = !nonAi.includes(section.id);
    return {
      key,
      title: section.title,
      ai,
      transcript: section.id === 'transcript',
      blocks: blocks.map((b, i) => {
        if (!ai) return b;
        let itemKey = useIds ? `${key}:${ids[i]}` : aligned ? `${key}:${hashText(normalizeForKey(source[i]!.text))}` : `${key}:i${i}`;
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
  const reqIds = src.itemIds?.requirements;
  const kept = reqs
    .map((r, i) => ({ r, id: reqIds?.[i] ?? '' }))
    .filter(({ r }) => r && typeof r === 'object' && String((r as Record<string, unknown>).status ?? '') === 'confirmed');
  return {
    ...src,
    requirements: kept.map(({ r }) => {
      const { status: _s, priority: _p, ...rest } = r as Record<string, unknown>;
      return rest;
    }),
    ...(src.itemIds ? { itemIds: { ...src.itemIds, requirements: kept.map((k) => k.id) } } : {}),
    budget: null,
  };
}

/** Analysis list behind each meeting section that has one item per list entry. */
const SECTION_LISTS: Record<string, string> = {
  keyPoints: 'keyPoints',
  objectives: 'clientObjectives',
  decisions: 'decisions',
  requirements: 'requirements',
  tech: 'technologyStack',
  integrations: 'integrations',
  design: 'designPreferences',
  deliverables: 'deliverables',
  actions: 'actionItems',
  questions: 'pendingQuestions',
  risks: 'risks',
  dependencies: 'dependencies',
  scope: 'scopeChanges',
};

/**
 * Stable item ids per meeting section id, aligned with the section's bullets as
 * buildMeetingPdfSections writes them (empty strings are skipped like the builder does).
 */
export function meetingSectionItemIds(analysis: MeetingPdfAnalysis | null | undefined, audience: DocAudience): Record<string, string[]> {
  const a = audience === 'client' ? clientMeetingAnalysis(analysis) : (analysis ?? {});
  const ids = a.itemIds;
  if (!ids) return {};
  const out: Record<string, string[]> = {};
  for (const [sectionId, field] of Object.entries(SECTION_LISTS)) {
    const list = (a as Record<string, unknown>)[field];
    const fieldIds = ids[field];
    if (!Array.isArray(list) || !fieldIds) continue;
    out[sectionId] = list.flatMap((item, i) => {
      if (typeof item === 'string') return item.trim() ? [fieldIds[i] ?? ''] : [];
      return item && typeof item === 'object' ? [fieldIds[i] ?? ''] : [];
    });
  }
  return out;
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
  const sections = buildMeetingPdfSections({ ...input, analysis: clientMeetingAnalysis(input.analysis) }, labels, language, tr);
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
  /** Show the transcript section. Off by default: it stays in the document, switched off, until someone opts in at export. */
  showTranscripts?: boolean;
}

/** The generated content of a meeting document (also what AI sync compares against). */
export function meetingDocContent(input: MeetingDocInput): DocContent {
  const labels = pdfLabels(input.language);
  const scope = input.scope ?? 'meeting';
  const display = buildMeetingAudienceSections(input.content, labels, input.language, input.audience, translatorFrom(input.translations));
  const keys = buildMeetingAudienceSections(input.content, pdfLabels('en'), 'en', input.audience, translatorFrom(null));
  const footerLabel = input.audience === 'client' ? labels.preparedForClient : labels.internalTeam;
  return {
    brand: input.brand,
    title: input.title,
    subtitle: input.subtitle,
    footer: `${footerLabel} · ${input.brand}`,
    sections: sectionsToContent(scope, display, keys, ['transcript'], meetingSectionItemIds(input.content.analysis, input.audience)),
  };
}

export function meetingPageDoc(input: MeetingDocInput, opts: LayoutOptions = {}): PageDoc {
  const scope = input.scope ?? 'meeting';
  const doc = layoutPageDoc(
    meetingDocContent(input),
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
  return withTranscripts(doc, input.showTranscripts === true, { measurer: opts.measurer });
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

// ---------------------------------------------------------------------------------------------
// Project documents: every meeting of a project in one document.

/** One meeting of a project document. */
export interface ProjectMeetingInput {
  meetingId: string;
  title: string;
  /** Display date (already formatted for the reader). */
  dateLabel?: string;
  /** ISO time, used for ordering. */
  createdAt?: string;
  content: MeetingPdfInput;
}

/** Project facts shown in the overview. Budget and the AI overview are team-only. */
export interface ProjectOverviewInput {
  clientName?: string;
  description?: string;
  timeline?: string;
  budget?: number | null;
  currency?: string;
  /** The project's AI overview (internal notes; team version only). */
  internalOverview?: string;
}

export type ProjectMeetingOrder = 'newest' | 'oldest';

export interface ProjectContentInput {
  projectName: string;
  overview: ProjectOverviewInput;
  meetings: ProjectMeetingInput[];
  /** Same order as the project page (newest first) unless told otherwise. */
  order?: ProjectMeetingOrder;
}

export interface ProjectPart {
  meetingId: string;
  title: string;
  subtitle: string;
  sections: PdfSection[];
}

export interface ProjectPdfContent {
  overview: PdfSection[];
  parts: ProjectPart[];
}

/** Meetings in document order; meetings without a date keep their relative order at the end. */
export function orderProjectMeetings<T extends { createdAt?: string }>(meetings: ReadonlyArray<T>, order: ProjectMeetingOrder = 'newest'): T[] {
  const time = (m: T) => {
    const t = m.createdAt ? Date.parse(m.createdAt) : NaN;
    return Number.isFinite(t) ? t : null;
  };
  return meetings
    .map((m, i) => ({ m, i, t: time(m) }))
    .sort((a, b) => {
      if (a.t === null || b.t === null) return a.t === null && b.t === null ? a.i - b.i : a.t === null ? 1 : -1;
      return order === 'newest' ? b.t - a.t || a.i - b.i : a.t - b.t || a.i - b.i;
    })
    .map((x) => x.m);
}

/** Markdown-ish AI text to plain lines: headings lose their `#`, list markers become "• ". */
function plainLines(text: string): string {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.replace(/^#{1,6}\s+/, '').replace(/^[-*]\s+/, '• ').replace(/\*\*(.+?)\*\*/g, '$1'))
    .join('\n');
}

const withPrefix = (tr: Tr, prefix: string): Tr => (id, text) => tr(`${prefix}${id}`, text);

/**
 * Sections of a project document for one audience: a project overview, then one part per
 * meeting with that meeting's sections (client-safe filtering applies per meeting).
 * Translation ids are prefixed per meeting (`m.<meetingId>.…`) so meetings never collide.
 */
export function buildProjectPdfContent(input: ProjectContentInput, labels: PdfLabels, language: DocLanguage, audience: DocAudience, tr: Tr): ProjectPdfContent {
  const meetings = orderProjectMeetings(input.meetings, input.order ?? 'newest');
  const parts: ProjectPart[] = [];
  for (const m of meetings) {
    const mtr = withPrefix(tr, `m.${m.meetingId}.`);
    const sections = buildMeetingAudienceSections(m.content, labels, language, audience, mtr);
    if (!sections.length) continue;
    parts.push({ meetingId: m.meetingId, title: mtr('title', m.title.trim() || labels.meetings), subtitle: m.dateLabel ?? '', sections });
  }

  const o = input.overview;
  const facts: string[] = [];
  if (o.clientName?.trim()) facts.push(`${labels.client}: ${o.clientName.trim()}`);
  facts.push(`${labels.meetings}: ${parts.length}`);
  const dated = parts.map((p) => p.subtitle).filter(Boolean);
  if (dated.length > 1) {
    const [first, last] = (input.order ?? 'newest') === 'newest' ? [dated[dated.length - 1], dated[0]] : [dated[0], dated[dated.length - 1]];
    facts.push(`${labels.period}: ${first} – ${last}`);
  } else if (dated.length === 1) facts.push(`${labels.date}: ${dated[0]}`);
  if (o.timeline?.trim()) facts.push(`${labels.timeline}: ${tr('p.timeline', o.timeline.trim())}`);
  if (audience === 'team' && o.budget != null && Number.isFinite(o.budget)) facts.push(`${labels.budget}: ${`${o.currency ?? ''} ${o.budget}`.trim()}`);
  const description = o.description?.trim() ? tr('p.description', o.description.trim()) : '';
  const overview: PdfSection[] = [
    { id: 'overview', title: labels.projectOverview, text: [description, ...facts.map((f) => `• ${f}`)].filter(Boolean).join('\n') },
  ];
  if (audience === 'team' && o.internalOverview?.trim()) {
    overview.push({ id: 'internal', title: labels.internalOverview, text: tr('p.internal', plainLines(o.internalOverview)) });
  }
  return { overview: overview.filter((s) => s.text.trim()), parts };
}

export interface ProjectDocInput extends ProjectContentInput {
  id: string;
  projectId: string;
  audience: DocAudience;
  language: DocLanguage;
  brand: string;
  translations?: Record<string, string> | null;
  now?: string;
  /** Show every meeting's transcript. Off by default (see MeetingDocInput). */
  showTranscripts?: boolean;
}

/** Content sections (with stable keys) of a project document. Exported for tests. */
export function projectContentSections(input: ProjectDocInput): ContentSection[] {
  const labels = pdfLabels(input.language);
  const display = buildProjectPdfContent(input, labels, input.language, input.audience, translatorFrom(input.translations));
  const keys = buildProjectPdfContent(input, pdfLabels('en'), 'en', input.audience, translatorFrom(null));
  const keyParts = new Map(keys.parts.map((p) => [p.meetingId, p.sections]));
  const analyses = new Map(input.meetings.map((m) => [m.meetingId, m.content.analysis]));
  return [
    ...sectionsToContent('project', display.overview, keys.overview),
    ...display.parts.flatMap((part) => [
      { key: `project.m.${part.meetingId}`, title: part.title, blocks: [], ai: false, part: { subtitle: part.subtitle } } satisfies ContentSection,
      ...sectionsToContent(`project.m.${part.meetingId}`, part.sections, keyParts.get(part.meetingId) ?? [], ['transcript'], meetingSectionItemIds(analyses.get(part.meetingId), input.audience)),
    ]),
  ];
}

/** The generated content of a project document (also what AI sync compares against). */
export function projectDocContent(input: ProjectDocInput): DocContent {
  const labels = pdfLabels(input.language);
  const sections = projectContentSections(input);
  const parts = sections.filter((s) => s.part).length;
  const footerLabel = input.audience === 'client' ? labels.preparedForClient : labels.internalTeam;
  return {
    brand: input.brand,
    title: input.projectName,
    subtitle: [labels.projectReport, input.overview.clientName?.trim(), `${parts} ${labels.meetings.toLowerCase()}`].filter(Boolean).join(' · '),
    footer: `${footerLabel} · ${input.brand}`,
    sections,
  };
}

export function projectPageDoc(input: ProjectDocInput, opts: LayoutOptions = {}): PageDoc {
  const labels = pdfLabels(input.language);
  const doc = layoutPageDoc(
    projectDocContent(input),
    {
      id: input.id,
      fileTitle: pdfFileName(`${input.projectName} ${labels.projectReport}`, `${input.audience}_${input.language}`).replace(/\.pdf$/, ''),
      scope: { kind: 'project', id: input.projectId },
      audience: input.audience,
      language: input.language,
      generator: 'project@1',
      now: input.now,
    },
    opts,
  );
  return withTranscripts(doc, input.showTranscripts === true, { measurer: opts.measurer });
}
