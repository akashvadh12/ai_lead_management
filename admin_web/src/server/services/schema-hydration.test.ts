import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hydrateActivityLogDto,
  hydrateInvitationDto,
  hydrateMeetingDto,
  hydrateOrgMemberDto,
  hydrateOrgSummary,
} from './hydration.ts';

test('hydrateOrgSummary computes memberCount, maps ownerUid -> ownerId, and merges role overrides', () => {
  const summary = hydrateOrgSummary({
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Acme Corp',
    slug: 'acme-corp',
    ownerUid: 'uid-owner',
    logoUrl: null,
    plan: 'pro',
    status: 'active',
    industry: 'SaaS',
    website: 'https://acme.test',
    phone: '',
    address: '',
    description: '',
    maxMembers: 25,
    maxLeads: 5000,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-02T00:00:00Z',
    organizationMembers_on_organization: [
      { userUid: 'uid-owner' },
      { userUid: 'uid-2' },
      { userUid: 'uid-3' },
    ],
    organizationRolePermissions_on_organization: [
      { role: 'viewer', permission: 'leads.view', allowed: false },
      { role: 'developer', permission: 'projects.view', allowed: true },
    ],
  });

  assert.equal(summary.memberCount, 3);
  assert.equal(summary.ownerId, 'uid-owner');
  assert.equal(summary.ownerUid, 'uid-owner');
  assert.deepEqual(summary.rolePermissions.viewer, []);
  assert.deepEqual(summary.rolePermissions.developer, ['projects.view']);
  assert.equal(summary.rolePermissions.sales.includes('leads.view'), true);
});

test('hydrateInvitationDto hydrates organizationName and handles null invitedBy safely', () => {
  const withInviter = hydrateInvitationDto({
    id: '11111111-1111-4111-8111-111111111111',
    organizationId: '00000000-0000-4000-8000-000000000001',
    organization: { name: 'Acme Corp' },
    email: 'alice@example.com',
    role: 'sales',
    status: 'pending',
    invitedByUid: 'uid-owner',
    invitedBy: { uid: 'uid-owner', name: 'Owner Name' },
    createdAt: '2026-01-01T00:00:00Z',
    expiresAt: '2026-01-15T00:00:00Z',
  });
  assert.equal(withInviter.organizationName, 'Acme Corp');
  assert.equal(withInviter.invitedByName, 'Owner Name');
  assert.equal(withInviter.invitedBy, 'uid-owner');

  const withoutInviter = hydrateInvitationDto({
    id: '22222222-2222-4222-8222-222222222222',
    organizationId: '00000000-0000-4000-8000-000000000001',
    organization: null,
    email: 'bob@example.com',
    role: 'viewer',
    status: 'pending',
    invitedByUid: null,
    invitedBy: null,
    createdAt: '2026-01-01T00:00:00Z',
    expiresAt: '2026-01-15T00:00:00Z',
  });
  assert.equal(withoutInviter.organizationName, '');
  assert.equal(withoutInviter.invitedByName, '');
  assert.equal(withoutInviter.invitedBy, null);
});

test('hydrateActivityLogDto handles null actor, leadId, and projectId gracefully', () => {
  const row = hydrateActivityLogDto({
    id: '33333333-3333-4333-8333-333333333333',
    organizationId: '00000000-0000-4000-8000-000000000001',
    action: 'lead.created',
    entityType: 'lead',
    entityId: 'lead-1',
    leadId: null,
    projectId: null,
    actorUid: null,
    actor: null,
    summary: 'System imported lead',
    createdAt: '2026-01-01T00:00:00Z',
  });
  assert.equal(row.actorId, null);
  assert.equal(row.actorName, '');
  assert.equal(row.leadId, null);
  assert.equal(row.projectId, null);
});

test('hydrateOrgMemberDto hydrates user profile fields and resolves permissions', () => {
  const member = hydrateOrgMemberDto(
    {
      organizationId: '00000000-0000-4000-8000-000000000001',
      userUid: 'uid-dev',
      role: 'developer',
      status: 'active',
      invitedByUid: 'uid-owner',
      joinedAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
      user: { name: 'Dev User', email: 'dev@example.com', photoUrl: null },
    },
    [{ permission: 'projects.view', allowed: true }],
    {},
  );
  assert.equal(member.userId, 'uid-dev');
  assert.equal(member.name, 'Dev User');
  assert.equal(member.email, 'dev@example.com');
  assert.deepEqual(member.permissions, ['projects.view']);

  const orphan = hydrateOrgMemberDto(
    {
      organizationId: '00000000-0000-4000-8000-000000000001',
      userUid: 'uid-orphan',
      role: 'viewer',
      status: 'inactive',
      invitedByUid: null,
      joinedAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
      user: null,
    },
    [],
    {},
  );
  assert.equal(orphan.name, '');
  assert.equal(orphan.email, '');
  assert.deepEqual(orphan.permissions, []);
});

test('hydrateMeetingDto handles null relations and hydrates transcripts + latest analysis', () => {
  const empty = hydrateMeetingDto({
    id: '44444444-4444-4444-8444-444444444444',
    organizationId: '00000000-0000-4000-8000-000000000001',
    leadId: null,
    lead: null,
    projectId: null,
    project: null,
    title: 'Discovery Call',
    status: 'recorded',
    source: 'recording',
    language: 'auto',
    durationSeconds: 120,
    summary: '',
    errorMessage: '',
    audioStoragePath: null,
    audioFileName: null,
    audioMimeType: null,
    audioBytes: null,
    createdByUid: null,
    createdBy: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    meetingTranscripts_on_meeting: [],
    aiAnalyses_on_meeting: [],
  });

  assert.equal(empty.leadName, '');
  assert.equal(empty.projectName, '');
  assert.equal(empty.createdBy, '');
  assert.equal(empty.createdByName, '');
  assert.equal(empty.transcript, null);
  assert.equal(empty.transcripts, null);
  assert.equal(empty.analysis, null);
  assert.equal(empty.analysisId, null);

  const populated = hydrateMeetingDto({
    id: '55555555-5555-4555-8555-555555555555',
    organizationId: '00000000-0000-4000-8000-000000000001',
    leadId: '66666666-6666-4666-8666-666666666666',
    lead: { name: 'Globex' },
    projectId: '77777777-7777-4777-8777-777777777777',
    project: { name: 'Portal Redesign' },
    title: 'Kickoff',
    status: 'completed',
    source: 'upload',
    language: 'en',
    durationSeconds: 600,
    summary: 'Great kickoff',
    errorMessage: '',
    audioStoragePath: 'org/x/audio.webm',
    audioFileName: 'audio.webm',
    audioMimeType: 'audio/webm',
    audioBytes: 1024,
    createdByUid: 'uid-1',
    createdBy: { name: 'Alice' },
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    meetingTranscripts_on_meeting: [
      {
        language: 'en',
        isPrimary: true,
        transcript: { text: 'Hello world', segments: [] },
        provider: 'gemini',
        model: 'gemini-3.5-transcribe',
      },
      {
        language: 'hi',
        isPrimary: false,
        transcript: { text: 'Namaste', segments: [] },
        provider: 'gemini',
        model: 'gemini-3.5-transcribe',
      },
    ],
    aiAnalyses_on_meeting: [
      {
        id: '88888888-8888-4888-8888-888888888888',
        analysis: { summary: 'Great kickoff', actionItems: [] },
        provider: 'gemini',
        transcriptionModel: 'gemini-3.5-transcribe',
        analysisModel: 'gemini-3.8-flash',
      },
    ],
  });

  assert.equal(populated.leadName, 'Globex');
  assert.equal(populated.projectName, 'Portal Redesign');
  assert.equal(populated.createdByName, 'Alice');
  assert.deepEqual(populated.transcript, { text: 'Hello world', segments: [] });
  assert.deepEqual(populated.transcripts, {
    en: { text: 'Hello world', segments: [] },
    hi: { text: 'Namaste', segments: [] },
  });
  assert.equal(populated.analysisId, '88888888-8888-4888-8888-888888888888');
  assert.deepEqual(populated.analysis, { summary: 'Great kickoff', actionItems: [] });
  assert.equal(populated.provider, 'gemini');
  assert.equal(populated.transcriptionModel, 'gemini-3.5-transcribe');
  assert.equal(populated.analysisModel, 'gemini-3.8-flash');
});
