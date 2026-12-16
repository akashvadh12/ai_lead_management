import assert from 'node:assert/strict';
import { test } from 'node:test';

import { meetingPageDoc } from './convert.ts';
import { listStructure, moveSectionTo, setSectionHidden } from './structure.ts';
import { parsePageDoc, type PageDoc } from './types.ts';

const doc: PageDoc = meetingPageDoc({
  id: 'd1',
  meetingId: 'm1',
  audience: 'team',
  language: 'en',
  brand: 'Briefly',
  title: 'Kickoff',
  showTranscripts: true,
  content: {
    analysis: { summary: 'Hospital app.', decisions: ['Use Flutter', 'Weekly demos'], risks: ['Tight deadline'], actionItems: [{ task: 'Send quote', owner: 'Asha' }] },
    transcriptText: 'Hello there.',
  },
});
const keys = (d: PageDoc) => listStructure(d).map((s) => s.key);
const texts = (d: PageDoc) => d.pages.flatMap((p) => p.elements).filter((e) => e.type === 'text').map((e) => (e.type === 'text' ? e.blocks.map((b) => b.runs.map((r) => r.text).join('')).join('|') : ''));

test('structure: lists sections in order', () => {
  assert.ok(keys(doc).length >= 4);
  assert.ok(listStructure(doc).every((s) => s.title && !s.hidden));
});

test('structure: hide leaves the pages, show puts it back in place', () => {
  const k = keys(doc)[1]!;
  const off = setSectionHidden(doc, k, true);
  assert.equal(listStructure(off).find((s) => s.key === k)!.hidden, true);
  assert.deepEqual(keys(off), keys(doc), 'order kept while hidden');
  assert.ok(!off.pages.flatMap((p) => p.elements).some((e) => e.group === k), 'not on any page');
  assert.ok(texts(off).length < texts(doc).length);
  parsePageDoc(JSON.parse(JSON.stringify(off)));
  const on = setSectionHidden(off, k, false);
  assert.deepEqual(keys(on), keys(doc));
  assert.equal(on.hiddenSections, undefined);
  assert.deepEqual(texts(on).sort(), texts(doc).sort());
});

test('structure: move reorders the pages and survives hiding', () => {
  const [a, b, c] = keys(doc);
  const moved = moveSectionTo(doc, c!, 0);
  assert.deepEqual(keys(moved).slice(0, 3), [c, a, b]);
  const bodyY = (d: PageDoc, k: string) => d.pages.flatMap((p, i) => p.elements.filter((e) => e.group === k).map((e) => i * 1000 + e.y))[0]!;
  assert.ok(bodyY(moved, c!) < bodyY(moved, a!));
  const hiddenFirst = setSectionHidden(moved, a!, true);
  assert.deepEqual(keys(moveSectionTo(hiddenFirst, b!, 0)).slice(0, 2), [b, c]);
});
