import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeOrgGeminiKeys } from './org-keys.ts';

test('mergeOrgGeminiKeys orders caller -> org owner -> admin -> member -> env backup and deduplicates', () => {
  const merged = mergeOrgGeminiKeys({
    callerUid: 'member-1',
    envKeys: ['env-backup-1', 'owner-key-1'],
    bundles: [
      { uid: 'member-2', role: 'developer', joinedAt: '2026-01-01T00:00:00Z', keys: ['dev-key-1'] },
      { uid: 'owner-1', role: 'owner', isOwner: true, joinedAt: '2025-12-01T00:00:00Z', keys: ['owner-key-1', 'owner-key-2'] },
      { uid: 'admin-1', role: 'admin', joinedAt: '2025-12-15T00:00:00Z', keys: ['admin-key-1', 'owner-key-1'] },
      { uid: 'member-1', role: 'sales', joinedAt: '2026-02-01T00:00:00Z', keys: ['caller-key-1'] },
    ],
  });

  assert.deepEqual(merged.personalKeys, ['caller-key-1']);
  assert.deepEqual(merged.orgSharedKeys, ['owner-key-1', 'owner-key-2', 'admin-key-1', 'dev-key-1']);
  assert.deepEqual(merged.byokKeys, ['caller-key-1', 'owner-key-1', 'owner-key-2', 'admin-key-1', 'dev-key-1']);
  assert.deepEqual(merged.keys, [
    'caller-key-1',
    'owner-key-1',
    'owner-key-2',
    'admin-key-1',
    'dev-key-1',
    'env-backup-1',
  ]);
  assert.deepEqual(merged.keyOwners, {
    'caller-key-1': 'member-1',
    'owner-key-1': 'owner-1',
    'owner-key-2': 'owner-1',
    'admin-key-1': 'admin-1',
    'dev-key-1': 'member-2',
  });
});

test('mergeOrgGeminiKeys allows member with no keys to inherit org owner keys', () => {
  const merged = mergeOrgGeminiKeys({
    callerUid: 'akash-uid',
    envKeys: ['env-backup'],
    bundles: [
      { uid: 'owner-uid', role: 'owner', isOwner: true, keys: ['owner-k1', 'owner-k2'] },
    ],
  });

  assert.deepEqual(merged.personalKeys, []);
  assert.deepEqual(merged.orgSharedKeys, ['owner-k1', 'owner-k2']);
  assert.deepEqual(merged.keys, ['owner-k1', 'owner-k2', 'env-backup']);
  assert.equal(merged.keyOwners['owner-k1'], 'owner-uid');
});
