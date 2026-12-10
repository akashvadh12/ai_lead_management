import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertValidRecordingUpload,
  buildClientFolderPath,
  buildMeetingAudioPath,
  buildMeetingFolderPath,
  buildMemberFolderPath,
  buildOrgRootPath,
  buildPlanFolderPath,
  buildProjectFolderPath,
  buildReadableMeetingAudioPath,
  extractMeetingFolderFromAudioPath,
  isOrgMeetingAudioPath,
  MAX_AUDIO_BYTES,
  sanitizeAudioFileName,
} from './policy.ts';

test('sanitizeAudioFileName strips path traversal and unsafe characters', () => {
  assert.equal(sanitizeAudioFileName('../../etc/passwd'), 'etc_passwd');
  assert.equal(sanitizeAudioFileName('Meeting #1 (final).m4a'), 'Meeting_1_final_.m4a');
  assert.equal(sanitizeAudioFileName('   '), 'recording.webm');
});

test('buildMeetingAudioPath preserves legacy org/meeting prefix', () => {
  assert.equal(
    buildMeetingAudioPath('org-1', 'meet-2', 'call audio.mp3'),
    'organizations/org-1/meetings/meet-2/call_audio.mp3',
  );
});

test('human-readable folder builders produce clean Firebase Console paths', () => {
  const org = { id: '257d2bd30f4645d69a792b974c2d3b19', name: 'Resiliencesoft' };
  const lead = { id: '9f1c2e44556677889900aabbccddeeff', name: 'Sarah Connor', companyName: 'Acme Corp' };
  const project = { id: 'aa11bb22cc33dd44ee55ff6677889900', name: 'CRM Redesign' };
  const meeting = { id: '4c8a1099887766554433221100aabbcc', title: 'Discovery Call / Phase 1', date: '2026-12-10T10:00:00Z' };
  const member = { uid: 'CWmwmMhvgiedzVO7j9dW98Y3t0y1', name: 'Dewashish Hatekar' };
  const plan = { id: '778899aabbccddeeff00112233445566', title: 'Delivery Roadmap', version: 2 };

  assert.equal(buildOrgRootPath(org), 'Resiliencesoft (257d2b)');
  assert.equal(buildMemberFolderPath(org, member), 'Resiliencesoft (257d2b)/team/Dewashish Hatekar (cwmwmm)');
  assert.equal(buildClientFolderPath(org, lead), 'Resiliencesoft (257d2b)/clients/Acme Corp - Sarah Connor (9f1c2e)');
  assert.equal(buildProjectFolderPath(org, project), 'Resiliencesoft (257d2b)/projects/CRM Redesign (aa11bb)');
  assert.equal(
    buildMeetingFolderPath(org, meeting, { lead, project }),
    'Resiliencesoft (257d2b)/clients/Acme Corp - Sarah Connor (9f1c2e)/meetings/2026-12-10 - Discovery Call Phase 1 (4c8a10)',
  );
  assert.equal(
    buildMeetingFolderPath(org, meeting, { project }),
    'Resiliencesoft (257d2b)/projects/CRM Redesign (aa11bb)/meetings/2026-12-10 - Discovery Call Phase 1 (4c8a10)',
  );
  assert.equal(
    buildMeetingFolderPath(org, meeting),
    'Resiliencesoft (257d2b)/meetings/2026-12-10 - Discovery Call Phase 1 (4c8a10)',
  );
  assert.equal(
    buildPlanFolderPath(org, project, plan),
    'Resiliencesoft (257d2b)/projects/CRM Redesign (aa11bb)/plans/Delivery Roadmap v2 (778899)',
  );

  const audioPath = buildReadableMeetingAudioPath(org, meeting, 'call recording.webm', { lead });
  assert.equal(
    audioPath,
    'Resiliencesoft (257d2b)/clients/Acme Corp - Sarah Connor (9f1c2e)/meetings/2026-12-10 - Discovery Call Phase 1 (4c8a10)/audio/call_recording.webm',
  );
  assert.equal(
    extractMeetingFolderFromAudioPath(audioPath),
    'Resiliencesoft (257d2b)/clients/Acme Corp - Sarah Connor (9f1c2e)/meetings/2026-12-10 - Discovery Call Phase 1 (4c8a10)',
  );
});

test('assertValidRecordingUpload enforces MIME allowlist and 100 MB limit', () => {
  assert.doesNotThrow(() =>
    assertValidRecordingUpload({ mimeType: 'audio/webm;codecs=opus', sizeBytes: 1024 }),
  );
  assert.throws(() =>
    assertValidRecordingUpload({ mimeType: 'application/pdf', sizeBytes: 1024 }),
  );
  assert.throws(() =>
    assertValidRecordingUpload({ mimeType: 'audio/mpeg', sizeBytes: MAX_AUDIO_BYTES + 1 }),
  );
});

test('isOrgMeetingAudioPath validates both readable and legacy paths and blocks cross-tenant access', () => {
  const orgId = '257d2bd30f4645d69a792b974c2d3b19';
  const otherOrgId = 'f6f458d65d75480c99c3f113ebb1cff9';
  const meetId = '4c8a1099887766554433221100aabbcc';
  const otherMeetId = '11223344556677889900aabbccddeeff';

  // Legacy paths
  assert.equal(isOrgMeetingAudioPath('organizations/o1/meetings/m1/a.webm', 'o1', 'm1'), true);
  assert.equal(isOrgMeetingAudioPath('organizations/o2/meetings/m1/a.webm', 'o1', 'm1'), false);
  assert.equal(isOrgMeetingAudioPath('organizations/o1/meetings/m2/a.webm', 'o1', 'm1'), false);
  assert.equal(isOrgMeetingAudioPath('organizations/o1/meetings/m1/../x.webm', 'o1', 'm1'), false);
  assert.equal(isOrgMeetingAudioPath('organizations/o1/meetings/m1/a.webm', 'o1'), true);

  // Human-readable paths
  const clientAudio =
    'Resiliencesoft (257d2b)/clients/Acme Corp (9f1c2e)/meetings/2026-12-10 - Call (4c8a10)/audio/rec.webm';
  const projectAudio =
    'Resiliencesoft (257d2b)/projects/CRM (aa11bb)/meetings/2026-12-10 - Call (4c8a10)/audio/rec.webm';
  const orgAudio =
    'Resiliencesoft (257d2b)/meetings/2026-12-10 - Call (4c8a10)/audio/rec.webm';

  assert.equal(isOrgMeetingAudioPath(clientAudio, orgId, meetId), true);
  assert.equal(isOrgMeetingAudioPath(projectAudio, orgId, meetId), true);
  assert.equal(isOrgMeetingAudioPath(orgAudio, orgId, meetId), true);
  assert.equal(isOrgMeetingAudioPath(clientAudio, orgId), true);
  assert.equal(isOrgMeetingAudioPath(clientAudio, otherOrgId, meetId), false);
  assert.equal(isOrgMeetingAudioPath(clientAudio, orgId, otherMeetId), false);
  assert.equal(isOrgMeetingAudioPath(`${clientAudio}/../evil.webm`, orgId, meetId), false);
  assert.equal(isOrgMeetingAudioPath('', orgId, meetId), false);
});
