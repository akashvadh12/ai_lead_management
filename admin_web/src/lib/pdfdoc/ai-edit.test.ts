import assert from 'node:assert/strict';
import { test } from 'node:test';

import { aiOpSchema, applyAiOps, describeDocForAi, type AiOp } from './ai-edit.ts';
import { newTextBox } from './editor/factories.ts';
import { createIdFactory, blankPage, DEFAULT_THEME } from './units.ts';
import { parsePageDoc, type PageDoc, type TextElement } from './types.ts';

const ids = createIdFactory();
const box = (id: string, y: number, text: string): TextElement => ({ ...newTextBox(DEFAULT_THEME, { x: 16, y }, text), id, h: 10 });

function doc(): PageDoc {
  const page = { ...blankPage('p1'), elements: [box('a', 20, 'Short'), box('b', 40, 'Below'), { ...box('lock', 80, 'Locked'), locked: true }] };
  return parsePageDoc({
    schemaVersion: 1, id: 'd', title: 'T', fileTitle: 'T', scope: { kind: 'meeting', id: 'm' }, audience: 'client', language: 'en',
    theme: DEFAULT_THEME, pages: [page],
  });
}
const op = (o: Partial<AiOp> & Pick<AiOp, 'op'>) => aiOpSchema.parse(o);
const el = (d: PageDoc, id: string) => d.pages.flatMap((p) => p.elements).find((e) => e.id === id)!;

test('set_text grows the box and pushes the content below it down', () => {
  const long = Array.from({ length: 12 }, (_, i) => `Paragraph ${i} with some words to fill the line.`).join('\n');
  const r = applyAiOps(doc(), [op({ op: 'set_text', id: 'a', text: long })], { newId: ids });
  assert.ok(r.changed);
  assert.ok(el(r.doc, 'a').h > 10);
  assert.ok(el(r.doc, 'b').y > 40);
  assert.equal(el(r.doc, 'lock').y, 80);
});

test('locked and unknown elements are skipped, valid ops still apply', () => {
  const r = applyAiOps(doc(), [op({ op: 'delete', id: 'lock' }), op({ op: 'delete', id: 'nope' }), op({ op: 'style_text', id: 'b', color: '#ff0000', bold: true })], { newId: ids });
  assert.equal(r.skipped.length, 2);
  assert.equal((el(r.doc, 'b') as TextElement).style.color, '#ff0000');
  assert.ok(el(r.doc, 'lock'));
});

test('adds a table and a page; ops on a missing page are skipped', () => {
  const r = applyAiOps(doc(), [op({ op: 'add_page' }), op({ op: 'add_table', page: 2, rows: [['Item', 'Cost'], ['Design', '1000']] }), op({ op: 'add_text', page: 9, text: 'x' })], { newId: ids });
  assert.equal(r.doc.pages.length, 2);
  assert.equal(r.doc.pages[1]!.elements[0]!.type, 'table');
  assert.equal(r.skipped.length, 1);
});

test('nothing applied leaves the document untouched; bad colours are ignored', () => {
  const d = doc();
  const r = applyAiOps(d, [op({ op: 'delete', id: 'nope' })], { newId: ids });
  assert.equal(r.doc, d);
  assert.equal(r.changed, false);
  const c = applyAiOps(d, [op({ op: 'style_text', id: 'a', color: 'red' })], { newId: ids });
  assert.notEqual((el(c.doc, 'a') as TextElement).style.color, 'red');
});

test('the model sees ids, boxes and locks', () => {
  const s = describeDocForAi(doc());
  assert.match(s, /\[a\] text/);
  assert.match(s, /\[lock\].*LOCKED/);
});

test('applyAiOps reports touchedIds for set_text', () => {
  const r = applyAiOps(doc(), [op({ op: 'set_text', id: 'a', text: 'Hello world' })], { newId: ids });
  assert.equal(r.changed, true);
  assert.deepEqual(r.touchedIds, ['a']);
  assert.equal(r.focusPageIndex, 0);
});

test('applyAiOps omits deleted ids from touchedIds', () => {
  const r = applyAiOps(doc(), [op({ op: 'delete', id: 'b' })], { newId: ids });
  assert.equal(r.changed, true);
  assert.deepEqual(r.touchedIds, []);
  assert.equal(r.focusPageIndex, 0);
});

test('add_text includes new element id and focus page', () => {
  const r = applyAiOps(doc(), [op({ op: 'add_text', page: 1, text: 'New box' })], { newId: ids });
  assert.equal(r.changed, true);
  assert.equal(r.touchedIds.length, 1);
  assert.equal(r.focusPageIndex, 0);
});
