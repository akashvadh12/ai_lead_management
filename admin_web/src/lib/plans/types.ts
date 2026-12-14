/** Structured project plan (client-safe types). Stored as `ProjectPlan.plan`. */

export type PlanPriority = 'high' | 'medium' | 'low';
export type PlanTaskStatus = 'todo' | 'in_progress' | 'done' | 'blocked';
export type PlanStatus = 'draft' | 'final' | 'sent' | 'archived';

export interface PlanMilestone {
  title: string;
  dueDate?: string;
  description?: string;
}

export interface PlanTask {
  id: string;
  title: string;
  description?: string;
  owner?: string;
  /** Effort estimate in hours. */
  estimateHours?: number;
  dueDate?: string;
  priority: PlanPriority;
  status: PlanTaskStatus;
  dependsOn?: string[];
}

export interface PlanPhase {
  name: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  durationWeeks?: number;
  milestones: PlanMilestone[];
  tasks: PlanTask[];
  deliverables: string[];
}

export interface PlanDeliverable {
  title: string;
  description?: string;
  dueDate?: string;
  phase?: string;
}

export interface PlanRisk {
  risk: string;
  impact: PlanPriority;
  likelihood?: PlanPriority;
  mitigation?: string;
  owner?: string;
}

export interface PlanTimeline {
  startDate?: string;
  endDate?: string;
  totalDurationWeeks?: number;
  notes?: string;
}

export interface PlanScope {
  inScope: string[];
  outOfScope: string[];
}

export interface PlanTeamRole {
  role: string;
  name?: string;
  allocation?: string;
}

export interface ProjectPlanData {
  title: string;
  summary: string;
  objectives: string[];
  /** Features and work included / explicitly excluded. Missing on plans generated before Dec 2026. */
  scope?: PlanScope;
  phases: PlanPhase[];
  deliverables: PlanDeliverable[];
  timeline: PlanTimeline;
  risks: PlanRisk[];
  team: PlanTeamRole[];
  assumptions: string[];
  openQuestions: string[];
  /** Cross-task, client-input or third-party dependencies. Missing on older plans. */
  dependencies?: string[];
  /** Immediate next actions after the plan. Missing on older plans. */
  nextSteps?: string[];
  /** Language the free text is written in. Missing means English. */
  language?: 'en' | 'hi' | 'hinglish';
}

export interface ProjectPlanRecord {
  id: string;
  organizationId: string;
  projectId: string;
  projectName?: string;
  version: number;
  title: string;
  summary: string;
  status: PlanStatus | string;
  plan: ProjectPlanData | null;
  sourceMeetingIds: string[];
  sourceAnalysisIds: string[];
  instructions: string;
  provider: string;
  model: string;
  generatedBy: 'ai' | 'manual' | string;
  parentPlanId: string | null;
  lastSentAt: string | null;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedBy?: string;
  updatedAt: string;
}

/** Totals used in the plan header and in emails. */
export function planStats(plan: ProjectPlanData | null | undefined) {
  const phases = plan?.phases ?? [];
  const tasks = phases.flatMap((p) => p.tasks);
  return {
    phases: phases.length,
    milestones: phases.reduce((n, p) => n + p.milestones.length, 0),
    tasks: tasks.length,
    estimateHours: Math.round(tasks.reduce((n, t) => n + (t.estimateHours ?? 0), 0)),
    risks: plan?.risks.length ?? 0,
    deliverables: plan?.deliverables.length ?? 0,
  };
}
