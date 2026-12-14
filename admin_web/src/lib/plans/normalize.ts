import type {
  PlanPhase,
  PlanPriority,
  PlanRisk,
  PlanTask,
  PlanTaskStatus,
  ProjectPlanData,
} from './types.ts';

/**
 * Coerces whatever the model returned into a well-formed ProjectPlanData.
 * Pure and defensive: unknown fields are dropped, wrong types are coerced,
 * missing arrays become empty, task ids are made unique.
 */

const str = (v: unknown, max = 2000): string =>
  typeof v === 'string' ? v.trim().slice(0, max) : typeof v === 'number' ? String(v) : '';

const optStr = (v: unknown, max = 2000): string | undefined => {
  const s = str(v, max);
  return s ? s : undefined;
};

const strList = (v: unknown, maxItems = 50, maxLen = 500): string[] =>
  (Array.isArray(v) ? v : typeof v === 'string' && v.trim() ? [v] : [])
    .map((x) => (typeof x === 'string' ? x : x && typeof x === 'object' ? str((x as Record<string, unknown>).title ?? (x as Record<string, unknown>).name) : str(x)))
    .map((x) => x.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number.parseFloat(v) : Number.NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : undefined;
};

const priority = (v: unknown): PlanPriority => {
  const s = str(v).toLowerCase();
  if (s.startsWith('h') || s === 'critical' || s === 'p0' || s === 'p1') return 'high';
  if (s.startsWith('l') || s === 'p3') return 'low';
  return 'medium';
};

const taskStatus = (v: unknown): PlanTaskStatus => {
  const s = str(v).toLowerCase().replace(/[\s-]+/g, '_');
  if (s === 'done' || s === 'completed' || s === 'complete') return 'done';
  if (s === 'in_progress' || s === 'doing' || s === 'started') return 'in_progress';
  if (s === 'blocked') return 'blocked';
  return 'todo';
};

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** "2 weeks" / "16h" / "3 days" → hours (8h days, 40h weeks). */
export function parseEstimateHours(v: unknown): number | undefined {
  const direct = typeof v === 'number' ? num(v) : undefined;
  if (direct !== undefined) return direct;
  const s = str(v).toLowerCase();
  if (!s) return undefined;
  const m = /([\d.]+)\s*(h|hr|hrs|hour|hours|d|day|days|w|wk|wks|week|weeks)?/.exec(s);
  if (!m) return undefined;
  const value = Number.parseFloat(m[1]!);
  if (!Number.isFinite(value)) return undefined;
  const unit = m[2] ?? 'h';
  const factor = unit.startsWith('w') ? 40 : unit.startsWith('d') ? 8 : 1;
  return Math.round(value * factor * 10) / 10;
}

function normalizeTask(raw: unknown, phaseIndex: number, taskIndex: number, used: Set<string>): PlanTask | null {
  const t = obj(raw);
  const title = str(t.title ?? t.task ?? t.name ?? raw, 300);
  if (!title) return null;
  let id = str(t.id, 40).replace(/[^\w.-]/g, '') || `T${phaseIndex + 1}.${taskIndex + 1}`;
  while (used.has(id)) id = `${id}-${taskIndex + 1}`;
  used.add(id);
  return {
    id,
    title,
    description: optStr(t.description, 1500),
    owner: optStr(t.owner ?? t.assignee ?? t.role, 120),
    estimateHours: parseEstimateHours(t.estimateHours ?? t.estimate ?? t.effort),
    dueDate: optStr(t.dueDate ?? t.due, 40),
    priority: priority(t.priority),
    status: taskStatus(t.status),
    dependsOn: strList(t.dependsOn ?? t.dependencies, 10, 40),
  };
}

function normalizePhase(raw: unknown, index: number, used: Set<string>): PlanPhase | null {
  const p = obj(raw);
  const name = str(p.name ?? p.title ?? p.phase, 200) || `Phase ${index + 1}`;
  const tasks = (Array.isArray(p.tasks) ? p.tasks : [])
    .map((t, i) => normalizeTask(t, index, i, used))
    .filter((t): t is PlanTask => t !== null)
    .slice(0, 60);
  const milestones = (Array.isArray(p.milestones) ? p.milestones : [])
    .map((m) => {
      const mo = obj(m);
      const title = str(mo.title ?? mo.name ?? m, 300);
      return title ? { title, dueDate: optStr(mo.dueDate ?? mo.date, 40), description: optStr(mo.description, 1000) } : null;
    })
    .filter((m): m is NonNullable<typeof m> => m !== null)
    .slice(0, 20);
  if (!tasks.length && !milestones.length && !str(p.description) && !str(p.name ?? p.title)) return null;
  return {
    name,
    description: optStr(p.description, 2000),
    startDate: optStr(p.startDate ?? p.start, 40),
    endDate: optStr(p.endDate ?? p.end, 40),
    durationWeeks: num(p.durationWeeks ?? p.weeks),
    milestones,
    tasks,
    deliverables: strList(p.deliverables, 20),
  };
}

/** Optional "scope" block: kept only when at least one list has items (older plans have none). */
function scopeField(v: unknown): { scope?: { inScope: string[]; outOfScope: string[] } } {
  const o = obj(v);
  const inScope = strList(o.inScope ?? o.in_scope ?? o.included, 40, 800);
  const outOfScope = strList(o.outOfScope ?? o.out_of_scope ?? o.excluded, 40, 800);
  return inScope.length || outOfScope.length ? { scope: { inScope, outOfScope } } : {};
}

export function normalizeProjectPlan(raw: unknown, fallbackTitle = 'Project plan'): ProjectPlanData {
  const r = obj(raw);
  const used = new Set<string>();
  const phases = (Array.isArray(r.phases) ? r.phases : [])
    .map((p, i) => normalizePhase(p, i, used))
    .filter((p): p is PlanPhase => p !== null)
    .slice(0, 12);
  const timeline = obj(r.timeline);
  const risks: PlanRisk[] = (Array.isArray(r.risks) ? r.risks : [])
    .map((x): PlanRisk | null => {
      const o = obj(x);
      const risk = str(o.risk ?? o.title ?? o.description ?? x, 500);
      return risk
        ? {
            risk,
            impact: priority(o.impact ?? o.severity),
            likelihood: o.likelihood !== undefined ? priority(o.likelihood) : undefined,
            mitigation: optStr(o.mitigation, 1000),
            owner: optStr(o.owner, 120),
          }
        : null;
    })
    .filter((x): x is PlanRisk => x !== null)
    .slice(0, 30);
  const deliverables = (Array.isArray(r.deliverables) ? r.deliverables : [])
    .map((d) => {
      const o = obj(d);
      const title = str(o.title ?? o.name ?? d, 300);
      return title
        ? { title, description: optStr(o.description, 1000), dueDate: optStr(o.dueDate, 40), phase: optStr(o.phase, 200) }
        : null;
    })
    .filter((d): d is NonNullable<typeof d> => d !== null)
    .slice(0, 40);
  const team = (Array.isArray(r.team) ? r.team : [])
    .map((t) => {
      const o = obj(t);
      const role = str(o.role ?? o.title ?? t, 120);
      return role ? { role, name: optStr(o.name, 120), allocation: optStr(o.allocation, 60) } : null;
    })
    .filter((t): t is NonNullable<typeof t> => t !== null)
    .slice(0, 30);

  return {
    title: str(r.title, 200) || fallbackTitle,
    summary: str(r.summary ?? r.overview, 6000),
    objectives: strList(r.objectives, 30, 800),
    phases,
    deliverables,
    timeline: {
      startDate: optStr(timeline.startDate, 40),
      endDate: optStr(timeline.endDate, 40),
      totalDurationWeeks: num(timeline.totalDurationWeeks ?? timeline.weeks),
      notes: optStr(timeline.notes, 2000),
    },
    risks,
    team,
    assumptions: strList(r.assumptions, 30, 800),
    openQuestions: strList(r.openQuestions ?? r.pendingQuestions, 30, 800),
    ...scopeField(r.scope),
    ...(strList(r.dependencies, 30, 800).length ? { dependencies: strList(r.dependencies, 30, 800) } : {}),
    ...(strList(r.nextSteps, 30, 800).length ? { nextSteps: strList(r.nextSteps, 30, 800) } : {}),
    ...(r.language === 'hi' || r.language === 'hinglish' || r.language === 'en' ? { language: r.language } : {}),
  };
}
