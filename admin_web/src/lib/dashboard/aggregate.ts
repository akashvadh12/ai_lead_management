/** Pure dashboard aggregation (shared by API + tests). */

export interface DashboardMeetingRow {
  id: string;
  title: string;
  status: string;
  source: string;
  projectId: string | null;
  projectName: string;
  leadName: string;
  durationSeconds: number;
  analysisId: string | null;
  transcriptionModel: string | null;
  audioStoragePath: string | null;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

const TRANSCRIBED = new Set(['transcribed', 'analyzing', 'completed']);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function trendPct(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

export function buildDashboard(input: {
  projects: Array<{ id: string; status: string; createdAt: string }>;
  meetings: DashboardMeetingRow[];
  plans: Array<{ id: string; createdAt: string; status: string }>;
  analyses: Array<{ id: string; createdAt: string }>;
  leads?: Array<{
    id: string;
    name: string;
    status: string;
    priority: string;
    archived: boolean;
    lastContactedAt: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
  now: Date;
  months?: number;
}) {
  const months = input.months ?? 8;
  const now = input.now;
  const monthKey = (d: Date) => `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
  const thisMonth = monthKey(now);
  const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const prevMonth = monthKey(prev);
  const inMonth = (iso: string, key: string) => {
    const d = new Date(iso);
    return !Number.isNaN(d.getTime()) && monthKey(d) === key;
  };
  const count = <T extends { createdAt: string }>(rows: T[], key: string, pred: (r: T) => boolean = () => true) =>
    rows.filter((r) => pred(r) && inMonth(r.createdAt, key)).length;

  const transcribed = (m: DashboardMeetingRow) => TRANSCRIBED.has(m.status) || Boolean(m.transcriptionModel);
  const stat = <T extends { createdAt: string }>(rows: T[], pred?: (r: T) => boolean) => ({
    total: pred ? rows.filter(pred).length : rows.length,
    thisMonth: count(rows, thisMonth, pred),
    trendPct: trendPct(count(rows, thisMonth, pred), count(rows, prevMonth, pred)),
  });

  const series: Array<{ month: string; sessions: number; analyses: number; plans: number }> = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = monthKey(d);
    series.push({
      month: MONTHS[d.getUTCMonth()]!,
      sessions: count(input.meetings, key),
      analyses: count(input.analyses, key),
      plans: count(input.plans, key),
    });
  }

  const statusCounts: Record<string, number> = {};
  for (const m of input.meetings) statusCounts[m.status] = (statusCounts[m.status] ?? 0) + 1;

  const leads = input.leads ?? [];
  const leadPipeline: Record<string, number> = {};
  for (const lead of leads) {
    if (!lead.archived) leadPipeline[lead.status] = (leadPipeline[lead.status] ?? 0) + 1;
  }
  const staleCutoff = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const followUpLeads = leads
    .filter((lead) => !['converted', 'lost'].includes(lead.status))
    .map((lead) => ({ ...lead, lastTouch: lead.lastContactedAt || lead.createdAt }))
    .filter((lead) => {
      const lastTouch = new Date(lead.lastTouch).getTime();
      return Number.isFinite(lastTouch) && lastTouch <= staleCutoff;
    })
    .sort((a, b) => a.lastTouch.localeCompare(b.lastTouch))
    .slice(0, 8)
    .map(({ id, name, status, priority, lastTouch }) => ({ id, name, status, priority, lastContactedAt: lastTouch }));

  return {
    stats: {
      projects: stat(input.projects),
      activeProjects: input.projects.filter((p) => !['completed', 'cancelled', 'archived'].includes(p.status)).length,
      activeLeads: leads.filter((lead) => !lead.archived && !['converted', 'lost'].includes(lead.status)).length,
      sessions: stat(input.meetings),
      transcripts: stat(input.meetings, transcribed),
      analyses: stat(input.analyses),
      plans: stat(input.plans),
      totalMinutes: Math.round(input.meetings.reduce((n, m) => n + (m.durationSeconds || 0), 0) / 60),
    },
    series,
    statusCounts,
    leadPipeline,
    followUpLeads,
    recentSessions: input.meetings.slice(0, 10).map((m) => ({
      id: m.id,
      title: m.title,
      status: m.status,
      source: m.source,
      projectId: m.projectId,
      projectName: m.projectName,
      leadName: m.leadName,
      durationSeconds: m.durationSeconds,
      hasAudio: Boolean(m.audioStoragePath),
      hasAnalysis: Boolean(m.analysisId),
      createdByName: m.createdByName,
      createdAt: m.createdAt,
    })),
  };
}
