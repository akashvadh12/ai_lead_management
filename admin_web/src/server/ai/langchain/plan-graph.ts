/**
 * LangGraph Self-Review / Fact-Check node for Project Plan Generation.
 *
 * Runs as a compiled LangGraph (`verify_and_refine` -> `persist`) right after
 * all progressive plan sections are drafted, cross-checking the merged plan
 * against the project brief & meeting context to tighten accuracy, consistency,
 * and completeness while emitting live human-readable stage narration.
 */
import { Annotation, END, START, StateGraph } from '@langchain/langgraph';
import { z } from 'zod';
import type { ProjectPlanData } from '../../../lib/plans/types.ts';
import { invokeLangChainJson } from './model-runner.ts';
import { startAiTrace } from './langfuse.ts';
import { advanceStage, completeStageRun } from './stage-tracker.ts';

const PlanReviewPatchSchema = z.object({
  title: z.string().min(1).describe('Crisp, accurate project plan title'),
  summary: z.string().min(1).describe('Refined executive summary aligned with the project brief'),
  objectives: z.array(z.string()).describe('Verified, concrete project objectives'),
  risks: z
    .array(
      z.object({
        risk: z.string(),
        impact: z.enum(['high', 'medium', 'low']),
        likelihood: z.enum(['high', 'medium', 'low']).optional(),
        mitigation: z.string(),
        owner: z.string().optional(),
      }),
    )
    .optional()
    .describe('Refined key risks with clear mitigations'),
});

const PlanReviewState = Annotation.Root({
  plan: Annotation<ProjectPlanData>,
  verified: Annotation<boolean>,
});

export interface PlanVerifyDeps {
  planId: string;
  plan: ProjectPlanData;
  contextSummary: string;
  geminiKeys: string[];
  model?: string;
  /** Optional custom verifier for unit testing. */
  verifyPlan?: (plan: ProjectPlanData, contextSummary: string) => Promise<ProjectPlanData>;
  persistPlan: (plan: ProjectPlanData) => Promise<void>;
}

async function defaultVerifyPlan(
  plan: ProjectPlanData,
  contextSummary: string,
  keys: string[],
  model?: string,
): Promise<ProjectPlanData> {
  if (!keys.length) return plan;
  const { data: patch } = await invokeLangChainJson({
    keys,
    model,
    temperature: 0.15,
    system:
      'You are a principal solutions architect fact-checking a generated project plan against the project brief and meeting notes. ' +
      'Check the title, executive summary, objectives, and risks so they are 100% consistent with the source context, ' +
      'remove claims the sources do not support and generic filler, and preserve the original language. ' +
      'Keep the level of detail: do not shorten a detailed summary or drop supported objectives or risks; ' +
      'keep each risk\'s likelihood and owner when present.',
    prompt:
      `SOURCE CONTEXT:\n${contextSummary.slice(0, 14_000)}\n\n` +
      `DRAFT PLAN EXCERPT:\n${JSON.stringify(
        {
          title: plan.title,
          summary: plan.summary,
          objectives: plan.objectives,
          risks: plan.risks,
        },
        null,
        2,
      )}\n\nReturn the verified and refined fields.`,
    schema: PlanReviewPatchSchema,
  });

  return {
    ...plan,
    title: patch.title || plan.title,
    summary: patch.summary || plan.summary,
    objectives: patch.objectives?.length ? patch.objectives : plan.objectives,
    risks: patch.risks?.length
      ? patch.risks.map((r) => {
          // Keep likelihood / owner from the drafted risk when the review omits them.
          const before = plan.risks.find((x) => x.risk.trim().toLowerCase() === r.risk.trim().toLowerCase());
          return {
            ...r,
            ...(!r.likelihood && before?.likelihood ? { likelihood: before.likelihood } : {}),
            ...(!r.owner && before?.owner ? { owner: before.owner } : {}),
          };
        })
      : plan.risks,
  };
}

export async function runPlanVerifyLangGraph(
  deps: PlanVerifyDeps,
): Promise<{ plan: ProjectPlanData; verified: boolean }> {
  const trace = startAiTrace({
    name: 'plan.langgraph.verify',
    entityId: deps.planId,
    pipeline: 'plan',
  });
  const graph = new StateGraph(PlanReviewState)
    .addNode('verify_and_refine', async (state) => {
      advanceStage({
        pipeline: 'plan',
        entityId: deps.planId,
        stageId: 'verify_and_refine',
        headline: 'Fact-checking & aligning the full project plan',
        detail: 'Cross-checking objectives, scope & risks against project brief and meetings',
        nextUp: 'Save verified project plan',
        model: deps.model,
        traceId: trace.traceId,
        traceUrl: trace.traceUrl,
      });
      try {
        const refined = deps.verifyPlan
          ? await deps.verifyPlan(state.plan, deps.contextSummary)
          : await defaultVerifyPlan(
              state.plan,
              deps.contextSummary,
              deps.geminiKeys,
              deps.model,
            );
        return { plan: refined, verified: true };
      } catch {
        return { plan: state.plan, verified: false };
      }
    })
    .addNode('persist', async (state) => {
      advanceStage({
        pipeline: 'plan',
        entityId: deps.planId,
        stageId: 'persist',
        headline: 'Saving verified project plan',
        detail: 'Finalizing plan document and syncing workspace',
        nextUp: 'Ready to view',
        model: deps.model,
      });
      await deps.persistPlan(state.plan);
      return {};
    })
    .addEdge(START, 'verify_and_refine')
    .addEdge('verify_and_refine', 'persist')
    .addEdge('persist', END)
    .compile();

  const finalState = await graph.invoke({
    plan: deps.plan,
    verified: false,
  });

  completeStageRun({
    pipeline: 'plan',
    entityId: deps.planId,
    headline: finalState.verified ? 'Verified project plan ready' : 'Project plan complete',
    detail: 'All sections drafted and saved',
    model: deps.model,
  });
  trace.span({ name: 'plan.verify.completed', output: { verified: finalState.verified } });
  await trace.flush();

  return { plan: finalState.plan, verified: finalState.verified };
}
