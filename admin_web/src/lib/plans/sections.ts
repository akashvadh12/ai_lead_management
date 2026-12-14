/**
 * Progressive plan generation: pure helpers. A plan is written in four
 * sections (overview, phases, timeline + deliverables, risks + team), each its
 * own small Gemini call. Merging the sections gives exactly the existing
 * ProjectPlanData shape (via normalizeProjectPlan).
 */
import { GEMINI_PLAN_SCHEMA } from './prompt.ts';

export type PlanSectionId = 'overview' | 'phases' | 'timeline' | 'risks';

export interface PlanSectionDef {
  id: PlanSectionId;
  label: string;
  /** Plan keys this section writes. */
  keys: string[];
  /** Sections that must be done first. */
  needs: PlanSectionId[];
  instruction: string;
}

export const PLAN_SECTIONS: PlanSectionDef[] = [
  {
    id: 'overview',
    label: 'Overview',
    keys: ['title', 'summary', 'objectives'],
    needs: [],
    instruction:
      'Write ONLY the plan overview: "title", a 3-6 sentence "summary" and the client "objectives". Do not write phases, risks or dates.',
  },
  {
    id: 'phases',
    label: 'Features & phases',
    keys: ['phases'],
    needs: [],
    instruction:
      'Write ONLY the "phases" (3-7 sequential phases, covering every feature/module from the analyses) with milestones, concrete tasks (ids T1.1, T1.2 ... per phase, owner, estimateHours, dueDate, priority, status "todo") and deliverables. Schedule dates forward from the plan start date.',
  },
  {
    id: 'timeline',
    label: 'Timeline & deliverables',
    keys: ['timeline', 'deliverables'],
    needs: ['phases'],
    instruction:
      'Write ONLY the overall "timeline" (startDate, endDate, totalDurationWeeks, notes) and the top-level "deliverables" list, consistent with the phases already written.',
  },
  {
    id: 'risks',
    label: 'Risks & team',
    keys: ['risks', 'team', 'assumptions', 'openQuestions'],
    needs: ['phases'],
    instruction:
      'Write ONLY "risks" (impact, likelihood, mitigation), the "team" roles needed, "assumptions" and "openQuestions", consistent with the phases already written.',
  },
];

export function sectionDef(id: PlanSectionId): PlanSectionDef {
  return PLAN_SECTIONS.find((s) => s.id === id)!;
}

/** Response schema for one section: the full plan schema narrowed to the section's keys. */
export function sectionSchema(id: PlanSectionId): Record<string, unknown> {
  const full = GEMINI_PLAN_SCHEMA as { properties: Record<string, unknown>; required: string[] };
  const keys = sectionDef(id).keys;
  return {
    type: 'OBJECT',
    properties: Object.fromEntries(keys.filter((k) => k in full.properties).map((k) => [k, full.properties[k]])),
    required: keys.filter((k) => full.required.includes(k)),
  };
}

/** The full user prompt plus the section task and what has been written so far. */
export function buildSectionPrompt(id: PlanSectionId, basePrompt: string, partial: Record<string, unknown>): string {
  const def = sectionDef(id);
  const so = Object.keys(partial).length
    ? `\n\nPLAN WRITTEN SO FAR (keep consistent with it; do not repeat it):\n${JSON.stringify(partial).slice(0, 40_000)}`
    : '';
  return `${basePrompt}${so}\n\nSECTION TO WRITE NOW: ${def.label}\n${def.instruction}\nReply with JSON containing only the keys: ${def.keys.join(', ')}.`;
}

/** Copies only the section's own keys from a model reply into the partial plan. */
export function applySection(
  partial: Record<string, unknown>,
  id: PlanSectionId,
  raw: unknown,
): Record<string, unknown> {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const next = { ...partial };
  for (const k of sectionDef(id).keys) if (k in r) next[k] = r[k];
  return next;
}

/** A section reply with nothing useful counts as a failure (so it is retried). */
export function sectionHasContent(id: PlanSectionId, raw: unknown): boolean {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  switch (id) {
    case 'overview':
      return typeof r.summary === 'string' && r.summary.trim().length > 0;
    case 'phases':
      return Array.isArray(r.phases) && r.phases.length > 0;
    case 'timeline':
      return !!r.timeline || (Array.isArray(r.deliverables) && r.deliverables.length > 0);
    case 'risks':
      return ['risks', 'team', 'assumptions', 'openQuestions'].some((k) => Array.isArray(r[k]) && (r[k] as unknown[]).length > 0);
  }
}
