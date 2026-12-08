import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { db } from "./lib/firebase";
import { logActivity } from "./lib/activity";
import { propagateOrganizationName } from "./organizations";

async function actorName(orgId: string, uid: unknown): Promise<string> {
  if (typeof uid !== "string" || !uid) return "";
  const snap = await db.collection("organizations").doc(orgId).collection("members").doc(uid).get();
  return (snap.get("name") as string | undefined) || (snap.get("email") as string | undefined) || "";
}

/** Describes a lead change for the activity log; null when not worth logging. */
export function describeLeadChange(before: FirebaseFirestore.DocumentData | undefined, after: FirebaseFirestore.DocumentData): { action: string; summary: string } | null {
  const name = String(after.name ?? "lead");
  if (!before) return { action: "lead.created", summary: `created lead ${name}` };
  if (before.archived !== after.archived) {
    return after.archived ? { action: "lead.archived", summary: `archived ${name}` } : { action: "lead.restored", summary: `restored ${name}` };
  }
  if (before.status !== after.status) return { action: "lead.status_changed", summary: `moved ${name} to ${after.status}` };
  if (before.assignedTo !== after.assignedTo) {
    return after.assignedTo
      ? { action: "lead.assigned", summary: `assigned ${name} to ${after.assignedToName ?? "a member"}` }
      : { action: "lead.unassigned", summary: `unassigned ${name}` };
  }
  const lastBefore = before.lastContactedAt?.toMillis?.() ?? null;
  const lastAfter = after.lastContactedAt?.toMillis?.() ?? null;
  if (lastBefore !== lastAfter && lastAfter) return { action: "lead.contacted", summary: `logged contact with ${name}` };
  const fields = ["name", "companyName", "contactPerson", "email", "phone", "whatsapp", "source", "priority", "description", "tags"];
  const changed = fields.some((f) => JSON.stringify(before[f]) !== JSON.stringify(after[f]));
  return changed ? { action: "lead.updated", summary: `updated ${name}` } : null;
}

export const onLeadWritten = onDocumentWritten("organizations/{orgId}/leads/{leadId}", async (event) => {
  const { orgId, leadId } = event.params;
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!after) return; // deletions are logged by deleteLead
  const change = describeLeadChange(before, after);

  // Keep the denormalised lead name on projects in sync.
  if (before && before.name !== after.name) {
    const projects = await db.collection("organizations").doc(orgId).collection("leads").doc(leadId).collection("projects").get();
    const writer = db.bulkWriter();
    for (const p of projects.docs) writer.update(p.ref, { leadName: after.name });
    await writer.close();
  }
  if (!change) return;
  const name = await actorName(orgId, after.updatedBy);
  await logActivity(orgId, {
    action: change.action,
    entityType: "lead",
    entityId: leadId,
    leadId,
    actorId: typeof after.updatedBy === "string" ? after.updatedBy : null,
    actorName: name,
    summary: `${name || "Someone"} ${change.summary}`,
  });
});

export const onProjectWritten = onDocumentWritten("organizations/{orgId}/leads/{leadId}/projects/{projectId}", async (event) => {
  const { orgId, leadId, projectId } = event.params;
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!after) return;
  let action: string | null = null;
  let summary = "";
  const pname = String(after.name ?? "project");
  if (!before) {
    action = "project.created";
    summary = `created project ${pname}`;
  } else if (before.status !== after.status) {
    action = "project.status_changed";
    summary = `moved ${pname} to ${after.status}`;
  } else if (JSON.stringify(before.assignedTeam) !== JSON.stringify(after.assignedTeam)) {
    action = "project.team_changed";
    summary = `updated the team of ${pname}`;
  } else {
    const fields = ["name", "description", "category", "objectives", "scope", "deliverables", "budget", "currency", "timeline", "technologies"];
    if (fields.some((f) => JSON.stringify(before[f]) !== JSON.stringify(after[f]))) {
      action = "project.updated";
      summary = `updated ${pname}`;
    }
  }
  if (!action) return;
  const name = await actorName(orgId, after.updatedBy);
  await logActivity(orgId, {
    action,
    entityType: "project",
    entityId: projectId,
    leadId,
    projectId,
    actorId: typeof after.updatedBy === "string" ? after.updatedBy : null,
    actorName: name,
    summary: `${name || "Someone"} ${summary}`,
  });
});

export const onOrganizationWritten = onDocumentWritten("organizations/{orgId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after || before.name === after.name) return;
  await propagateOrganizationName(event.params.orgId, String(after.name));
});
