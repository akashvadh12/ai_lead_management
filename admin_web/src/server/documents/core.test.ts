import assert from 'node:assert/strict';
import { test } from 'node:test';

import { meetingPageDoc } from '../../lib/pdfdoc/convert.ts';
import { ApiError } from '../http/errors.ts';
import { createDocumentCore, labelRevisionSchema } from './core.ts';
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

test('documents: templates are saved without AI data, listed, updated (one default per audience) and deleted per tenant', async () => {
  const core = createDocumentCore(createMemoryStore({ file: null }));
  await assert.rejects(core.createTemplate('org1', 'u1', { name: 'Bad', content: { nope: true } }), (e: unknown) => e instanceof ApiError && e.status === 400);
  const a = await core.createTemplate('org1', 'u1', { name: 'Client look', description: 'Cover + footer', audience: 'client', isDefault: true, content: doc() });
  assert.equal(a.isDefault, true);
  assert.equal(a.audience, 'client');
  const full = await core.getTemplate('org1', a.id);
  assert.ok(full.content.pages.flatMap((p) => p.elements).every((e) => !('ai' in e) && e.source !== 'ai'));
  const b = await core.createTemplate('org1', 'u1', { name: 'Client v2', audience: 'client', isDefault: true, content: doc() });
  const list = await core.listTemplates('org1');
  assert.deepEqual(list.map((t) => [t.name, t.isDefault]).sort(), [['Client look', false], ['Client v2', true]]);
  assert.ok(list.every((t) => !('content' in t)), 'list omits the content');
  const renamed = await core.updateTemplate('org1', a.id, { name: 'Renamed', isDefault: true });
  assert.equal(renamed.name, 'Renamed');
  assert.equal((await core.listTemplates('org1')).find((t) => t.id === b.id)!.isDefault, false);
  await assert.rejects(core.getTemplate('org2', a.id), (e: unknown) => e instanceof ApiError && e.status === 404);
  await assert.rejects(core.deleteTemplate('org2', a.id), (e: unknown) => e instanceof ApiError && e.status === 404);
  await core.deleteTemplate('org1', a.id);
  assert.deepEqual((await core.listTemplates('org1')).map((t) => t.id), [b.id]);
  assert.deepEqual(await core.listTemplates('org2'), []);
});

test('documents: new documents start with saved branding and the default template; existing ones are untouched', async () => {
  const { withHeaderFooter, FOOTER_GROUP } = await import('../../lib/pdfdoc/blocks.ts');
  const core = createDocumentCore(createMemoryStore({ file: null }));
  const body = { scopeKind: 'meeting' as const, scopeId: 'm1', audience: 'client' as const, language: 'en' as const, content: doc() };
  const before = await core.openOrCreate('org1', 'u1', body);
  await assert.rejects(core.saveBranding('org1', 'u1', { primary: 'red', fontFamily: 'BrieflyNoto' }), (e: unknown) => e instanceof ApiError && e.status === 400);
  await core.saveBranding('org1', 'u1', { orgName: 'Acme', primary: '#aa0000', fontFamily: 'Georgia' });
  assert.equal((await core.branding('org1'))?.primary, '#aa0000');
  assert.equal(await core.branding('org2'), null);
  const tplDoc = withHeaderFooter(doc(), { footerText: 'Acme', pageNumbers: true }, (p) => `${p}_${Math.random().toString(36).slice(2)}`);
  await core.createTemplate('org1', 'u1', { name: 'Footer', audience: 'client', isDefault: true, content: tplDoc });
  const created = await core.openOrCreate('org1', 'u1', { ...body, scopeId: 'm2' });
  const content = created.document.doc;
  assert.equal(content.theme.primary, '#aa0000');
  assert.equal(content.theme.fontFamily, 'Georgia');
  assert.ok(content.pages.every((p) => p.elements.some((e) => e.group === FOOTER_GROUP)), 'default template footer applied');
  const team = (await core.openOrCreate('org1', 'u1', { ...body, scopeId: 'm2', audience: 'team' })).document.doc;
  assert.ok(!team.pages.some((p) => p.elements.some((e) => e.group === FOOTER_GROUP)), 'client default is not used for team documents');
  assert.equal(team.theme.primary, '#aa0000', 'branding applies to every audience');
  const reopened = await core.openOrCreate('org1', 'u1', body);
  assert.deepEqual(reopened.document.doc, before.document.doc, 'existing document unchanged');
});

test('documents: revisions can be named, renamed and un-named; names show in the list', async () => {
  const core = createDocumentCore(createMemoryStore({ file: null }));
  const { document } = await core.openOrCreate('org1', 'u1', { scopeKind: 'meeting', scopeId: 'm1', audience: 'client', language: 'en', content: doc() });
  await core.save('org1', 'u1', document.id, { baseRevision: 1, content: { ...doc(), title: 'Edited' } });
  assert.deepEqual(await core.labelRevision('org1', document.id, 1, '  Sent to client  '), { revision: 1, label: 'Sent to client' });
  let revs = await core.listRevisions('org1', document.id);
  assert.deepEqual(revs.map((r) => [r.revision, r.label ?? null]), [[2, null], [1, 'Sent to client']]);
  await core.labelRevision('org1', document.id, 1, 'Final');
  assert.equal((await core.getRevision('org1', document.id, 1)).label, 'Final');
  await core.labelRevision('org1', document.id, 1, '');
  revs = await core.listRevisions('org1', document.id);
  assert.equal(revs.find((r) => r.revision === 1)!.label ?? null, null);
  await assert.rejects(core.labelRevision('org1', document.id, 99, 'x'), (e: unknown) => e instanceof ApiError && e.status === 404);
  await assert.rejects(core.labelRevision('org2', document.id, 1, 'x'), (e: unknown) => e instanceof ApiError && e.status === 404);
  assert.equal(labelRevisionSchema.safeParse({ label: 'x'.repeat(81) }).success, false);
});
