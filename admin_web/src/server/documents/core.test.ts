import assert from 'node:assert/strict';
import { test } from 'node:test';

import { meetingPageDoc } from '../../lib/pdfdoc/convert.ts';
import { ApiError } from '../http/errors.ts';
import { createDocumentCore } from './core.ts';
import { createMemoryStore } from './memory-store.ts';

const doc = () => meetingPageDoc({ id: 'd', meetingId: 'm1', audience: 'client', language: 'en', brand: 'B', title: 'Kickoff', content: { analysis: { summary: 'Hello' } } });

test('documents: open-or-create is idempotent per scope/audience/language and tenant-scoped', async () => {
  const core = createDocumentCore(createMemoryStore({ file: null }));
  const body = { scopeKind: 'meeting' as const, scopeId: 'm1', audience: 'client' as const, language: 'en' as const, content: doc() };
  const a = await core.openOrCreate('org1', 'u1', body);
  const b = await core.openOrCreate('org1', 'u1', body);
  assert.equal(a.created, true);
  assert.equal(b.created, false);
  assert.equal(a.document.id, b.document.id);
  const team = await core.openOrCreate('org1', 'u1', { ...body, audience: 'team' });
  assert.notEqual(team.document.id, a.document.id);
  await assert.rejects(core.load('org2', a.document.id), (e: unknown) => e instanceof ApiError && e.status === 404);
  assert.equal((await core.find('org1', { scopeKind: 'meeting', scopeId: 'm1', audience: 'client' })).length, 1);
});

test('documents: saves need the current revision; restore adds a revision; invalid content is rejected', async () => {
  const core = createDocumentCore(createMemoryStore({ file: null }));
  const { document } = await core.openOrCreate('org1', 'u1', { scopeKind: 'meeting', scopeId: 'm1', audience: 'client', language: 'en', content: doc() });
  const edited = { ...doc(), title: 'Edited' };
  const r = await core.save('org1', 'u1', document.id, { baseRevision: 1, content: edited });
  assert.equal(r.revision, 2);
  await assert.rejects(core.save('org1', 'u1', document.id, { baseRevision: 1, content: edited }), (e: unknown) => e instanceof ApiError && e.status === 409);
  await assert.rejects(core.save('org1', 'u1', document.id, { baseRevision: 2, content: { nope: true } }), (e: unknown) => e instanceof ApiError && e.status === 400);
  const restored = await core.restore('org1', 'u1', document.id, 1);
  assert.equal(restored.revision, 3);
  assert.equal(restored.title, 'Kickoff');
  const revs = await core.listRevisions('org1', document.id);
  assert.deepEqual(revs.map((x) => [x.revision, x.reason, x.restoredFrom]), [[3, 'restore', 1], [2, 'save', null], [1, 'create', null]]);
  assert.equal((await core.getRevision('org1', document.id, 2)).doc.title, 'Edited');
});

test('documents: assets are stored under documents/<doc>/assets and checked per tenant', async () => {
  const core = createDocumentCore(createMemoryStore({ file: null }));
  const { document } = await core.openOrCreate('org1', 'u1', { scopeKind: 'plan', scopeId: 'p1', audience: 'team', language: 'en', content: doc() });
  const asset = await core.createAsset('org1', document.id, (id, ext) => `Org/documents/${document.id}/assets/${id}.${ext}`, { contentType: 'image/png', bytes: 100 });
  assert.match(asset.storagePath, new RegExp(`^Org/documents/${document.id}/assets/[0-9a-f-]+\\.png$`));
  await assert.rejects(core.getAsset('org2', document.id, asset.id));
  assert.equal((await core.getAsset('org1', document.id, asset.id)).id, asset.id);
});

test('documents: AI sync saves an `ai_sync` revision only when something changed; concurrent saves are retried', async () => {
  const { meetingDocContent } = await import('../../lib/pdfdoc/convert.ts');
  const { syncPageDoc } = await import('../../lib/pdfdoc/sync.ts');
  const core = createDocumentCore(createMemoryStore({ file: null }));
  const { document } = await core.openOrCreate('org1', 'u1', { scopeKind: 'meeting', scopeId: 'm1', audience: 'client', language: 'en', content: doc() });
  const fresh = (summary: string) => meetingDocContent({ id: 'd', meetingId: 'm1', audience: 'client', language: 'en', brand: 'B', title: 'Kickoff', content: { analysis: { summary } } });
  const sync = (summary: string) => core.applyUpdate('org1', 'u1', document.id, (current) => {
    const res = syncPageDoc(current, fresh(summary));
    return res.changed ? res.doc : null;
  });

  const same = await sync('Hello');
  assert.equal(same.changed, false);
  assert.equal(same.revision, 1);

  const updated = await sync('Hello again, with news');
  assert.equal(updated.changed, true);
  assert.equal(updated.revision, 2);
  const revs = await core.listRevisions('org1', document.id);
  assert.deepEqual(revs.map((x) => [x.revision, x.reason]), [[2, 'ai_sync'], [1, 'create']]);
  assert.ok(JSON.stringify((await core.getRevision('org1', document.id, 2)).doc).includes('Hello again, with news'));

  // A save landing while the update runs: the update is re-applied on the newer revision.
  let first = true;
  const raced = await core.applyUpdate('org1', 'u1', document.id, async (current) => {
    if (first) {
      first = false;
      await core.save('org1', 'u2', document.id, { baseRevision: 2, content: { ...current, title: 'Renamed' } });
    }
    return { ...current, meta: { ...current.meta, syncedAt: '2026-12-11T00:00:00Z' } };
  });
  assert.equal(raced.revision, 4);
  assert.equal(raced.document.title, 'Renamed');
  await assert.rejects(core.applyUpdate('org2', 'u1', document.id, () => null), (e: unknown) => e instanceof ApiError && e.status === 404);
});
