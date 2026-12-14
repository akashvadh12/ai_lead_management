import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pdfVersionOptions } from './versions.ts';

const keys = (o: ReturnType<typeof pdfVersionOptions>) => o.map((x) => [x.key, x.action, x.disabled]);

test('pdf versions: full, then client and team with saved / not-created states', () => {
  const o = pdfVersionOptions({ full: { available: true }, canView: true, canEdit: true, existing: { client: 'doc-c', team: null } });
  assert.deepEqual(keys(o), [['full', 'print', false], ['client', 'open', false], ['team', 'create', false]]);
  assert.deepEqual(o.map((x) => x.label), ['Full PDF', 'Client version', 'Team version']);
  assert.match(o[2]!.hint, /Not created yet/);
});

test('pdf versions: viewers can open saved versions but not create missing ones', () => {
  const o = pdfVersionOptions({ canView: true, canEdit: false, existing: { client: 'doc-c', team: null } });
  assert.deepEqual(keys(o), [['client', 'open', false], ['team', 'open', true]]);
  assert.match(o[1]!.reason ?? '', /Not created yet/);
});

test('pdf versions: unavailable full PDF and source not ready', () => {
  const o = pdfVersionOptions({ full: { available: false, reason: 'Analyse the session first' }, canView: true, canEdit: true, existing: { client: null, team: 'doc-t' }, sourceUnavailableReason: 'Analyse the session first' });
  assert.deepEqual(keys(o), [['full', 'print', true], ['client', 'create', true], ['team', 'open', false]]);
  assert.equal(o[0]!.reason, 'Analyse the session first');
  assert.equal(o[1]!.reason, 'Analyse the session first');
});

test('pdf versions: unknown existence still lets editors open (find or create)', () => {
  const o = pdfVersionOptions({ canView: true, canEdit: true, existing: {} });
  assert.deepEqual(keys(o), [['client', 'create', false], ['team', 'create', false]]);
});
