/** Project-plan prompt and Gemini response schema (pure). */

import { planLanguageRule } from '../pdf/prompts.ts';

export const PLAN_SYSTEM_PROMPT = `You are a senior delivery manager at a software and digital agency.
You turn client meetings (their analyses and, when given, their transcripts) into a DETAILED, actionable, realistic PROJECT PLAN that a team could start working from.

Grounding (most important):
- Base everything on the meeting transcripts, meeting analyses and project details provided. Do not invent requirements, features, people, dates, budgets or decisions the client never mentioned.
- Detail must come from the sources: spell out what was actually discussed (features, constraints, integrations, preferences, numbers, names, deadlines) instead of summarising it away.
- When a detail is not in the sources (an owner, an estimate, a date), you may give a realistic planning estimate, but record such judgement calls under "assumptions". Never present a guess as something the client said.
- Owners: use a named person only when the meetings assign them; otherwise use a role (e.g. "Flutter developer").

Level of detail:
- "summary": a thorough executive summary of 2-4 paragraphs: the client's situation and goals, what will be built, the delivery approach, and the expected outcome.
- "objectives": every distinct client objective, each as a full sentence that says what success looks like when the meetings indicate it.
- "scope": "inScope" lists every feature, module, integration, platform and deliverable asked for or agreed (one item each, with a short explanation of what it includes); "outOfScope" lists items explicitly excluded, deferred or left for later. Leave a list empty if the sources do not support it.
- Organise work into 3-7 sequential phases (e.g. Discovery, Design, Build, QA, Launch). Each phase gets a description of 2-4 sentences (goal, what happens, how it ends), milestones with a description of what is delivered or signed off, concrete tasks and deliverables.
- Tasks: break the work down so that every confirmed requirement and deliverable is covered by at least one task. Give each task a description of 1-3 sentences explaining what is done and the expected result. Every task has a short id (T1.1, T1.2 ... per phase), title, owner, estimateHours (number), dueDate (ISO yyyy-mm-dd), priority (high|medium|low), status "todo", and "dependsOn" (ids of tasks that must finish first) when there is a real dependency.
- "deliverables": the top-level deliverables, each with a description of its contents and acceptance, its due date and its phase.
- Dates: start from the provided start date and schedule forward realistically, respecting any client deadline mentioned in the meetings. "timeline.notes" explains the sequencing, deadlines and any buffers.
- "dependencies": dependencies between tasks or phases, inputs needed from the client (content, access, approvals, accounts) and third-party dependencies (providers, APIs, app stores), only when grounded in the meetings or clearly required by the agreed scope.
- Risks must include impact (high|medium|low), likelihood and a concrete mitigation.
- "team": the roles needed and what each is responsible for.
- Put unresolved client questions in "openQuestions".
- "nextSteps": the concrete immediate actions for the team and the client after this plan (e.g. confirm an open question, share access, kick-off), grounded in the meetings.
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
  /** Full meeting transcripts (when stored) so the plan keeps details the analyses condensed. */
  transcripts?: Array<{ title: string; createdAt?: string; transcript: string }>;
  team?: Array<{ name: string; role?: string }>;
  startDate: string;
  instructions?: string;
  previousPlan?: unknown;
  /** Language of the free text in the plan (default English). */
  language?: 'en' | 'hi' | 'hinglish';
}

const MAX_ANALYSES_CHARS = 120_000;
/** Total transcript characters put in the prompt (shared across meetings; short meetings leave room for long ones). */
export const MAX_TRANSCRIPT_CHARS = 160_000;

/**
 * Transcript block for the plan prompt. Meetings arrive newest first. If the
 * total is over budget, short transcripts are kept whole and the remaining
 * budget is split evenly across the long ones (each cut is marked).
 */
export function buildTranscriptBlock(transcripts: PlanPromptInput['transcripts']): string {
  const items = (transcripts ?? [])
    .map((t) => ({ ...t, transcript: (t.transcript ?? '').trim() }))
    .filter((t) => t.transcript);
  if (!items.length) return '';
  const caps = new Map<number, number>();
  const total = items.reduce((n, t) => n + t.transcript.length, 0);
  if (total > MAX_TRANSCRIPT_CHARS) {
    let budget = MAX_TRANSCRIPT_CHARS;
    const order = items.map((t, i) => ({ i, len: t.transcript.length })).sort((a, b) => a.len - b.len);
    let left = order.length;
    for (const { i, len } of order) {
      const cap = Math.min(len, Math.floor(budget / left));
      caps.set(i, cap);
      budget -= cap;
      left -= 1;
    }
  }
  const parts = items.map((t, i) => {
    const cap = caps.get(i);
    const text =
      cap !== undefined && t.transcript.length > cap
        ? `${t.transcript.slice(0, cap)}\n[… transcript truncated …]`
        : t.transcript;
    return `--- MEETING: ${t.title}${t.createdAt ? ` (${t.createdAt})` : ''} ---\n${text}`;
  });
  return `MEETING TRANSCRIPTS (${items.length}, newest first). Use them for the specifics the analyses condensed:\n${parts.join('\n\n')}`;
}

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
  const transcriptBlock = buildTranscriptBlock(input.transcripts);
  if (transcriptBlock) lines.push(transcriptBlock);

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
    scope: O({ inScope: A({ type: S }), outOfScope: A({ type: S }) }),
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
    dependencies: A({ type: S }),
    nextSteps: A({ type: S }),
  },
  ['title', 'summary', 'phases', 'deliverables', 'timeline', 'risks'],
);
