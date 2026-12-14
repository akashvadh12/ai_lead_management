import test from 'node:test';
import assert from 'node:assert/strict';
import { dcUuidSchema, findRecentDuplicateOrg } from './validation.ts';

test('dcUuidSchema accepts both hyphenated and Data Connect compact 32-hex UUIDs', () => {
  assert.equal(
    dcUuidSchema.safeParse('257d2bd3-0f46-45d6-9a79-2b974c2d3b19').success,
    true,
  );
  assert.equal(
    dcUuidSchema.safeParse('257d2bd30f4645d69a792b974c2d3b19').success,
    true,
  );
  assert.equal(dcUuidSchema.safeParse('not-a-uuid').success, false);
  assert.equal(dcUuidSchema.safeParse('257d2bd30f4645d69a792b974c2d3b1').success, false);
  assert.equal(dcUuidSchema.safeParse('').success, false);
});

test('findRecentDuplicateOrg detects rapid duplicate org creation for same name', () => {
  const now = Date.parse('2026-12-10T10:51:50.551Z');
  const orgs = [
    {
      id: '257d2bd30f4645d69a792b974c2d3b19',
      name: 'Resiliencesoft',
      createdAt: '2026-12-10T10:51:48.891Z',
    },
    {
      id: '11111111111111111111111111111111',
      name: 'Old Org',
      createdAt: '2026-12-10T10:00:00.000Z',
    },
  ];
  assert.equal(
    findRecentDuplicateOrg(orgs, '  resiliencesoft ', now)?.id,
    '257d2bd30f4645d69a792b974c2d3b19',
  );
  assert.equal(findRecentDuplicateOrg(orgs, 'Old Org', now), null);
  assert.equal(findRecentDuplicateOrg(orgs, 'Other Org', now), null);
});
