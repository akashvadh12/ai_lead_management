import 'server-only';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgMembership } from '../authorization/tenant.ts';
import { gqlRead } from '../firebase/admin.ts';
import { buildDashboard, type DashboardMeetingRow } from '../../lib/dashboard/aggregate.ts';

/** Overview numbers, monthly chart series and recent sessions for the web + mobile dashboards. */
export async function getDashboard(ctx: AuthContext, organizationId: string) {
  const member = await requireOrgMembership(ctx, organizationId);
  const canViewMeetings = member.permissions.includes('meetings.view');
  const res = await gqlRead<{
    projects: Array<{ id: string; status: string; createdAt: string; assignedTeamJson: string; createdBy: string }>;
    meetings: DashboardMeetingRow[];
    projectPlans: Array<{ id: string; createdAt: string; status: string }>;
    aiAnalyses: Array<{ id: string; createdAt: string }>;
  }>(
    `query ServerDashboard($orgId: UUID!) {
      projects(where: { organizationId: { eq: $orgId } }, limit: 1000) { id status createdAt assignedTeamJson createdBy }
      meetings(where: { organizationId: { eq: $orgId } }, orderBy: [{ createdAt: DESC }], limit: 1000) {
        id title status source projectId projectName leadName durationSeconds analysisId transcriptionModel
        audioStoragePath createdBy createdByName createdAt
      }
      projectPlans(where: { organizationId: { eq: $orgId } }, limit: 1000) { id createdAt status }
      aiAnalyses(where: { organizationId: { eq: $orgId } }, limit: 2000) { id createdAt }
    }`,
    { orgId: organizationId },
  );
  const meetings = canViewMeetings ? res.meetings ?? [] : (res.meetings ?? []).filter((m) => m.createdBy === ctx.uid);
  return buildDashboard({
    projects: res.projects ?? [],
    meetings,
    plans: res.projectPlans ?? [],
    analyses: res.aiAnalyses ?? [],
    now: new Date(),
  });
}
