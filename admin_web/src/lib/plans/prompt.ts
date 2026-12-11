/** Project-plan prompt and Gemini response schema (pure). */

import { planLanguageRule } from '../pdf/prompts.ts';

export const PLAN_SYSTEM_PROMPT = `You are a senior delivery manager at a software and digital agency.
You turn client meeting analyses into an actionable, realistic PROJECT PLAN.

Rules:
- Base everything on the meeting analyses and project details provided. Do not invent requirements the client never mentioned; when you must assume, list it under "assumptions".
- Organise work into 3-7 sequential phases (e.g. Discovery, Design, Build, QA, Launch). Each phase has milestones, concrete tasks and deliverables.
- Every task has: a short id (T1.1, T1.2 ... per phase), title, owner (a role like "Flutter developer" or a named person when the meetings assign one), estimateHours (number), dueDate (ISO yyyy-mm-dd), priority (high|medium|low) and status "todo".
- Dates: start from the provided start date and schedule forward realistically, respecting any client deadline mentioned in the meetings.
- Risks must include impact (high|medium|low), likelihood and a mitigation.
- Put unresolved client questions in "openQuestions".
- If an "OUTPUT LANGUAGE" section is given, write the free text in that language; keys, ids and enum values stay in English.
- Reply ONLY with JSON that matches the schema.`;

export interface PlanPromptInput {
  project: {
    name: string;
    description?: string;
    leadName?: string;
    category?: string;
    status?: string;
    objectives?: string;
    scope?: string;
    deliverables?: string;
    budget?: number | null;
    currency?: string;
    timeline?: string;
    technologies?: string[];
    overview?: string;
  };
  analyses: Array<{ title: string; createdAt?: string; analysis: unknown }>;
  team?: Array<{ name: string; role?: string }>;
  startDate: string;
  instructions?: string;
  previousPlan?: unknown;
  /** Language of the free text in the plan (default English). */
  language?: 'en' | 'hi' | 'hinglish';
}

const MAX_ANALYSES_CHARS = 120_000;

export function buildPlanUserPrompt(input: PlanPromptInput): string {
  const p = input.project;
  const lines: string[] = [
    `PROJECT: ${p.name}`,
    p.leadName ? `CLIENT: ${p.leadName}` : '',
    p.category ? `CATEGORY: ${p.category}` : '',
    p.status ? `STATUS: ${p.status}` : '',
    p.description ? `DESCRIPTION: ${p.description}` : '',
    p.objectives ? `OBJECTIVES: ${p.objectives}` : '',
    p.scope ? `SCOPE: ${p.scope}` : '',
    p.deliverables ? `DELIVERABLES (known): ${p.deliverables}` : '',
    p.budget != null ? `BUDGET: ${p.budget} ${p.currency ?? ''}`.trim() : '',
    p.timeline ? `TIMELINE (known): ${p.timeline}` : '',
    p.technologies?.length ? `TECHNOLOGIES: ${p.technologies.join(', ')}` : '',
    p.overview ? `CONSOLIDATED OVERVIEW:\n${p.overview.slice(0, 12000)}` : '',
    `PLAN START DATE: ${input.startDate}`,
    input.team?.length ? `TEAM: ${input.team.map((t) => (t.role ? `${t.name} (${t.role})` : t.name)).join(', ')}` : '',
  ].filter(Boolean);

  let analysesJson = JSON.stringify(
    input.analyses.map((a) => ({ meeting: a.title, date: a.createdAt, analysis: a.analysis })),
  );
  if (analysesJson.length > MAX_ANALYSES_CHARS) analysesJson = `${analysesJson.slice(0, MAX_ANALYSES_CHARS)}…`;
  lines.push(`MEETING ANALYSES (${input.analyses.length}, newest first):\n${analysesJson}`);

  if (input.previousPlan) {
    lines.push(
      `PREVIOUS PLAN VERSION (revise it; keep what is still valid):\n${JSON.stringify(input.previousPlan).slice(0, 30000)}`,
    );
  }
  if (input.instructions?.trim()) lines.push(`EXTRA INSTRUCTIONS FROM THE USER:\n${input.instructions.trim()}`);
  const languageRule = planLanguageRule(input.language ?? 'en');
  if (languageRule) lines.push(languageRule);
  return lines.join('\n\n');
}

const S = 'STRING';
const N = 'NUMBER';
const A = (items: unknown) => ({ type: 'ARRAY', items });
const O = (properties: Record<string, unknown>, required: string[] = []) => ({ type: 'OBJECT', properties, required });

/** Gemini `responseSchema` (OpenAPI subset). */
export const GEMINI_PLAN_SCHEMA = O(
  {
    title: { type: S },
    summary: { type: S },
    objectives: A({ type: S }),
    phases: A(
      O(
        {
          name: { type: S },
          description: { type: S },
          startDate: { type: S },
          endDate: { type: S },
          durationWeeks: { type: N },
          milestones: A(O({ title: { type: S }, dueDate: { type: S }, description: { type: S } }, ['title'])),
          tasks: A(
            O(
              {
                id: { type: S },
                title: { type: S },
                description: { type: S },
                owner: { type: S },
                estimateHours: { type: N },
                dueDate: { type: S },
                priority: { type: S, enum: ['high', 'medium', 'low'] },
                status: { type: S, enum: ['todo', 'in_progress', 'done', 'blocked'] },
                dependsOn: A({ type: S }),
              },
              ['id', 'title', 'owner', 'estimateHours', 'dueDate', 'priority'],
            ),
          ),
          deliverables: A({ type: S }),
        },
        ['name', 'milestones', 'tasks', 'deliverables'],
      ),
    ),
    deliverables: A(O({ title: { type: S }, description: { type: S }, dueDate: { type: S }, phase: { type: S } }, ['title'])),
    timeline: O({ startDate: { type: S }, endDate: { type: S }, totalDurationWeeks: { type: N }, notes: { type: S } }),
    risks: A(
      O(
        {
          risk: { type: S },
          impact: { type: S, enum: ['high', 'medium', 'low'] },
          likelihood: { type: S, enum: ['high', 'medium', 'low'] },
          mitigation: { type: S },
          owner: { type: S },
        },
        ['risk', 'impact', 'mitigation'],
      ),
    ),
    team: A(O({ role: { type: S }, name: { type: S }, allocation: { type: S } }, ['role'])),
    assumptions: A({ type: S }),
    openQuestions: A({ type: S }),
  },
  ['title', 'summary', 'phases', 'deliverables', 'timeline', 'risks'],
);
