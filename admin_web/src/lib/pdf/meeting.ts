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
  insights?: {
    gaps?: unknown;
    improvements?: unknown;
    followUpQuestions?: unknown;
    clientExtraRemarks?: string;
    pdfOptions?: {
      includeGaps?: boolean;
      includeImprovements?: boolean;
      includeUnansweredQuestions?: boolean;
      includeAnsweredQa?: boolean;
    };
  } | null;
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

/** [input] without its transcript unless [include] is true: a transcript is only ever printed when asked for. */
export function withTranscriptChoice(input: MeetingPdfInput, include?: boolean): MeetingPdfInput {
  return include === true ? input : { ...input, transcriptText: '' };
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

  const ins = a.insights ?? null;
  const pdfOpts = {
    includeGaps: ins?.pdfOptions?.includeGaps !== false,
    includeImprovements: ins?.pdfOptions?.includeImprovements !== false,
    includeUnansweredQuestions: ins?.pdfOptions?.includeUnansweredQuestions !== false,
    includeAnsweredQa: ins?.pdfOptions?.includeAnsweredQa !== false,
  };

  const gapLines =
    ins && pdfOpts.includeGaps
      ? records(ins.gaps)
          .filter((g) => g.includeInPdf !== false)
          .map((g, i) => {
            const title = tr(`ins.gap.${i}.t`, String(g.title ?? '').trim());
            const detail = tr(`ins.gap.${i}.d`, String(g.detail ?? '').trim());
            const sev = String(g.severity ?? '').trim();
            return `${title}${detail ? ` — ${detail}` : ''}${sev ? ` (${enumLabel(sev, labels)})` : ''}`;
          })
          .filter(Boolean)
      : [];

  const improvementLines =
    ins && pdfOpts.includeImprovements
      ? records(ins.improvements)
          .filter((x) => x.includeInPdf !== false)
          .map((x, i) => {
            const title = tr(`ins.imp.${i}.t`, String(x.title ?? '').trim());
            const detail = tr(`ins.imp.${i}.d`, String(x.detail ?? '').trim());
            const impact = tr(`ins.imp.${i}.i`, String(x.impact ?? '').trim());
            return `${title}${detail ? ` — ${detail}` : ''}${impact ? ` [${impact}]` : ''}`;
          })
          .filter(Boolean)
      : [];

  const allQuestions = ins ? records(ins.followUpQuestions).filter((q) => q.includeInPdf !== false) : [];
  const answeredQaLines =
    ins && pdfOpts.includeAnsweredQa
      ? allQuestions
          .filter((q) => String(q.answer ?? '').trim().length > 0)
          .map((q, i) => {
            const question = tr(`ins.qa.${i}.q`, String(q.question ?? '').trim());
            const answer = tr(`ins.qa.${i}.a`, String(q.answer ?? '').trim());
            const remarks = tr(`ins.qa.${i}.r`, String(q.remarks ?? '').trim());
            return `Q: ${question}\nA: ${answer}${remarks ? ` (Remarks: ${remarks})` : ''}`;
          })
      : [];
  const extraRemarks =
    ins && pdfOpts.includeAnsweredQa ? String(ins.clientExtraRemarks ?? '').trim() : '';
  if (extraRemarks) {
    answeredQaLines.push(`Extra remarks: ${tr('ins.extraRemarks', extraRemarks)}`);
  }

  const unansweredQuestionLines =
    ins && pdfOpts.includeUnansweredQuestions
      ? allQuestions
          .filter((q) => String(q.answer ?? '').trim().length === 0)
          .map((q, i) => {
            const question = tr(`ins.uq.${i}.q`, String(q.question ?? '').trim());
            const reason = tr(`ins.uq.${i}.r`, String(q.reason ?? '').trim());
            return `${question}${reason ? ` — ${reason}` : ''}`;
          })
          .filter(Boolean)
      : [];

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
    { id: 'gaps', title: labels.identifiedGaps, text: bullets(gapLines) },
    { id: 'improvements', title: labels.suggestedImprovements, text: bullets(improvementLines) },
    { id: 'clientQa', title: labels.clientQaRemarks, text: bullets(answeredQaLines) },
    { id: 'followUpQuestions', title: labels.followUpQuestions, text: bullets(unansweredQuestionLines) },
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
