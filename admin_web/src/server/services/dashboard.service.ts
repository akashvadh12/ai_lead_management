import 'server-only';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgMembership } from '../authorization/tenant.ts';
import { gqlRead } from '../firebase/admin.ts';
import { buildDashboard, type DashboardMeetingRow } from '../../lib/dashboard/aggregate.ts';

/** Overview numbers, monthly chart series and recent sessions for the web + mobile dashboards. */
export async function getDashboard(ctx: AuthContext, organizationId: string) {
  const member = await requireOrgMembership(ctx, organizationId);
  const canViewMeetings = member.permissions.includes('meetings.view');
  const canViewLeads = member.permissions.includes('leads.view');
  const res = await gqlRead<{
    projects: Array<{
      id: string;
      status: string;
      createdAt: string;
      createdByUid: string | null;
      projectMembers_on_project: Array<{ userUid: string }>;
    }>;
    meetings: Array<{
      id: string;
      title: string;
      status: string;
      source: string;
      projectId: string | null;
      project: { name: string } | null;
      lead: { name: string } | null;
      durationSeconds: number;
      audioStoragePath: string | null;
      createdByUid: string | null;
      createdBy: { name: string } | null;
      createdAt: string;
      meetingTranscripts_on_meeting: Array<{ isPrimary: boolean; model: string }>;
      aiAnalyses_on_meeting: Array<{ id: string; transcriptionModel: string | null }>;
    }>;
    projectPlans: Array<{ id: string; createdAt: string; status: string }>;
    aiAnalyses: Array<{ id: string; createdAt: string }>;
  }>(
    `query ServerDashboard($orgId: UUID!) {
      projects(where: { organizationId: { eq: $orgId } }, limit: 1000) {
        id
        status
        createdAt
        createdByUid
        projectMembers_on_project { userUid }
      }
      meetings(where: { organizationId: { eq: $orgId } }, orderBy: [{ createdAt: DESC }], limit: 1000) {
        id
        title
        status
        source
        projectId
        project { name }
        lead { name }
        durationSeconds
        audioStoragePath
        createdByUid
        createdBy { name }
        createdAt
        meetingTranscripts_on_meeting { isPrimary model }
        aiAnalyses_on_meeting(orderBy: [{ createdAt: DESC }], limit: 1) { id transcriptionModel }
      }
      projectPlans(where: { organizationId: { eq: $orgId } }, limit: 1000) { id createdAt status }
      aiAnalyses(where: { organizationId: { eq: $orgId } }, limit: 2000) { id createdAt }
    }`,
    { orgId: organizationId },
  );

  const leadRes = canViewLeads
    ? await gqlRead<{
        leads: Array<{
          id: string;
          name: string;
          status: string;
          priority: string;
          archived: boolean;
          lastContactedAt: string | null;
          createdAt: string;
          updatedAt: string;
        }>;
      }>(
        `query ServerDashboardLeads($orgId: UUID!) {
          leads(where: { organizationId: { eq: $orgId }, archived: { eq: false } }, limit: 1000) {
            id name status priority archived lastContactedAt createdAt updatedAt
          }
        }`,
        { orgId: organizationId },
      )
    : { leads: [] };

  const hydratedMeetings: DashboardMeetingRow[] = (res.meetings ?? []).map((m) => {
    const primaryTx =
      m.meetingTranscripts_on_meeting?.find((t) => t.isPrimary) ??
      m.meetingTranscripts_on_meeting?.[0] ??
      null;
    const latestAx = m.aiAnalyses_on_meeting?.[0] ?? null;
    return {
      id: m.id,
      title: m.title,
      status: m.status,
      source: m.source,
      projectId: m.projectId,
      projectName: m.project?.name ?? '',
      leadName: m.lead?.name ?? '',
      durationSeconds: m.durationSeconds,
      analysisId: latestAx?.id ?? null,
      transcriptionModel: latestAx?.transcriptionModel ?? (primaryTx?.model || null),
      audioStoragePath: m.audioStoragePath,
      createdBy: m.createdByUid ?? '',
      createdByName: m.createdBy?.name ?? '',
      createdAt: m.createdAt,
    };
  });

  const meetings = canViewMeetings
    ? hydratedMeetings
    : hydratedMeetings.filter((m) => m.createdBy === ctx.uid);

  return buildDashboard({
    projects: res.projects ?? [],
    meetings,
    plans: res.projectPlans ?? [],
    analyses: res.aiAnalyses ?? [],
    leads: leadRes.leads ?? [],
    now: new Date(),
  });
}
