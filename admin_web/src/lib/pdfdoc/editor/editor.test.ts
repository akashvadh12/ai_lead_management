import assert from 'node:assert/strict';
import { test } from 'node:test';

import { meetingPageDoc } from '../convert.ts';
import type { PageDoc, TextElement } from '../types.ts';
import { safeParsePageDoc } from '../types.ts';
import { hashText } from '../units.ts';
import { alignPatches, resizeRect, rotationFromPointer, snapMove } from './geometry.ts';
import { newShape, newTextBox } from './factories.ts';
import { createLocalPersistence, RevisionConflictError } from './persistence.ts';
import { COALESCE_MS, createEditorState, editorReducer, isBlockEdited, type EditorState } from './state.ts';

function sampleDoc(): PageDoc {
  return meetingPageDoc({
    id: 'd1',
    meetingId: 'm1',
    audience: 'team',
    language: 'en',
    brand: 'Brand',
    title: 'Kickoff',
    content: { analysis: { summary: 'Client wants an app.', decisions: ['Use Flutter', 'Weekly demos'] } },
  });
}

const firstAiBox = (s: EditorState) => s.doc.pages[0]!.elements.find((e): e is TextElement => e.type === 'text' && e.source === 'ai' && e.ai?.key === 'meeting.decisions')!;

test('move, nudge and resize patch only the targeted elements and record undo steps', () => {
  let s = createEditorState(sampleDoc());
  const el = s.doc.pages[0]!.elements[0]!;
  s = editorReducer(s, { type: 'select', ids: [el.id] });
  s = editorReducer(s, { type: 'patchElements', patches: { [el.id]: { x: 30, y: 40 } }, key: 'drag' }, 1000);
  s = editorReducer(s, { type: 'patchElements', patches: { [el.id]: { x: 35, y: 45 } }, key: 'drag' }, 1100);
  assert.equal(s.past.length, 1, 'one drag = one undo step');
  assert.deepEqual([s.doc.pages[0]!.elements[0]!.x, s.doc.pages[0]!.elements[0]!.y], [35, 45]);
  s = editorReducer(s, { type: 'nudge', dx: 1, dy: 0 }, 1100 + COALESCE_MS + 1);
  assert.equal(s.doc.pages[0]!.elements[0]!.x, 36);
  assert.equal(s.past.length, 2);
  s = editorReducer(s, { type: 'undo' });
  assert.equal(s.doc.pages[0]!.elements[0]!.x, 35);
  s = editorReducer(s, { type: 'undo' });
  assert.equal(s.doc.pages[0]!.elements[0]!.x, el.x);
  s = editorReducer(s, { type: 'redo' });
  assert.equal(s.doc.pages[0]!.elements[0]!.x, 35);
  assert.equal(s.future.length, 1);
});

test('locked elements do not move or get deleted', () => {
  let s = createEditorState(sampleDoc());
  const el = s.doc.pages[0]!.elements[0]!;
  s = editorReducer(s, { type: 'select', ids: [el.id] });
  s = editorReducer(s, { type: 'toggleLock' });
  assert.equal(s.doc.pages[0]!.elements[0]!.locked, true);
  s = editorReducer(s, { type: 'nudge', dx: 5, dy: 5 });
  assert.equal(s.doc.pages[0]!.elements[0]!.x, el.x);
  s = editorReducer(s, { type: 'deleteSelected' });
  assert.ok(s.doc.pages[0]!.elements.some((e) => e.id === el.id));
});

test('editing AI text sets userEdited by hash; typing it back clears it', () => {
  let s = createEditorState(sampleDoc());
  const box = firstAiBox(s);
  const original = box.blocks[0]!.runs[0]!.text;
  const edited = box.blocks.map((b, i) => (i === 0 ? { ...b, runs: [{ text: 'Use Flutter and Dart' }] } : b));
  s = editorReducer(s, { type: 'setTextBlocks', id: box.id, blocks: edited });
  assert.equal(firstAiBox(s).userEdited, true);
  assert.equal(isBlockEdited(firstAiBox(s).blocks[0]!), true);
  assert.equal(firstAiBox(s).blocks[0]!.ai!.baseHash, hashText(original), 'base hash is kept');
  const back = box.blocks.map((b, i) => (i === 0 ? { ...b, runs: [{ text: original }] } : b));
  s = editorReducer(s, { type: 'setTextBlocks', id: box.id, blocks: back });
  assert.equal(firstAiBox(s).userEdited, undefined);
});

test('pages: add, duplicate (new ids), move and delete', () => {
  let s = createEditorState(sampleDoc());
  const firstId = s.doc.pages[0]!.id;
  s = editorReducer(s, { type: 'addPage' });
  assert.equal(s.doc.pages.length, 2);
  assert.equal(s.pageIndex, 1);
  s = editorReducer(s, { type: 'duplicatePage', index: 0 });
  assert.equal(s.doc.pages.length, 3);
  const a = s.doc.pages[0]!.elements.map((e) => e.id);
  const b = s.doc.pages[1]!.elements.map((e) => e.id);
  assert.equal(a.length, b.length);
  assert.ok(a.every((id) => !b.includes(id)));
  s = editorReducer(s, { type: 'movePage', from: 0, to: 2 });
  assert.equal(s.doc.pages[2]!.id, firstId);
  s = editorReducer(s, { type: 'deletePage', index: 2 });
  assert.equal(s.doc.pages.length, 2);
  assert.ok(!s.doc.pages.some((p) => p.id === firstId));
  assert.equal(safeParsePageDoc(s.doc).success, true);
});

test('copy/paste across pages keeps position; duplicate offsets; z-order', () => {
  let s = createEditorState(sampleDoc());
  const shape = newShape(s.doc.theme, 'rect', { x: 20, y: 20 });
  s = editorReducer(s, { type: 'addElement', element: shape });
  s = editorReducer(s, { type: 'copy' });
  s = editorReducer(s, { type: 'addPage' });
  s = editorReducer(s, { type: 'paste' });
  const pasted = s.doc.pages[1]!.elements[0]!;
  assert.notEqual(pasted.id, shape.id);
  assert.deepEqual([pasted.x, pasted.y], [20, 20]);
  s = editorReducer(s, { type: 'duplicateSelected' });
  assert.deepEqual([s.doc.pages[1]!.elements[1]!.x, s.doc.pages[1]!.elements[1]!.y], [24, 24]);
  const text = newTextBox(s.doc.theme, { x: 10, y: 10 });
  s = editorReducer(s, { type: 'addElement', element: text });
  s = editorReducer(s, { type: 'zOrder', dir: 'back' });
  assert.equal(s.doc.pages[1]!.elements[0]!.id, text.id);
  s = editorReducer(s, { type: 'zOrder', dir: 'forward' });
  assert.equal(s.doc.pages[1]!.elements[1]!.id, text.id);
  s = editorReducer(s, { type: 'zOrder', dir: 'front' });
  assert.equal(s.doc.pages[1]!.elements.at(-1)!.id, text.id);
});

test('geometry: resize handles, aspect lock, min size, rotation snap, snapping and align', () => {
  const r = { x: 10, y: 10, w: 40, h: 20 };
  assert.deepEqual(resizeRect(r, 'se', 10, 5), { x: 10, y: 10, w: 50, h: 25 });
  assert.deepEqual(resizeRect(r, 'nw', 5, 5), { x: 15, y: 15, w: 35, h: 15 });
  const aspect = resizeRect(r, 'se', 20, 0, true);
  assert.equal(Math.round((aspect.w / aspect.h) * 100) / 100, 2);
  assert.equal(resizeRect(r, 'e', -100, 0).w, 3);
  assert.equal(rotationFromPointer(r, 30, 0), 0);
  assert.equal(rotationFromPointer(r, 60, 20, true), 90);
  const snap = snapMove({ x: 104.2, y: 50, w: 10, h: 10 }, { w: 210, h: 297 }, []);
  assert.equal(Math.round(snap.dx * 10) / 10, 0.8, 'left edge snaps to the page centre');
  assert.ok(snap.guides.some((g) => g.axis === 'x'));
  const els = [newShape({ primary: '#2563eb' } as never, 'rect', { x: 10, y: 10 }), newShape({ primary: '#2563eb' } as never, 'rect', { x: 50, y: 30 })];
  const p = alignPatches(els, 'left', { w: 210, h: 297 });
  assert.equal(p[els[1]!.id]!.x, 10);
});

test('local persistence: optimistic revisions, conflicts and restore as a new revision', async () => {
  const doc = sampleDoc();
  const store = createLocalPersistence(doc);
  const loaded = await store.load();
  assert.equal(loaded.revision, 1);
  const changed = structuredClone(doc);
  changed.title = 'Changed';
  const saved = await store.save(changed, 1);
  assert.equal(saved.revision, 2);
  await assert.rejects(store.save(changed, 1), RevisionConflictError);
  const restored = await store.restore(1);
  assert.equal(restored.revision, 3);
  assert.equal(restored.doc.title, 'Kickoff');
  const revs = await store.listRevisions();
  assert.deepEqual(revs.map((r) => [r.revision, r.reason]), [[3, 'restore'], [2, 'save'], [1, 'create']]);
  assert.equal(revs[0]!.restoredFrom, 1);
});
