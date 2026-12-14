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

test('AI updates: keep mine makes the pending text the new base; accept replaces the text', async () => {
  let s = createEditorState(sampleDoc());
  const box = firstAiBox(s);
  const pending = { text: 'Use Flutter\nWeekly demos\nShip in March', hash: hashText('Use Flutter\nWeekly demos\nShip in March'), at: '2026-12-11T00:00:00Z' };
  const withPending = { ...s.doc, pages: s.doc.pages.map((p, i) => (i === 0 ? { ...p, elements: p.elements.map((e) => (e.id === box.id ? { ...e, pendingAi: pending } : e)) } : p)) };
  s = editorReducer(s, { type: 'replaceDoc', doc: withPending, resetHistory: true });
  const kept = editorReducer(s, { type: 'dismissAi', id: box.id });
  const keptBox = kept.doc.pages[0]!.elements.find((e) => e.id === box.id) as TextElement;
  assert.equal(keptBox.pendingAi, undefined);
  assert.equal(keptBox.userEdited, true);
  assert.equal(keptBox.ai?.baseHash, pending.hash);
  assert.deepEqual(keptBox.blocks, box.blocks, 'the text is untouched');
  const accepted = editorReducer(s, { type: 'acceptAi', id: box.id });
  const acceptedBox = accepted.doc.pages[0]!.elements.find((e) => e.id === box.id) as TextElement;
  assert.equal(acceptedBox.blocks.length, 3);
  assert.equal(acceptedBox.pendingAi, undefined);
});

test('title, page background, and thin lines keep their thickness when moved', () => {
  let s = createEditorState(sampleDoc());
  s = editorReducer(s, { type: 'setTitle', title: 'Kickoff (edited)' }, 1000);
  s = editorReducer(s, { type: 'setTitle', title: 'Kickoff (edited) v2' }, 1100);
  assert.equal(s.doc.title, 'Kickoff (edited) v2');
  assert.equal(s.doc.fileTitle, 'Kickoff (edited) v2');
  assert.equal(s.past.length, 1, 'typing a title is one undo step');
  s = editorReducer(s, { type: 'patchPage', index: 0, patch: { background: '#fef9c3' } }, 5000);
  assert.equal(s.doc.pages[0]!.background, '#fef9c3');
  const line = { ...newShape(s.doc.theme, 'line', { x: 10, y: 10 }) };
  s = editorReducer(s, { type: 'addElement', element: line });
  s = editorReducer(s, { type: 'patchElements', patches: { [line.id]: { x: 20, y: 30 } } });
  const moved = s.doc.pages[0]!.elements.find((e) => e.id === line.id)!;
  assert.deepEqual([moved.x, moved.y, moved.h], [20, 30, line.h]);
  s = editorReducer(s, { type: 'patchElements', patches: { [line.id]: { rotation: 44.96 } } });
  assert.equal(s.doc.pages[0]!.elements.find((e) => e.id === line.id)!.rotation, 45);
});

test('numbered lists validate and render as ordered lists, separate from bullets', async () => {
  const { textBlocksHtml } = await import('../text.ts');
  const { editorPageCss } = await import('./view.ts');
  const tb = newTextBox(sampleDoc().theme, { x: 0, y: 0 });
  tb.blocks = [
    { id: 'a', kind: 'numbered', runs: [{ text: 'one' }] },
    { id: 'b', kind: 'numbered', runs: [{ text: 'two' }] },
    { id: 'c', kind: 'bullet', runs: [{ text: 'dot' }] },
    { id: 'd', kind: 'paragraph', runs: [{ text: 'end', bold: true }] },
  ];
  const doc = sampleDoc();
  doc.pages[0]!.elements.push(tb);
  assert.equal(safeParsePageDoc(doc).success, true);
  assert.equal(textBlocksHtml(tb.blocks), '<ol><li>one</li><li>two</li></ol><ul><li>dot</li></ul><p><strong>end</strong></p>');
  const css = editorPageCss('BrieflyNoto');
  assert.ok(css.includes('.pdoc .tb ul,.pdoc .tb ol{'), 'text CSS is scoped to the editor page');
  assert.ok(!/(^|[,}\n])\.tb/.test(css), 'no unscoped .tb rules leak into the app');
});

test('inserted images: big ones shrink to fit, tiny ones grow to a usable size, aspect kept', async () => {
  const { fitImageSize } = await import('./factories.ts');
  const big = fitImageSize(4000, 2000);
  assert.deepEqual(big, { w: 120, h: 60 });
  const tiny = fitImageSize(2, 1);
  assert.deepEqual(tiny, { w: 30, h: 15 });
  assert.deepEqual(fitImageSize(0, 0), { w: 60, h: 40 });
});

test('addElements adds a block as one undo step and selects it; applyDoc replaces the document undoably', () => {
  let s = createEditorState(sampleDoc());
  const a = newShape(s.doc.theme, 'rect', { x: 10, y: 10 });
  const b = newTextBox(s.doc.theme, { x: 10, y: 30 });
  const count = s.doc.pages[0]!.elements.length;
  s = editorReducer(s, { type: 'addElements', elements: [a, b] });
  assert.equal(s.doc.pages[0]!.elements.length, count + 2);
  assert.deepEqual(s.selection, [a.id, b.id]);
  s = editorReducer(s, { type: 'undo' });
  assert.equal(s.doc.pages[0]!.elements.length, count);

  const before = s.doc;
  const next: PageDoc = { ...before, theme: { ...before.theme, primary: '#aa0000' }, pages: [...before.pages, { ...before.pages[0]!, id: 'p_new', elements: [] }] };
  s = editorReducer(s, { type: 'applyDoc', doc: next, pageIndex: 5 });
  assert.equal(s.doc.theme.primary, '#aa0000');
  assert.equal(s.pageIndex, next.pages.length - 1, 'page index clamped');
  s = editorReducer(s, { type: 'undo' });
  assert.equal(s.doc, before);
});

test('rewriteText replaces one paragraph or the whole box, marks AI boxes as edited, skips locked boxes, and undoes', () => {
  let s = createEditorState(sampleDoc());
  const box = firstAiBox(s);
  assert.ok(box.blocks.length >= 2);
  const blocks = [{ id: 'rw1', kind: 'paragraph' as const, runs: [{ text: 'Rewritten' }] }];
  s = editorReducer(s, { type: 'rewriteText', id: box.id, blocks, blockIndex: 1 });
  let after = s.doc.pages[0]!.elements.find((e) => e.id === box.id) as TextElement;
  assert.equal(after.blocks.length, box.blocks.length);
  assert.equal(after.blocks[1]!.runs[0]!.text, 'Rewritten');
  assert.deepEqual(after.blocks[0], box.blocks[0]);
  assert.equal(after.userEdited, true);
  s = editorReducer(s, { type: 'undo' });
  assert.deepEqual(s.doc.pages[0]!.elements.find((e) => e.id === box.id), box);
  s = editorReducer(s, { type: 'rewriteText', id: box.id, blocks: [...blocks, { id: 'rw2', kind: 'bullet' as const, runs: [{ text: 'Point' }] }], blockIndex: null });
  after = s.doc.pages[0]!.elements.find((e) => e.id === box.id) as TextElement;
  assert.deepEqual(after.blocks.map((b) => b.runs[0]!.text), ['Rewritten', 'Point']);
  // Locked boxes are not changed.
  let l = createEditorState(sampleDoc());
  l = editorReducer(l, { type: 'select', ids: [box.id] });
  l = editorReducer(l, { type: 'toggleLock' });
  const locked = editorReducer(l, { type: 'rewriteText', id: box.id, blocks, blockIndex: null });
  assert.equal(locked, l);
});

test('local persistence names revisions', async () => {
  const p = createLocalPersistence(sampleDoc());
  await p.save(sampleDoc(), 1);
  assert.deepEqual(await p.labelRevision!(1, ' Draft for client '), { revision: 1, label: 'Draft for client' });
  assert.deepEqual((await p.listRevisions()).map((r) => [r.revision, r.label]), [[2, null], [1, 'Draft for client']]);
  await p.labelRevision!(1, null);
  assert.equal((await p.listRevisions()).find((r) => r.revision === 1)!.label, null);
});
