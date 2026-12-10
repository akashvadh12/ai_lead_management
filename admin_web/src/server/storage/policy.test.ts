import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../http/errors.ts';
import {
  MAX_AUDIO_BYTES,
  assertValidRecordingUpload,
  buildMeetingAudioPath,
  sanitizeAudioFileName,
} from './policy.ts';

test('sanitizeAudioFileName strips path traversal and unsafe characters', () => {
  assert.equal(sanitizeAudioFileName('../../evil name.webm'), '_.._evil_name.webm');
  assert.equal(sanitizeAudioFileName('...'), 'recording.webm');
});

test('buildMeetingAudioPath uses canonical org/meeting prefix', () => {
  assert.equal(
    buildMeetingAudioPath('org-1', 'meet-2', 'call audio.mp3'),
    'organizations/org-1/meetings/meet-2/call_audio.mp3',
  );
});

test('assertValidRecordingUpload enforces MIME allowlist and 100 MB limit', () => {
  assertValidRecordingUpload({ mimeType: 'audio/webm;codecs=opus', sizeBytes: 1024 });
  assertValidRecordingUpload({ mimeType: 'video/mp4', sizeBytes: MAX_AUDIO_BYTES });
  assert.throws(
    () => assertValidRecordingUpload({ mimeType: 'application/pdf', sizeBytes: 100 }),
    ApiError,
  );
  assert.throws(
    () => assertValidRecordingUpload({ mimeType: 'audio/mp3', sizeBytes: MAX_AUDIO_BYTES + 1 }),
    ApiError,
  );
});

test('isOrgMeetingAudioPath blocks cross-tenant, cross-meeting and traversal paths', async () => {
  const { isOrgMeetingAudioPath } = await import('./policy.ts');
  assert.equal(isOrgMeetingAudioPath('organizations/o1/meetings/m1/a.webm', 'o1', 'm1'), true);
  assert.equal(isOrgMeetingAudioPath('organizations/o2/meetings/m1/a.webm', 'o1', 'm1'), false);
  assert.equal(isOrgMeetingAudioPath('organizations/o1/meetings/m2/a.webm', 'o1', 'm1'), false);
  assert.equal(isOrgMeetingAudioPath('organizations/o1/meetings/m1/../x.webm', 'o1', 'm1'), false);
  assert.equal(isOrgMeetingAudioPath('organizations/o1/meetings/m1/a.webm', 'o1'), true);
  assert.equal(isOrgMeetingAudioPath('', 'o1', 'm1'), false);
});
