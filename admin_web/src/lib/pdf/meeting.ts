/** Builds the sections of a meeting PDF in a chosen language (pure). */

import type { PdfSection } from './document.ts';
import { enumLabel, languageName, type DocLanguage, type PdfLabels } from './labels.ts';
import type { Tr } from './translate.ts';

export interface MeetingPdfAnalysis {
  summary?: unknown;
  keyPoints?: unknown;
  clientObjectives?: unknown;
  decisions?: unknown;
  requirements?: unknown;
  technologyStack?: unknown;
  integrations?: unknown;
  designPreferences?: unknown;
  deliverables?: unknown;
  timeline?: { notes?: string; deadline?: string } | null;
  budget?: { discussed?: boolean; amount?: number | null; currency?: string; notes?: string } | null;
  actionItems?: unknown;
  pendingQuestions?: unknown;
  risks?: unknown;
  dependencies?: unknown;
  scopeChanges?: unknown;
  /** Stable list item ids (lib/ai/item-ids.ts). */
  itemIds?: Partial<Record<string, string[]>>;
}

function strings(v: unknown): string[] {
  return Array.isArray(v) ? v.map((x) => String(x ?? '').trim()).filter(Boolean) : [];
}

function records(v: unknown): Array<Record<string, unknown>> {
  return Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : [];
}

function bullets(items: string[]): string {
  return items.filter((s) => s.trim()).map((s) => `• ${s.trim()}`).join('\n');
}

export interface MeetingPdfInput {
  analysis: MeetingPdfAnalysis | null | undefined;
  /** Fallback summary when there is no analysis. */
  summary?: string;
  transcriptText?: string;
  /** Language the transcript text is actually in. */
  transcriptLanguage?: DocLanguage;
}

/**
 * Sections for the PDF. Free text passes through `tr` (translation); headings, labels and
 * enum values come from `labels`. Empty sections are left out.
 */
export function buildMeetingPdfSections(
  input: MeetingPdfInput,
  labels: PdfLabels,
  docLanguage: DocLanguage,
  tr: Tr,
): PdfSection[] {
  const a = input.analysis ?? {};
  const list = (key: string, items: unknown) => strings(items).map((s, i) => tr(`${key}.${i}`, s));

  const reqs = records(a.requirements).map((r, i) => {
    const title = tr(`req.${i}.t`, String(r.title ?? '').trim());
    const desc = tr(`req.${i}.d`, String(r.description ?? '').trim());
    const status = String(r.status ?? '').trim();
    const priority = String(r.priority ?? '').trim();
    const meta = [status ? enumLabel(status, labels) : '', priority ? `${enumLabel(priority, labels).toLowerCase()} ${labels.priority}` : '']
      .filter(Boolean)
      .join(', ');
    return `${title}${desc ? ` — ${desc}` : ''}${meta ? ` (${meta})` : ''}`;
  });
  const actions = records(a.actionItems).map((x, i) => {
    const task = tr(`act.${i}`, String(x.task ?? '').trim());
    const owner = String(x.owner ?? '').trim();
    const due = String(x.dueDate ?? '').trim();
    return `${task}${owner ? ` — ${owner}` : ''}${due ? ` (${labels.due} ${due})` : ''}`;
  });
  const timeline: string[] = [];
  const deadline = String(a.timeline?.deadline ?? '').trim();
  if (deadline) timeline.push(`${labels.deadline}: ${tr('timeline.deadline', deadline)}`);
  const tNotes = String(a.timeline?.notes ?? '').trim();
  if (tNotes) timeline.push(tr('timeline.notes', tNotes));
  if (a.budget?.discussed) {
    const amount = a.budget.amount != null ? `${a.budget.currency ?? ''} ${a.budget.amount}`.trim() : '';
    const note = String(a.budget.notes ?? '').trim();
    const parts = [amount, note ? tr('budget.notes', note) : ''].filter(Boolean).join(' — ');
    if (parts) timeline.push(`${labels.budget}: ${parts}`);
  }

  const transcriptLang = input.transcriptLanguage ?? docLanguage;
  const sections: PdfSection[] = [
    { id: 'summary', title: labels.summary, text: tr('summary', String(a.summary ?? input.summary ?? '').trim()) },
    { id: 'keyPoints', title: labels.keyPoints, text: bullets(list('kp', a.keyPoints)) },
    { id: 'objectives', title: labels.objectives, text: bullets(list('obj', a.clientObjectives)) },
    { id: 'decisions', title: labels.decisions, text: bullets(list('dec', a.decisions)) },
    { id: 'requirements', title: labels.requirements, text: bullets(reqs) },
    { id: 'tech', title: labels.tech, text: bullets(list('tech', a.technologyStack)) },
    { id: 'integrations', title: labels.integrations, text: bullets(list('int', a.integrations)) },
    { id: 'design', title: labels.design, text: bullets(list('des', a.designPreferences)) },
    { id: 'deliverables', title: labels.deliverables, text: bullets(list('del', a.deliverables)) },
    { id: 'timeline', title: labels.timelineBudget, text: bullets(timeline) },
    { id: 'actions', title: labels.actions, text: bullets(actions) },
    { id: 'questions', title: labels.openQuestions, text: bullets(list('q', a.pendingQuestions)) },
    { id: 'risks', title: labels.risks, text: bullets(list('risk', a.risks)) },
    { id: 'dependencies', title: labels.dependencies, text: bullets(list('dep', a.dependencies)) },
    { id: 'scope', title: labels.scopeChanges, text: bullets(list('scope', a.scopeChanges)) },
    {
      id: 'transcript',
      title: `${labels.transcript} (${languageName(transcriptLang, labels)})`,
      text: (input.transcriptText ?? '').trim(),
    },
  ];
  return sections.filter((s) => s.text.trim());
}
