import assert from 'node:assert/strict';
import test from 'node:test';
import {
  capSegments, chunkSecondsFor, containment, formatTimestamp, offsetSegments, parseTimestamp, planChunks, stitchSegments } from './chunking.ts';

test('short audio stays one chunk', () => {
  assert.deepEqual(planChunks(11 * 60), [{ index: 0, startSec: 0, endSec: 660, boundarySec: 0 }]);
  assert.equal(planChunks(12 * 60).length, 1);
});

test('long audio is split into 10 min chunks with 15 s overlap', () => {
  const plan = planChunks(3600);
  assert.equal(plan.length, 6);
  assert.deepEqual(plan[1], { index: 1, startSec: 585, endSec: 1200, boundarySec: 600 });
  assert.equal(plan[5]!.endSec, 3600);
  assert.equal(planChunks(2 * 3600).length, 12);
});

test('tiny tail is folded into the last chunk', () => {
  const plan = planChunks(30 * 60 + 60);
  assert.equal(plan.length, 3);
  assert.equal(plan[2]!.endSec, 1860);
});

test('timestamps parse and format', () => {
  assert.equal(parseTimestamp('01:05'), 65);
  assert.equal(parseTimestamp('1:00:05'), 3605);
  assert.equal(parseTimestamp('12.5'), 12.5);
  assert.equal(parseTimestamp('x'), null);
  assert.equal(formatTimestamp(3605), '01:00:05');
  assert.equal(formatTimestamp(65), '01:05');
  assert.equal(formatTimestamp(65, true), '00:01:05');
});

test('offsetSegments shifts to absolute time', () => {
  const out = offsetSegments([{ start: '00:10', end: '00:20', speaker: 'A', text: 'hi' }], 585, 1200);
  assert.deepEqual(out, [{ start: '09:55', end: '10:05', speaker: 'A', text: 'hi' }]);
});

test('stitch drops repeated overlap text and keeps new text', () => {
  const prev = [
    { start: '09:30', speaker: 'A', text: 'we will ship the dashboard next week' },
    { start: '09:50', speaker: 'B', text: 'and the invoice module after' },
  ];
  const next = [
    { start: '09:46', speaker: 'A', text: 'ship the dashboard next week' },
    { start: '09:50', speaker: 'B', text: 'and the invoice module after that in March' },
    { start: '10:05', speaker: 'A', text: 'great, budget is ten lakh' },
  ];
  const out = stitchSegments(prev, next, 600);
  assert.deepEqual(
    out.map((s) => s.text),
    ['we will ship the dashboard next week', 'and the invoice module after that in March', 'great, budget is ten lakh'],
  );
});

test('stitch keeps everything when there is no overlap duplication', () => {
  const out = stitchSegments([{ start: '09:58', speaker: 'A', text: 'hello there' }], [{ start: '10:01', speaker: 'B', text: 'totally different words' }], 600);
  assert.equal(out.length, 2);
  assert.ok(containment('a b', 'a b c') === 1);
});

test('Hindi / Hinglish use 5 min parts', () => {
  assert.equal(chunkSecondsFor('hi'), 300);
  assert.equal(chunkSecondsFor('en'), 600);
  const plan = planChunks(3600, { chunkSec: chunkSecondsFor('hinglish') });
  assert.equal(plan.length, 12);
  assert.deepEqual(plan[1], { index: 1, startSec: 285, endSec: 600, boundarySec: 300 });
});

test('capSegments keeps all text and stays under the Data Connect list limit', () => {
  const segs = Array.from({ length: 163 }, (_, i) => ({ start: formatTimestamp(i * 10), end: formatTimestamp(i * 10 + 9), speaker: i % 5 === 0 ? 'B' : 'A', text: `line${i}` }));
  const out = capSegments(segs, 90);
  assert.ok(out.length <= 90);
  const joined = out.map((s) => s.text).join(' ');
  for (const s of segs) assert.ok(joined.includes(s.text));
  assert.equal(out[0]!.start, segs[0]!.start);
  assert.equal(capSegments(segs.slice(0, 10), 90).length, 10);
});
