/**
 * Progressive plan generation: pure helpers. A plan is written in four
 * sections (overview + scope, phases, timeline + deliverables, risks + team +
 * dependencies + next steps), each its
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
    keys: ['title', 'summary', 'objectives', 'scope'],
    needs: [],
    instruction:
      'Write ONLY the plan overview: "title", a thorough "summary" of 2-4 paragraphs (client situation and goals, what will be built, delivery approach, expected outcome), every distinct client "objective" as a full sentence, and "scope" ({inScope: every feature, module, integration, platform and deliverable asked for or agreed, each with a short explanation; outOfScope: items explicitly excluded or deferred}). Use the specifics from the transcripts and analyses. Do not write phases, risks or dates.',
  },
  {
    id: 'phases',
    label: 'Features & phases',
    keys: ['phases'],
    needs: [],
    instruction:
      'Write ONLY the "phases": 3-7 sequential phases covering every feature, module and deliverable from the meetings. Give each phase a description of 2-4 sentences (goal, what happens, how it ends), milestones with a description of what is delivered or signed off, and concrete tasks that together cover every confirmed requirement. Each task has an id (T1.1, T1.2 ... per phase), a description of 1-3 sentences (what is done and the expected result), owner, estimateHours, dueDate, priority, status "todo" and dependsOn (ids of prerequisite tasks) where there is a real dependency. Include the phase deliverables. Schedule dates forward from the plan start date.',
  },
  {
    id: 'timeline',
    label: 'Timeline & deliverables',
    keys: ['timeline', 'deliverables'],
    needs: ['phases'],
    instruction:
      'Write ONLY the overall "timeline" (startDate, endDate, totalDurationWeeks, and notes explaining the sequencing, any client deadlines and buffers) and the top-level "deliverables" list (each with a description of its contents and acceptance, dueDate and phase), consistent with the phases already written.',
  },
  {
    id: 'risks',
    label: 'Risks & team',
    keys: ['risks', 'team', 'assumptions', 'openQuestions', 'dependencies', 'nextSteps'],
    needs: ['phases'],
    instruction:
      'Write ONLY "risks" (each with impact, likelihood, a concrete mitigation and owner when known), the "team" roles needed with what each is responsible for, "assumptions" (including every estimate or scheduling judgement not stated in the meetings), "openQuestions", "dependencies" (between tasks or phases, inputs needed from the client such as content, access or approvals, and third-party dependencies) and "nextSteps" (concrete immediate actions for the team and the client after this plan), consistent with the phases already written.',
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
      return ['risks', 'team', 'assumptions', 'openQuestions', 'dependencies', 'nextSteps'].some((k) => Array.isArray(r[k]) && (r[k] as unknown[]).length > 0);
  }
}
