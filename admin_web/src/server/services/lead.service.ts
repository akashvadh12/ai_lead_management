import 'server-only';
import { z } from 'zod';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgPermission } from '../authorization/tenant.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { recordActivity } from './activity.service.ts';

export const createLeadSchema = z.object({
  name: z.string().trim().min(1).max(160),
  companyName: z.string().trim().max(160).optional().default(''),
  contactPerson: z.string().trim().max(160).optional().default(''),
  email: z.string().trim().max(254).optional().default(''),
  phone: z.string().trim().max(40).optional().default(''),
  whatsapp: z.string().trim().max(40).optional().default(''),
  source: z.string().trim().max(40).optional().default('other'),
  status: z.string().trim().max(40).optional().default('new'),
  priority: z.string().trim().max(30).optional().default('medium'),
  assignedToUid: z.string().trim().max(128).nullable().optional(),
  assignedToName: z.string().trim().max(160).nullable().optional(),
  description: z.string().trim().max(4000).optional().default(''),
  tags: z.array(z.string().trim().max(40)).max(25).optional().default([]),
});

export const updateLeadSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  companyName: z.string().trim().max(160).optional(),
  contactPerson: z.string().trim().max(160).optional(),
  email: z.string().trim().max(254).optional(),
  phone: z.string().trim().max(40).optional(),
  whatsapp: z.string().trim().max(40).optional(),
  source: z.string().trim().max(40).optional(),
  status: z.string().trim().max(40).optional(),
  priority: z.string().trim().max(30).optional(),
  assignedToUid: z.string().trim().max(128).nullable().optional(),
  assignedToName: z.string().trim().max(160).nullable().optional(),
  description: z.string().trim().max(4000).optional(),
  tags: z.array(z.string().trim().max(40)).max(25).optional(),
  archived: z.boolean().optional(),
});

export const createLeadNoteSchema = z.object({
  content: z.string().trim().min(1).max(4000),
});

interface SqlLead {
  id: string;
  organizationId: string;
  name: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  whatsapp: string;
  source: string;
  status: string;
  priority: string;
  assignedToUid: string | null;
  assignedToName: string | null;
  description: string;
  tagsJson: string;
  archived: boolean;
  lastContactedAt: string | null;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

function serializeLead(row: SqlLead) {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(row.tagsJson || '[]');
    tags = Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === 'string') : [];
  } catch {
    tags = [];
  }
  return { ...row, tags };
}

export async function listLeads(
  ctx: AuthContext,
  organizationId: string,
  opts: { archived?: boolean; limit?: number; offset?: number; status?: string; priority?: string } = {},
) {
  await requireOrgPermission(ctx, organizationId, 'leads.view');
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const offset = Math.max(opts.offset ?? 0, 0);
  const archived = opts.archived ?? false;

  const res = await gqlRead<{ leads: SqlLead[] }>(
    `query ServerListLeads($orgId: UUID!, $archived: Boolean!, $limit: Int!, $offset: Int!) {
      leads(
        where: { organizationId: { eq: $orgId }, archived: { eq: $archived } }
        orderBy: [{ updatedAt: DESC }]
        limit: $limit
        offset: $offset
      ) {
        id
        organizationId
        name
        companyName
        contactPerson
        email
        phone
        whatsapp
        source
        status
        priority
        assignedToUid
        assignedToName
        description
        tagsJson
        archived
        lastContactedAt
        createdBy
        createdAt
        updatedBy
        updatedAt
      }
    }`,
    { orgId: organizationId, archived, limit: limit + 1, offset },
  );

  let rows = res.leads ?? [];
  const hasMore = rows.length > limit;
  if (hasMore) rows = rows.slice(0, limit);
  if (opts.status) rows = rows.filter((l) => l.status === opts.status);
  if (opts.priority) rows = rows.filter((l) => l.priority === opts.priority);

  return {
    items: rows.map(serializeLead),
    nextCursor: hasMore ? String(offset + limit) : null,
  };
}

export async function getLeadDetail(ctx: AuthContext, organizationId: string, leadId: string) {
  await requireOrgPermission(ctx, organizationId, 'leads.view');
  const res = await gqlRead<{
    lead: SqlLead | null;
    leadNotes: Array<{
      id: string;
      organizationId: string;
      leadId: string;
      content: string;
      authorId: string;
      authorName: string;
      createdAt: string;
    }>;
  }>(
    `query ServerGetLead($leadId: UUID!) {
      lead(id: $leadId) {
        id
        organizationId
        name
        companyName
        contactPerson
        email
        phone
        whatsapp
        source
        status
        priority
        assignedToUid
        assignedToName
        description
        tagsJson
        archived
        lastContactedAt
        createdBy
        createdAt
        updatedBy
        updatedAt
      }
      leadNotes(where: { leadId: { eq: $leadId } }, orderBy: [{ createdAt: DESC }]) {
        id
        organizationId
        leadId
        content
        authorId
        authorName
        createdAt
      }
    }`,
    { leadId },
  );

  if (!res.lead || res.lead.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Lead not found.');
  }
  return {
    ...serializeLead(res.lead),
    notes: res.leadNotes ?? [],
  };
}

export async function createLead(
  ctx: AuthContext,
  organizationId: string,
  input: z.infer<typeof createLeadSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'leads.create');

  const countRes = await gqlRead<{
    organization: { maxLeads: number } | null;
    leads: Array<{ _count: number }>;
  }>(
    `query ServerCheckLeadLimit($orgId: UUID!) {
      organization(id: $orgId) { maxLeads }
      leads(where: { organizationId: { eq: $orgId } }) { _count }
    }`,
    { orgId: organizationId },
  );

  const maxLeads = countRes.organization?.maxLeads ?? 5000;
  const totalLeads = countRes.leads?.[0]?._count ?? 0;
  if (totalLeads >= maxLeads) {
    throw new ApiError(429, 'RATE_LIMITED', `Lead limit reached (${maxLeads}).`);
  }

  const inserted = await gqlWrite<{ lead_insert: { id: string } }>(
    `mutation ServerCreateLead(
      $orgId: UUID!
      $name: String!
      $companyName: String!
      $contactPerson: String!
      $email: String!
      $phone: String!
      $whatsapp: String!
      $source: String!
      $status: String!
      $priority: String!
      $assignedToUid: String
      $assignedToName: String
      $description: String!
      $tagsJson: String!
      $actorUid: String!
    ) {
      lead_insert(
        data: {
          organizationId: $orgId
          name: $name
          companyName: $companyName
          contactPerson: $contactPerson
          email: $email
          phone: $phone
          whatsapp: $whatsapp
          source: $source
          status: $status
          priority: $priority
          assignedToUid: $assignedToUid
          assignedToName: $assignedToName
          description: $description
          tagsJson: $tagsJson
          archived: false
          createdBy: $actorUid
          updatedBy: $actorUid
        }
      )
    }`,
    {
      orgId: organizationId,
      name: input.name,
      companyName: input.companyName,
      contactPerson: input.contactPerson,
      email: input.email,
      phone: input.phone,
      whatsapp: input.whatsapp,
      source: input.source,
      status: input.status,
      priority: input.priority,
      assignedToUid: input.assignedToUid ?? null,
      assignedToName: input.assignedToName ?? null,
      description: input.description,
      tagsJson: JSON.stringify(input.tags),
      actorUid: ctx.uid,
    },
  );

  const leadId = inserted.lead_insert.id;
  await recordActivity(organizationId, {
    action: 'lead.created',
    entityType: 'lead',
    entityId: leadId,
    leadId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} created lead ${input.name}`,
  });

  return getLeadDetail(ctx, organizationId, leadId);
}

export async function updateLead(
  ctx: AuthContext,
  organizationId: string,
  leadId: string,
  input: z.infer<typeof updateLeadSchema>,
) {
  const member = await requireOrgPermission(ctx, organizationId, 'leads.update');
  if (input.assignedToUid !== undefined && !member.permissions.includes('leads.assign')) {
    throw new ApiError(403, 'FORBIDDEN', 'Missing leads.assign permission.');
  }
  if (input.archived !== undefined && !member.permissions.includes('leads.archive')) {
    throw new ApiError(403, 'FORBIDDEN', 'Missing leads.archive permission.');
  }

  const currentRes = await gqlRead<{ lead: SqlLead | null }>(
    `query ServerGetLeadBeforeUpdate($leadId: UUID!) {
      lead(id: $leadId) {
        id organizationId name status assignedToUid assignedToName archived
      }
    }`,
    { leadId },
  );

  const current = currentRes.lead;
  if (!current || current.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Lead not found.');
  }

  const vars: Record<string, unknown> = { id: leadId, updatedBy: ctx.uid };
  if (input.name !== undefined) vars.name = input.name;
  if (input.companyName !== undefined) vars.companyName = input.companyName;
  if (input.contactPerson !== undefined) vars.contactPerson = input.contactPerson;
  if (input.email !== undefined) vars.email = input.email;
  if (input.phone !== undefined) vars.phone = input.phone;
  if (input.whatsapp !== undefined) vars.whatsapp = input.whatsapp;
  if (input.source !== undefined) vars.source = input.source;
  if (input.status !== undefined) vars.status = input.status;
  if (input.priority !== undefined) vars.priority = input.priority;
  if (input.assignedToUid !== undefined) vars.assignedToUid = input.assignedToUid;
  if (input.assignedToName !== undefined) vars.assignedToName = input.assignedToName;
  if (input.description !== undefined) vars.description = input.description;
  if (input.tags !== undefined) vars.tagsJson = JSON.stringify(input.tags);
  if (input.archived !== undefined) vars.archived = input.archived;

  await gqlWrite(
    `mutation ServerUpdateLead(
      $id: UUID!
      $name: String
      $companyName: String
      $contactPerson: String
      $email: String
      $phone: String
      $whatsapp: String
      $source: String
      $status: String
      $priority: String
      $assignedToUid: String
      $assignedToName: String
      $description: String
      $tagsJson: String
      $archived: Boolean
      $updatedBy: String!
    ) {
      lead_update(
        id: $id
        data: {
          name: $name
          companyName: $companyName
          contactPerson: $contactPerson
          email: $email
          phone: $phone
          whatsapp: $whatsapp
          source: $source
          status: $status
          priority: $priority
          assignedToUid: $assignedToUid
          assignedToName: $assignedToName
          description: $description
          tagsJson: $tagsJson
          archived: $archived
          updatedBy: $updatedBy
          updatedAt_expr: "request.time"
        }
      )
    }`,
    vars,
  );

  if (input.name && input.name !== current.name) {
    await gqlWrite(
      `mutation SyncLeadNameOnProjects($leadId: UUID!, $leadName: String!) {
        project_updateMany(where: { leadId: { eq: $leadId } }, data: { leadName: $leadName })
      }`,
      { leadId, leadName: input.name },
    );
  }

  const label = input.name ?? current.name;
  if (input.archived !== undefined && input.archived !== current.archived) {
    await recordActivity(organizationId, {
      action: input.archived ? 'lead.archived' : 'lead.restored',
      entityType: 'lead',
      entityId: leadId,
      leadId,
      actorId: ctx.uid,
      actorName: ctx.name,
      summary: `${ctx.name} ${input.archived ? 'archived' : 'restored'} ${label}`,
    });
  } else if (input.status !== undefined && input.status !== current.status) {
    await recordActivity(organizationId, {
      action: 'lead.status_changed',
      entityType: 'lead',
      entityId: leadId,
      leadId,
      actorId: ctx.uid,
      actorName: ctx.name,
      summary: `${ctx.name} moved ${label} to ${input.status}`,
    });
  } else if (input.assignedToUid !== undefined && input.assignedToUid !== current.assignedToUid) {
    await recordActivity(organizationId, {
      action: input.assignedToUid ? 'lead.assigned' : 'lead.unassigned',
      entityType: 'lead',
      entityId: leadId,
      leadId,
      actorId: ctx.uid,
      actorName: ctx.name,
      summary: input.assignedToUid
        ? `${ctx.name} assigned ${label} to ${input.assignedToName || 'a member'}`
        : `${ctx.name} unassigned ${label}`,
    });
  } else {
    await recordActivity(organizationId, {
      action: 'lead.updated',
      entityType: 'lead',
      entityId: leadId,
      leadId,
      actorId: ctx.uid,
      actorName: ctx.name,
      summary: `${ctx.name} updated ${label}`,
    });
  }

  return getLeadDetail(ctx, organizationId, leadId);
}

export async function addLeadNote(
  ctx: AuthContext,
  organizationId: string,
  leadId: string,
  input: z.infer<typeof createLeadNoteSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'leads.notes');
  const leadRes = await gqlRead<{ lead: { id: string; organizationId: string; name: string } | null }>(
    `query CheckLeadForNote($id: UUID!) { lead(id: $id) { id organizationId name } }`,
    { id: leadId },
  );
  if (!leadRes.lead || leadRes.lead.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Lead not found.');
  }

  const inserted = await gqlWrite<{ leadNote_insert: { id: string } }>(
    `mutation ServerInsertLeadNote($orgId: UUID!, $leadId: UUID!, $content: String!, $authorId: String!, $authorName: String!) {
      leadNote_insert(
        data: {
          organizationId: $orgId
          leadId: $leadId
          content: $content
          authorId: $authorId
          authorName: $authorName
        }
      )
    }`,
    {
      orgId: organizationId,
      leadId,
      content: input.content,
      authorId: ctx.uid,
      authorName: ctx.name,
    },
  );

  await recordActivity(organizationId, {
    action: 'lead.note_added',
    entityType: 'lead',
    entityId: leadId,
    leadId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} added a note on ${leadRes.lead.name}`,
  });

  return { id: inserted.leadNote_insert.id, content: input.content };
}

export async function deleteLeadNote(
  ctx: AuthContext,
  organizationId: string,
  leadId: string,
  noteId: string,
) {
  await requireOrgPermission(ctx, organizationId, 'leads.notes');
  const res = await gqlRead<{
    leadNote: { id: string; organizationId: string; leadId: string; authorId: string } | null;
  }>(
    `query CheckNote($id: UUID!) { leadNote(id: $id) { id organizationId leadId authorId } }`,
    { id: noteId },
  );
  if (!res.leadNote || res.leadNote.organizationId !== organizationId || res.leadNote.leadId !== leadId) {
    throw new ApiError(404, 'NOT_FOUND', 'Lead note not found.');
  }
  await gqlWrite(`mutation ServerDeleteNote($id: UUID!) { leadNote_delete(id: $id) }`, { id: noteId });
  return { deleted: true };
}

export async function deleteLeadCascade(
  ctx: AuthContext,
  organizationId: string,
  leadId: string,
) {
  await requireOrgPermission(ctx, organizationId, 'leads.delete');
  const res = await gqlRead<{ lead: { id: string; organizationId: string; name: string } | null }>(
    `query CheckLeadDelete($id: UUID!) { lead(id: $id) { id organizationId name } }`,
    { id: leadId },
  );
  if (!res.lead || res.lead.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Lead not found.');
  }

  const projectsRes = await gqlRead<{ projects: Array<{ id: string }> }>(
    `query ListLeadProjectsForDelete($leadId: UUID!) {
      projects(where: { leadId: { eq: $leadId } }) { id }
    }`,
    { leadId },
  );
  for (const proj of projectsRes.projects ?? []) {
    await gqlWrite(
      `mutation ClearProjMembers($projectId: UUID!) {
        projectMember_deleteMany(where: { projectId: { eq: $projectId } })
      }`,
      { projectId: proj.id },
    );
  }

  await gqlWrite(
    `mutation ServerCascadeDeleteLead($leadId: UUID!) {
      aiAnalysis_deleteMany(where: { leadId: { eq: $leadId } })
      project_deleteMany(where: { leadId: { eq: $leadId } })
      leadNote_deleteMany(where: { leadId: { eq: $leadId } })
      lead_delete(id: $leadId)
    }`,
    { leadId },
  );

  await recordActivity(organizationId, {
    action: 'lead.deleted',
    entityType: 'lead',
    entityId: leadId,
    leadId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} permanently deleted lead "${res.lead.name}"`,
  });

  return { deleted: true };
}
