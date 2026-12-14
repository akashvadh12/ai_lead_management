import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildSignalMergePayload,
  channelsForActivity,
  diffSyncSignalDoc,
  publishRealtimeSignalCore,
  type SyncSignalDoc,
} from './signals-core.ts';

test('channelsForActivity maps entity types to affected client channels', () => {
  assert.deepEqual(channelsForActivity('meeting', 'meeting.updated').sort(), ['activity', 'dashboard', 'meetings']);
  assert.deepEqual(channelsForActivity('analysis', 'analysis.created').sort(), ['activity', 'analyses', 'meetings', 'projects']);
  assert.deepEqual(channelsForActivity('lead', 'lead.created').sort(), ['activity', 'dashboard', 'leads']);
  assert.deepEqual(channelsForActivity('project', 'project.updated').sort(), ['activity', 'dashboard', 'projects']);
  assert.deepEqual(channelsForActivity('plan', 'plan.created').sort(), ['activity', 'plans', 'projects']);
  assert.deepEqual(channelsForActivity('member', 'member.removed').sort(), ['activity', 'dashboard', 'organizations', 'team']);
  assert.deepEqual(channelsForActivity('invitation', 'invitation.accepted').sort(), ['activity', 'organizations', 'team']);
});

test('buildSignalMergePayload constructs org and global signal timestamps cleanly', () => {
  const payload = buildSignalMergePayload(
    {
      organizationId: 'org-1',
      channels: ['meetings', 'analyses', 'profile'],
      entityType: 'meeting',
      entityId: 'meet-9',
      projectId: 'proj-2',
      actorUid: 'u1',
      source: 'mobile',
    },
    1700000005000,
    'rev-abc',
  );

  assert.equal(payload.updatedAt, 1700000005000);
  assert.deepEqual(payload.global, { profile: 1700000005000 });
  assert.deepEqual(payload.orgs, {
    'org-1': { meetings: 1700000005000, analyses: 1700000005000 },
  });
  assert.equal(payload.latest.rev, 'rev-abc');
  assert.equal(payload.latest.entityId, 'meet-9');
  assert.equal(payload.latest.projectId, 'proj-2');
});

test('diffSyncSignalDoc ignores initial baseline snapshot and emits only changed channels for activeOrgId', () => {
  const doc1: SyncSignalDoc = {
    updatedAt: 100,
    global: { organizations: 100 },
    orgs: {
      'org-1': { meetings: 100, leads: 90 },
      'org-2': { leads: 200 },
    },
    latest: { rev: 'r1', ts: 100, orgId: 'org-1', channels: ['meetings'], entityId: 'm1' },
  };

  // First snapshot acts as baseline: nothing refetched redundantly on mount.
  const initial = diffSyncSignalDoc(null, doc1, 'org-1');
  assert.deepEqual(initial.channels, []);

  const doc2: SyncSignalDoc = {
    updatedAt: 200,
    global: { organizations: 100, profile: 200 },
    orgs: {
      'org-1': { meetings: 200, leads: 90 },
      'org-2': { leads: 250 },
    },
    latest: { rev: 'r2', ts: 200, orgId: 'org-1', channels: ['meetings'], entityId: 'm1' },
  };

  const diff = diffSyncSignalDoc(doc1, doc2, 'org-1');
  assert.deepEqual(diff.channels.sort(), ['meetings', 'profile']);
  assert.equal(diff.entityId, 'm1');

  // When watching org-2, org-2 leads changed!
  const diffOrg2 = diffSyncSignalDoc(doc1, doc2, 'org-2');
  assert.deepEqual(diffOrg2.channels.sort(), ['leads', 'profile']);
});

test('diffSyncSignalDoc detects latest.rev bump even if numeric timestamp collided within 1ms', () => {
  const prev: SyncSignalDoc = {
    updatedAt: 500,
    orgs: { 'org-1': { meetings: 500 } },
    latest: { rev: 'r1', ts: 500, orgId: 'org-1', channels: ['meetings'], entityId: 'm1' },
  };
  const next: SyncSignalDoc = {
    updatedAt: 500,
    orgs: { 'org-1': { meetings: 500 } },
    latest: { rev: 'r2', ts: 500, orgId: 'org-1', channels: ['meetings', 'analyses'], entityId: 'm1' },
  };

  const diff = diffSyncSignalDoc(prev, next, 'org-1');
  assert.deepEqual(diff.channels.sort(), ['analyses', 'meetings']);
});

test('publishRealtimeSignalCore deduplicates targets, chunks large org batches, and swallows write errors', async () => {
  const batches: Array<Array<{ uid: string; payload: SyncSignalDoc }>> = [];
  const uids = Array.from({ length: 505 }, (_, i) => `u-${i}`);
  uids.push('u-0', 'u-1'); // duplicates

  await publishRealtimeSignalCore(
    {
      organizationId: 'org-1',
      channels: ['leads'],
      targetUids: ['u-extra'],
      entityType: 'lead',
      entityId: 'lead-1',
    },
    {
      listOrgMemberUids: async () => uids,
      writeBatch: async (items) => {
        batches.push(items);
      },
      logWarn: () => {},
      batchSize: 450,
    },
  );

  assert.equal(batches.length, 2);
  assert.equal(batches[0]!.length, 450);
  assert.equal(batches[1]!.length, 56); // 505 unique org members + 1 extra

  // Must never throw if Firestore fails or is disabled in local dev.
  let warned = false;
  await publishRealtimeSignalCore(
    { organizationId: 'org-1', channels: ['leads'] },
    {
      listOrgMemberUids: async () => ['u-1'],
      writeBatch: async () => {
        throw new Error('PERMISSION_DENIED: Firestore disabled');
      },
      logWarn: () => {
        warned = true;
      },
    },
  );
  assert.equal(warned, true);
});
