import { onCall, HttpsError } from "firebase-functions/v2/https";
import { db } from "./lib/firebase";
import { requireAuth, requirePermission } from "./lib/auth";
import { requireId } from "./lib/util";
import { logActivity } from "./lib/activity";

/**
 * Permanently deletes a lead and every sub-collection under it (notes,
 * projects and their future meetings / recordings metadata). Firestore does
 * not cascade deletes, so this must run server-side.
 */
export const deleteLead = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  const orgId = requireId(data, "organizationId");
  const leadId = requireId(data, "leadId");
  const actor = await requirePermission(orgId, caller.uid, "leads.delete");
  const ref = db.collection("organizations").doc(orgId).collection("leads").doc(leadId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", "Lead not found.");
  await db.recursiveDelete(ref);
  await logActivity(orgId, {
    action: "lead.deleted",
    entityType: "lead",
    entityId: leadId,
    leadId,
    actorId: caller.uid,
    actorName: actor.name,
    summary: `${actor.name ?? "A member"} deleted lead ${snap.get("name")}`,
  });
  return { ok: true };
});

export const deleteProject = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  const orgId = requireId(data, "organizationId");
  const leadId = requireId(data, "leadId");
  const projectId = requireId(data, "projectId");
  const actor = await requirePermission(orgId, caller.uid, "projects.delete");
  const ref = db.collection("organizations").doc(orgId).collection("leads").doc(leadId).collection("projects").doc(projectId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", "Project not found.");
  await db.recursiveDelete(ref);
  await logActivity(orgId, {
    action: "project.deleted",
    entityType: "project",
    entityId: projectId,
    leadId,
    projectId,
    actorId: caller.uid,
    actorName: actor.name,
    summary: `${actor.name ?? "A member"} deleted project ${snap.get("name")}`,
  });
  return { ok: true };
});
