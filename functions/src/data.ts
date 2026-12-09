import { onCall, HttpsError } from "firebase-functions/v2/https";
import { logActivity } from "./lib/activity";
import { requireAuth, requirePermission } from "./lib/auth";
import { gqlRead, gqlWrite } from "./lib/dataconnect";
import { requireId } from "./lib/util";

function args(request: { data: unknown }): Record<string, unknown> {
  return (request.data ?? {}) as Record<string, unknown>;
}

/** Permanently deletes a lead and its notes, projects and AI analyses in SQL Connect. */
export const deleteLead = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const leadId = requireId(data, "leadId");
  const actor = await requirePermission(orgId, caller.uid, "leads.delete");

  const res = await gqlRead<{ lead?: { id: string; organizationId: string; name: string } | null }>(
    `query CheckLead($id: UUID!) { lead(id: $id) { id organizationId name } }`,
    { id: leadId },
  );
  if (!res.lead || res.lead.organizationId !== orgId) {
    throw new HttpsError("not-found", "Lead not found.");
  }

  await gqlWrite(
    `mutation CascadeDeleteLead($leadId: UUID!) {
      aiAnalysis_deleteMany(where: { leadId: { eq: $leadId } })
      project_deleteMany(where: { leadId: { eq: $leadId } })
      leadNote_deleteMany(where: { leadId: { eq: $leadId } })
      lead_delete(id: $leadId)
    }`,
    { leadId },
  );

  await logActivity(orgId, {
    action: "lead.deleted",
    entityType: "lead",
    entityId: leadId,
    leadId,
    actorId: caller.uid,
    actorName: actor.name,
    summary: `${actor.name ?? "A member"} permanently deleted lead "${res.lead.name}"`,
  });
  return { ok: true };
});

/** Permanently deletes a project and its AI analyses in SQL Connect. */
export const deleteProject = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const leadId = requireId(data, "leadId");
  const projectId = requireId(data, "projectId");
  const actor = await requirePermission(orgId, caller.uid, "projects.delete");

  const res = await gqlRead<{
    project?: { id: string; organizationId: string; leadId: string; name: string } | null;
  }>(
    `query CheckProject($id: UUID!) { project(id: $id) { id organizationId leadId name } }`,
    { id: projectId },
  );
  if (!res.project || res.project.organizationId !== orgId || res.project.leadId !== leadId) {
    throw new HttpsError("not-found", "Project not found.");
  }

  await gqlWrite(
    `mutation CascadeDeleteProject($projectId: UUID!) {
      aiAnalysis_deleteMany(where: { projectId: { eq: $projectId } })
      project_delete(id: $projectId)
    }`,
    { projectId },
  );

  await logActivity(orgId, {
    action: "project.deleted",
    entityType: "project",
    entityId: projectId,
    leadId,
    projectId,
    actorId: caller.uid,
    actorName: actor.name,
    summary: `${actor.name ?? "A member"} permanently deleted project "${res.project.name}"`,
  });
  return { ok: true };
});
