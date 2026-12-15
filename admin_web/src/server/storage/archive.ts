import 'server-only';
import { gqlRead } from '../firebase/admin.ts';
import { normalizeProjectPlan } from '../../lib/plans/normalize.ts';
import { renderAnalysisText, renderPlanHtml, renderPlanText } from '../../lib/plans/render.ts';
import { deleteStoragePrefix, uploadStorageObject } from './gcs.ts';
import {
  buildClientFolderPath,
  buildMeetingFolderPath,
  buildMemberFolderPath,
  buildOrgRootPath,
  buildPlanFolderPath,
  buildProjectFolderPath,
  buildReadableMeetingAudioPath,
  buildTeamFolderPath,
  extractMeetingFolderFromAudioPath,
  type ClientEntityRef,
  type NamedEntityRef,
} from './policy.ts';

async function writeText(path: string, content: string, contentType: string): Promise<void> {
  await uploadStorageObject(path, Buffer.from(content, 'utf8'), contentType);
}

async function writeJson(path: string, data: unknown): Promise<void> {
  await writeText(path, `${JSON.stringify(data, null, 2)}\n`, 'application/json; charset=utf-8');
}

async function safeSync(label: string, fn: () => Promise<void>): Promise<void> {
  if (process.env.NODE_ENV === 'test') return;
  try {
    await fn();
  } catch (err) {
    console.warn(`[storage-archive] ${label} failed:`, err instanceof Error ? err.message : err);
  }
}

async function fetchOrgMeta(organizationId: string) {
  const res = await gqlRead<{
    organization: {
      id: string;
      name: string;
      slug: string;
      ownerUid: string;
      plan: string;
      status: string;
      industry: string;
      website: string;
      phone: string;
      address: string;
      description: string;
      maxMembers: number;
      maxLeads: number;
      createdAt: string;
      updatedAt: string;
    } | null;
  }>(
    `query ArchiveGetOrg($id: UUID!) {
      organization(id: $id) {
        id name slug ownerUid plan status industry website phone address description maxMembers maxLeads createdAt updatedAt
      }
    }`,
    { id: organizationId },
  );
  return res.organization;
}

/** Resolves the human-readable audio upload path for a meeting. */
export async function resolveMeetingAudioUploadPath(
  organizationId: string,
  meetingId: string,
  fileName: string,
): Promise<string> {
  const res = await gqlRead<{
    organization: { id: string; name: string } | null;
    meeting: {
      id: string;
      title: string;
      createdAt: string;
      lead: { id: string; name: string; companyName: string } | null;
      project: { id: string; name: string } | null;
    } | null;
  }>(
    `query ArchiveResolveAudioPath($orgId: UUID!, $meetingId: UUID!) {
      organization(id: $orgId) { id name }
      meeting(id: $meetingId) {
        id title createdAt
        lead { id name companyName }
        project { id name }
      }
    }`,
    { orgId: organizationId, meetingId },
  );

  const org: NamedEntityRef = res.organization ?? { id: organizationId, name: 'Organization' };
  const meeting = res.meeting ?? {
    id: meetingId,
    title: 'Meeting',
    createdAt: new Date().toISOString(),
    lead: null,
    project: null,
  };

  return buildReadableMeetingAudioPath(
    org,
    { id: meeting.id, title: meeting.title, date: meeting.createdAt },
    fileName,
    { lead: meeting.lead, project: meeting.project },
  );
}

/** Syncs `<Org>/organization.json` and `<Org>/organization.md`. */
export async function syncOrganizationArchive(organizationId: string): Promise<void> {
  await safeSync(`org:${organizationId}`, async () => {
    const org = await fetchOrgMeta(organizationId);
    if (!org) return;
    const root = buildOrgRootPath(org);
    const md = [
      `# ${org.name}`,
      '',
      `- **ID:** ${org.id}`,
      `- **Slug:** ${org.slug}`,
      `- **Plan:** ${org.plan}`,
      `- **Status:** ${org.status}`,
      org.industry ? `- **Industry:** ${org.industry}` : '',
      org.website ? `- **Website:** ${org.website}` : '',
      org.phone ? `- **Phone:** ${org.phone}` : '',
      org.address ? `- **Address:** ${org.address}` : '',
      `- **Limits:** ${org.maxMembers} members · ${org.maxLeads} leads`,
      `- **Created:** ${org.createdAt}`,
      `- **Updated:** ${org.updatedAt}`,
      org.description ? `\n## Description\n\n${org.description}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    await Promise.all([
      writeJson(`${root}/organization.json`, org),
      writeText(`${root}/organization.md`, `${md}\n`, 'text/markdown; charset=utf-8'),
    ]);
  });
}

/** Syncs `<Org>/team/team-directory.{json,md}` and per-member `<Org>/team/<Name (uid)>/member.{json,md}`. */
export async function syncTeamArchive(organizationId: string): Promise<void> {
  await safeSync(`team:${organizationId}`, async () => {
    const res = await gqlRead<{
      organization: { id: string; name: string } | null;
      organizationMembers: Array<{
        userUid: string;
        role: string;
        status: string;
        joinedAt: string;
        updatedAt: string;
        user: { uid: string; name: string; email: string; phone: string; status: string } | null;
      }>;
      invitations: Array<{
        id: string;
        email: string;
        role: string;
        status: string;
        createdAt: string;
        expiresAt: string;
      }>;
    }>(
      `query ArchiveGetTeam($orgId: UUID!) {
        organization(id: $orgId) { id name }
        organizationMembers(where: { organizationId: { eq: $orgId } }) {
          userUid role status joinedAt updatedAt
          user { uid name email phone status }
        }
        invitations(where: { organizationId: { eq: $orgId }, status: { eq: "pending" } }) {
          id email role status createdAt expiresAt
        }
      }`,
      { orgId: organizationId },
    );

    const org = res.organization;
    if (!org) return;

    const teamDir = buildTeamFolderPath(org);
    const members = (res.organizationMembers ?? []).map((m) => ({
      uid: m.userUid,
      name: m.user?.name || m.user?.email || m.userUid,
      email: m.user?.email || '',
      phone: m.user?.phone || '',
      role: m.role,
      status: m.status,
      joinedAt: m.joinedAt,
      updatedAt: m.updatedAt,
    }));
    const pendingInvitations = res.invitations ?? [];

    const dirMdLines = [
      `# ${org.name} — Team Directory`,
      '',
      `Total members: ${members.length} · Pending invitations: ${pendingInvitations.length}`,
      '',
      '## Members',
      '',
      '| Name | Email | Role | Status | Joined |',
      '| --- | --- | --- | --- | --- |',
      ...members.map(
        (m) => `| ${m.name} | ${m.email || '—'} | ${m.role} | ${m.status} | ${m.joinedAt.slice(0, 10)} |`,
      ),
    ];
    if (pendingInvitations.length) {
      dirMdLines.push(
        '',
        '## Pending Invitations',
        '',
        ...pendingInvitations.map((i) => `- ${i.email} (${i.role}) — expires ${i.expiresAt.slice(0, 10)}`),
      );
    }

    const uploads: Array<Promise<void>> = [
      writeJson(`${teamDir}/team-directory.json`, {
        organizationId: org.id,
        organizationName: org.name,
        updatedAt: new Date().toISOString(),
        members,
        pendingInvitations,
      }),
      writeText(`${teamDir}/team-directory.md`, `${dirMdLines.join('\n')}\n`, 'text/markdown; charset=utf-8'),
    ];

    for (const m of members) {
      const folder = buildMemberFolderPath(org, { uid: m.uid, name: m.name });
      const memberMd = [
        `# ${m.name}`,
        '',
        `- **UID:** ${m.uid}`,
        `- **Email:** ${m.email || '—'}`,
        m.phone ? `- **Phone:** ${m.phone}` : '',
        `- **Role:** ${m.role}`,
        `- **Status:** ${m.status}`,
        `- **Joined:** ${m.joinedAt}`,
      ]
        .filter(Boolean)
        .join('\n');
      uploads.push(
        writeJson(`${folder}/member.json`, m),
        writeText(`${folder}/member.md`, `${memberMd}\n`, 'text/markdown; charset=utf-8'),
      );
    }

    await Promise.all(uploads);
  });
}

export async function removeMemberArchive(
  organizationId: string,
  member: { uid: string; name: string },
): Promise<void> {
  await safeSync(`member-del:${member.uid}`, async () => {
    const org = await fetchOrgMeta(organizationId);
    if (!org) return;
    await deleteStoragePrefix(buildMemberFolderPath(org, member));
    await syncTeamArchive(organizationId);
  });
}

/** Syncs `<Org>/clients/<Client>/client.{json,md}` and `notes.{json,md}`. */
export async function syncClientArchive(organizationId: string, leadId: string): Promise<void> {
  await safeSync(`client:${leadId}`, async () => {
    const res = await gqlRead<{
      organization: { id: string; name: string } | null;
      lead: {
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
        description: string;
        tags: string[];
        archived: boolean;
        lastContactedAt: string | null;
        createdAt: string;
        updatedAt: string;
        assignedTo: { uid: string; name: string; email: string } | null;
      } | null;
      leadNotes: Array<{
        id: string;
        content: string;
        createdAt: string;
        author: { uid: string; name: string; email: string } | null;
      }>;
    }>(
      `query ArchiveGetClient($orgId: UUID!, $leadId: UUID!) {
        organization(id: $orgId) { id name }
        lead(id: $leadId) {
          id organizationId name companyName contactPerson email phone whatsapp source status priority
          description tags archived lastContactedAt createdAt updatedAt
          assignedTo { uid name email }
        }
        leadNotes(where: { leadId: { eq: $leadId } }, orderBy: [{ createdAt: DESC }]) {
          id content createdAt
          author { uid name email }
        }
      }`,
      { orgId: organizationId, leadId },
    );

    const org = res.organization;
    const lead = res.lead;
    if (!org || !lead || lead.organizationId !== organizationId) return;

    const folder = buildClientFolderPath(org, lead);
    const notes = (res.leadNotes ?? []).map((n) => ({
      id: n.id,
      content: n.content,
      authorName: n.author?.name || n.author?.email || 'Team member',
      authorUid: n.author?.uid || null,
      createdAt: n.createdAt,
    }));

    const clientMd = [
      `# ${lead.companyName || lead.name}`,
      '',
      `- **Lead Name:** ${lead.name}`,
      lead.companyName ? `- **Company:** ${lead.companyName}` : '',
      lead.contactPerson ? `- **Contact Person:** ${lead.contactPerson}` : '',
      lead.email ? `- **Email:** ${lead.email}` : '',
      lead.phone ? `- **Phone:** ${lead.phone}` : '',
      lead.whatsapp ? `- **WhatsApp:** ${lead.whatsapp}` : '',
      `- **Status:** ${lead.status} · **Priority:** ${lead.priority} · **Source:** ${lead.source}`,
      lead.assignedTo ? `- **Assigned To:** ${lead.assignedTo.name} (${lead.assignedTo.email})` : '',
      lead.tags?.length ? `- **Tags:** ${lead.tags.join(', ')}` : '',
      `- **Created:** ${lead.createdAt}`,
      `- **Updated:** ${lead.updatedAt}`,
      lead.description ? `\n## Description\n\n${lead.description}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const notesMd = notes.length
      ? [
          `# Notes — ${lead.companyName || lead.name}`,
          '',
          ...notes.flatMap((n) => [`### ${n.createdAt.slice(0, 16).replace('T', ' ')} — ${n.authorName}`, '', n.content, '']),
        ].join('\n')
      : `# Notes — ${lead.companyName || lead.name}\n\nNo notes recorded yet.\n`;

    await Promise.all([
      writeJson(`${folder}/client.json`, lead),
      writeText(`${folder}/client.md`, `${clientMd}\n`, 'text/markdown; charset=utf-8'),
      writeJson(`${folder}/notes.json`, notes),
      writeText(`${folder}/notes.md`, notesMd, 'text/markdown; charset=utf-8'),
    ]);
  });
}

export async function deleteClientArchive(
  organizationId: string,
  lead: ClientEntityRef,
): Promise<void> {
  await safeSync(`client-del:${lead.id}`, async () => {
    const org = await fetchOrgMeta(organizationId);
    if (!org) return;
    await deleteStoragePrefix(buildClientFolderPath(org, lead));
  });
}

/** Syncs `<Org>/projects/<Project>/project.{json,md}`. */
export async function syncProjectArchive(organizationId: string, projectId: string): Promise<void> {
  await safeSync(`project:${projectId}`, async () => {
    const res = await gqlRead<{
      organization: { id: string; name: string } | null;
      project: {
        id: string;
        organizationId: string;
        name: string;
        description: string;
        category: string;
        status: string;
        objectives: string;
        scope: string;
        deliverables: string;
        budget: number | null;
        currency: string;
        timeline: string;
        technologies: string[];
        overview: string;
        createdAt: string;
        updatedAt: string;
        lead: { id: string; name: string; companyName: string } | null;
        projectMembers_on_project: Array<{
          userUid: string;
          roleTag: string;
          user: { name: string; email: string } | null;
        }>;
      } | null;
    }>(
      `query ArchiveGetProject($orgId: UUID!, $projectId: UUID!) {
        organization(id: $orgId) { id name }
        project(id: $projectId) {
          id organizationId name description category status objectives scope deliverables
          budget currency timeline technologies overview createdAt updatedAt
          lead { id name companyName }
          projectMembers_on_project { userUid roleTag user { name email } }
        }
      }`,
      { orgId: organizationId, projectId },
    );

    const org = res.organization;
    const project = res.project;
    if (!org || !project || project.organizationId !== organizationId) return;

    const folder = buildProjectFolderPath(org, project);
    const team = (project.projectMembers_on_project ?? []).map((m) => ({
      uid: m.userUid,
      name: m.user?.name || m.user?.email || m.userUid,
      email: m.user?.email || '',
      roleTag: m.roleTag,
    }));

    const md = [
      `# ${project.name}`,
      '',
      project.lead ? `- **Client:** ${project.lead.companyName || project.lead.name}` : '',
      `- **Status:** ${project.status} · **Category:** ${project.category}`,
      project.budget != null ? `- **Budget:** ${project.currency} ${project.budget}` : '',
      project.timeline ? `- **Timeline:** ${project.timeline}` : '',
      project.technologies?.length ? `- **Technologies:** ${project.technologies.join(', ')}` : '',
      team.length ? `- **Assigned Team:** ${team.map((t) => `${t.name} (${t.roleTag})`).join(', ')}` : '',
      `- **Created:** ${project.createdAt}`,
      `- **Updated:** ${project.updatedAt}`,
      project.description ? `\n## Description\n\n${project.description}` : '',
      project.objectives ? `\n## Objectives\n\n${project.objectives}` : '',
      project.scope ? `\n## Scope\n\n${project.scope}` : '',
      project.deliverables ? `\n## Deliverables\n\n${project.deliverables}` : '',
      project.overview ? `\n## Overview\n\n${project.overview}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    await Promise.all([
      writeJson(`${folder}/project.json`, { ...project, assignedTeam: team }),
      writeText(`${folder}/project.md`, `${md}\n`, 'text/markdown; charset=utf-8'),
    ]);
  });
}

export async function deleteProjectArchive(
  organizationId: string,
  project: NamedEntityRef,
): Promise<void> {
  await safeSync(`project-del:${project.id}`, async () => {
    const org = await fetchOrgMeta(organizationId);
    if (!org) return;
    await deleteStoragePrefix(buildProjectFolderPath(org, project));
  });
}

/**
 * Syncs meeting metadata, transcripts (`transcript.txt`, `transcript.json`, plus any
 * translated languages), and AI analysis (`analysis.md`, `analysis.json`) alongside the audio folder.
 */
export async function syncMeetingArchive(organizationId: string, meetingId: string): Promise<void> {
  await safeSync(`meeting:${meetingId}`, async () => {
    const res = await gqlRead<{
      organization: { id: string; name: string } | null;
      meeting: {
        id: string;
        organizationId: string;
        title: string;
        status: string;
        source: string;
        language: string;
        durationSeconds: number;
        summary: string;
        audioStoragePath: string | null;
        audioFileName: string | null;
        audioMimeType: string | null;
        audioBytes: number | null;
        createdAt: string;
        updatedAt: string;
        lead: { id: string; name: string; companyName: string } | null;
        project: { id: string; name: string } | null;
        createdBy: { uid: string; name: string; email: string } | null;
        meetingTranscripts_on_meeting: Array<{
          language: string;
          isPrimary: boolean;
          transcript: Record<string, unknown>;
          provider: string;
          model: string;
          updatedAt: string;
        }>;
        aiAnalyses_on_meeting: Array<{
          id: string;
          title: string;
          language: string;
          provider: string;
          transcriptionModel: string | null;
          analysisModel: string;
          analysis: Record<string, unknown>;
          createdAt: string;
        }>;
      } | null;
    }>(
      `query ArchiveGetMeeting($orgId: UUID!, $meetingId: UUID!) {
        organization(id: $orgId) { id name }
        meeting(id: $meetingId) {
          id organizationId title status source language durationSeconds summary
          audioStoragePath audioFileName audioMimeType audioBytes createdAt updatedAt
          lead { id name companyName }
          project { id name }
          createdBy { uid name email }
          meetingTranscripts_on_meeting {
            language isPrimary transcript provider model updatedAt
          }
          aiAnalyses_on_meeting(orderBy: [{ createdAt: DESC }], limit: 1) {
            id title language provider transcriptionModel analysisModel analysis createdAt
          }
        }
      }`,
      { orgId: organizationId, meetingId },
    );

    const org = res.organization;
    const meeting = res.meeting;
    if (!org || !meeting || meeting.organizationId !== organizationId) return;

    // Keep transcripts & analyses right next to the uploaded audio folder if it already uses the readable layout.
    const folder =
      extractMeetingFolderFromAudioPath(meeting.audioStoragePath) ??
      buildMeetingFolderPath(
        org,
        { id: meeting.id, title: meeting.title, date: meeting.createdAt },
        { lead: meeting.lead, project: meeting.project },
      );

    const meetingMd = [
      `# ${meeting.title}`,
      '',
      `- **Date:** ${meeting.createdAt}`,
      `- **Status:** ${meeting.status} · **Source:** ${meeting.source} · **Language:** ${meeting.language}`,
      meeting.durationSeconds ? `- **Duration:** ${meeting.durationSeconds}s` : '',
      meeting.lead ? `- **Client:** ${meeting.lead.companyName || meeting.lead.name}` : '',
      meeting.project ? `- **Project:** ${meeting.project.name}` : '',
      meeting.createdBy ? `- **Recorded By:** ${meeting.createdBy.name} (${meeting.createdBy.email})` : '',
      meeting.audioFileName ? `- **Audio File:** audio/${meeting.audioFileName}` : '',
      meeting.summary ? `\n## Summary\n\n${meeting.summary}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const uploads: Array<Promise<void>> = [
      writeJson(`${folder}/meeting.json`, {
        id: meeting.id,
        organizationId: meeting.organizationId,
        title: meeting.title,
        status: meeting.status,
        source: meeting.source,
        language: meeting.language,
        durationSeconds: meeting.durationSeconds,
        summary: meeting.summary,
        audioStoragePath: meeting.audioStoragePath,
        audioFileName: meeting.audioFileName,
        audioMimeType: meeting.audioMimeType,
        audioBytes: meeting.audioBytes,
        lead: meeting.lead,
        project: meeting.project,
        createdBy: meeting.createdBy,
        createdAt: meeting.createdAt,
        updatedAt: meeting.updatedAt,
      }),
      writeText(`${folder}/meeting.md`, `${meetingMd}\n`, 'text/markdown; charset=utf-8'),
    ];

    const transcripts = meeting.meetingTranscripts_on_meeting ?? [];
    const primaryTx = transcripts.find((t) => t.isPrimary) ?? transcripts[0] ?? null;
    if (primaryTx) {
      const fullText = String(primaryTx.transcript?.fullText ?? '').trim();
      const txHeader = `${meeting.title} (${primaryTx.language})\nDate: ${meeting.createdAt}\n\n`;
      uploads.push(
        writeText(`${folder}/transcript.txt`, `${txHeader}${fullText}\n`, 'text/plain; charset=utf-8'),
        writeJson(`${folder}/transcript.json`, {
          meetingId: meeting.id,
          language: primaryTx.language,
          provider: primaryTx.provider,
          model: primaryTx.model,
          updatedAt: primaryTx.updatedAt,
          transcript: primaryTx.transcript,
        }),
      );
      for (const extra of transcripts) {
        if (extra === primaryTx) continue;
        const langKey = extra.language.replace(/[^a-z0-9_-]/gi, '') || 'alt';
        const altText = String(extra.transcript?.fullText ?? '').trim();
        uploads.push(
          writeText(
            `${folder}/transcript-${langKey}.txt`,
            `${meeting.title} (${extra.language})\nDate: ${meeting.createdAt}\n\n${altText}\n`,
            'text/plain; charset=utf-8',
          ),
          writeJson(`${folder}/transcript-${langKey}.json`, {
            meetingId: meeting.id,
            language: extra.language,
            provider: extra.provider,
            model: extra.model,
            updatedAt: extra.updatedAt,
            transcript: extra.transcript,
          }),
        );
      }
    }

    const latestAnalysis = meeting.aiAnalyses_on_meeting?.[0] ?? null;
    if (latestAnalysis && latestAnalysis.analysis) {
      const rendered = renderAnalysisText(latestAnalysis.analysis, {
        meetingTitle: meeting.title,
        projectName: meeting.project?.name,
      });
      uploads.push(
        writeText(`${folder}/analysis.md`, `${rendered}\n`, 'text/markdown; charset=utf-8'),
        writeJson(`${folder}/analysis.json`, {
          id: latestAnalysis.id,
          meetingId: meeting.id,
          title: latestAnalysis.title,
          language: latestAnalysis.language,
          provider: latestAnalysis.provider,
          transcriptionModel: latestAnalysis.transcriptionModel,
          analysisModel: latestAnalysis.analysisModel,
          createdAt: latestAnalysis.createdAt,
          analysis: latestAnalysis.analysis,
        }),
      );
    }

    await Promise.all(uploads);
  });
}

/** Storage folder holding a meeting's archive files (next to its audio, else by client/project). */
export async function getMeetingArchiveFolder(organizationId: string, meetingId: string): Promise<string | null> {
  if (process.env.NODE_ENV === 'test') return null;
  try {
    const res = await gqlRead<{
      organization: { id: string; name: string } | null;
      meeting: {
        id: string;
        organizationId: string;
        title: string;
        createdAt: string;
        audioStoragePath: string | null;
        lead: { id: string; name: string; companyName: string } | null;
        project: { id: string; name: string } | null;
      } | null;
    }>(
      `query ArchiveMeetingFolder($orgId: UUID!, $meetingId: UUID!) {
        organization(id: $orgId) { id name }
        meeting(id: $meetingId) {
          id organizationId title createdAt audioStoragePath
          lead { id name companyName }
          project { id name }
        }
      }`,
      { orgId: organizationId, meetingId },
    );
    const { organization: org, meeting } = res;
    if (!org || !meeting || meeting.organizationId !== organizationId) return null;
    return (
      extractMeetingFolderFromAudioPath(meeting.audioStoragePath) ??
      buildMeetingFolderPath(
        org,
        { id: meeting.id, title: meeting.title, date: meeting.createdAt },
        { lead: meeting.lead, project: meeting.project },
      )
    );
  } catch {
    return null;
  }
}

/**
 * After a meeting moved to another project: its archive folder (which follows the client/project
 * unless the audio already fixed it) may have changed. Removes the previous folder once the new one is written.
 */
export async function dropMovedMeetingArchive(
  organizationId: string,
  meetingId: string,
  previousFolder: string | null,
): Promise<void> {
  if (!previousFolder) return;
  await safeSync(`meeting-move:${meetingId}`, async () => {
    const next = await getMeetingArchiveFolder(organizationId, meetingId);
    if (next && next !== previousFolder) await deleteStoragePrefix(previousFolder);
  });
}

export async function deleteMeetingArchive(
  organizationId: string,
  meeting: {
    id: string;
    title: string;
    createdAt?: string | null;
    audioStoragePath?: string | null;
    lead?: ClientEntityRef | null;
    project?: NamedEntityRef | null;
  },
): Promise<void> {
  await safeSync(`meeting-del:${meeting.id}`, async () => {
    const folderFromAudio = extractMeetingFolderFromAudioPath(meeting.audioStoragePath);
    if (folderFromAudio) {
      await deleteStoragePrefix(folderFromAudio);
      return;
    }
    const org = await fetchOrgMeta(organizationId);
    if (!org) return;
    const computed = buildMeetingFolderPath(
      org,
      { id: meeting.id, title: meeting.title, date: meeting.createdAt },
      { lead: meeting.lead, project: meeting.project },
    );
    await deleteStoragePrefix(computed);
  });
}

/** Syncs `<Org>/projects/<Project>/plans/<Title> v<N> (<id>)/plan.{md,html,json}`. */
export async function syncPlanArchive(
  organizationId: string,
  projectId: string,
  planId: string,
): Promise<void> {
  await safeSync(`plan:${planId}`, async () => {
    const res = await gqlRead<{
      organization: { id: string; name: string } | null;
      project: { id: string; name: string } | null;
      projectPlan: {
        id: string;
        organizationId: string;
        projectId: string;
        version: number;
        title: string;
        status: string;
        instructions: string;
        provider: string;
        model: string;
        generatedBy: string;
        plan: Record<string, unknown>;
        createdAt: string;
        updatedAt: string;
      } | null;
    }>(
      `query ArchiveGetPlan($orgId: UUID!, $projectId: UUID!, $planId: UUID!) {
        organization(id: $orgId) { id name }
        project(id: $projectId) { id name }
        projectPlan(id: $planId) {
          id organizationId projectId version title status instructions provider model generatedBy
          plan createdAt updatedAt
        }
      }`,
      { orgId: organizationId, projectId, planId },
    );

    const org = res.organization;
    const project = res.project;
    const row = res.projectPlan;
    if (!org || !project || !row || row.organizationId !== organizationId) return;

    const folder = buildPlanFolderPath(org, project, {
      id: row.id,
      title: row.title,
      version: row.version,
    });
    const normalized = normalizeProjectPlan(row.plan, row.title);
    const md = renderPlanText(normalized, { projectName: project.name, version: row.version });
    const html = renderPlanHtml(normalized, { projectName: project.name, version: row.version });

    await Promise.all([
      writeText(`${folder}/plan.md`, `${md}\n`, 'text/markdown; charset=utf-8'),
      writeText(`${folder}/plan.html`, html, 'text/html; charset=utf-8'),
      writeJson(`${folder}/plan.json`, {
        id: row.id,
        projectId: row.projectId,
        projectName: project.name,
        version: row.version,
        title: row.title,
        status: row.status,
        generatedBy: row.generatedBy,
        provider: row.provider,
        model: row.model,
        instructions: row.instructions,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        plan: normalized,
      }),
    ]);
  });
}
