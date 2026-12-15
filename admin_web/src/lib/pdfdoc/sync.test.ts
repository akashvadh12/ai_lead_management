import assert from 'node:assert/strict';
import { test } from 'node:test';

import { assignStableItemIds } from '../ai/item-ids.ts';
import { meetingDocContent, meetingPageDoc, projectDocContent, projectPageDoc, type MeetingDocInput, type ProjectDocInput } from './convert.ts';
import { editorReducer, createEditorState } from './editor/state.ts';
import { freshContentFor, translateWithMemory, translationMemoryOf } from './fresh.ts';
import { acceptAllPendingUpdates, acceptPendingUpdate, blocksText, boundSections, dismissPendingUpdate, joinedBlocks, mergePendingUpdate, pendingUpdates, syncPageDoc } from './sync.ts';
import { parsePageDoc, type PageDoc, type PageElement, type TextElement } from './types.ts';
import { hashText } from './units.ts';

const NOW = '2026-12-11T10:00:00.000Z';
const analysis = {
  summary: 'Client wants a hospital app.',
  keyPoints: ['Booking first'],
  decisions: ['Use Flutter'],
  requirements: [{ title: 'Booking', description: 'Online booking', status: 'confirmed', priority: 'high' }],
  actionItems: [{ task: 'Send quote', owner: 'Asha', dueDate: 'Friday' }],
  risks: ['Tight deadline'],
};

const meetingInput = (a: Record<string, unknown>, over: Partial<MeetingDocInput> = {}): MeetingDocInput => ({
  id: 'doc-1',
  meetingId: 'm1',
  audience: 'team',
  language: 'en',
  brand: 'Briefly AI',
  title: 'Kickoff',
  content: { analysis: a as MeetingDocInput['content']['analysis'], transcriptText: 'Hello.', transcriptLanguage: 'en' },
  now: NOW,
  ...over,
});
const build = (a: Record<string, unknown>) => meetingPageDoc(meetingInput(a));
const fresh = (a: Record<string, unknown>) => meetingDocContent(meetingInput(a));

const elements = (doc: PageDoc) => doc.pages.flatMap((p, pageIndex) => p.elements.map((el) => ({ el, pageIndex })));
const body = (doc: PageDoc, key: string) => boundSections(doc).get(key)?.[0]?.el as TextElement | undefined;
const sectionText = (doc: PageDoc, key: string) => blocksText(joinedBlocks(boundSections(doc).get(key) ?? []));
const edit = (doc: PageDoc, key: string, fn: (el: TextElement) => void): PageDoc => {
  const next = structuredClone(doc);
  fn(body(next, key)!);
  return next;
};
const userEdit = (doc: PageDoc, key: string, text: string) =>
  edit(doc, key, (el) => {
    el.blocks = [{ id: 'b_user', kind: 'paragraph', runs: [{ text }] }];
    el.userEdited = true;
  });
const valid = (doc: PageDoc) => assert.deepEqual(parsePageDoc(JSON.parse(JSON.stringify(doc))), doc);

test('AI item ids become the block keys, so re-analyses keep box identity', () => {
  const a = assignStableItemIds(analysis);
  const doc = build(a);
  const decision = body(doc, 'meeting.decisions')!;
  assert.equal(decision.blocks[0]!.ai?.key, `meeting.decisions:${a.itemIds.decisions![0]}`);
  const reworded = assignStableItemIds({ ...analysis, decisions: ['Use Flutter for iOS'] }, [a]);
  assert.equal(reworded.itemIds.decisions![0], a.itemIds.decisions![0]);
  const synced = syncPageDoc(doc, fresh(reworded), { now: NOW }).doc;
  assert.equal(body(synced, 'meeting.decisions')!.blocks[0]!.ai?.key, decision.blocks[0]!.ai?.key);
});

test('sync: unchanged content is a no-op (same object, nothing to save)', () => {
  const doc = build(analysis);
  const res = syncPageDoc(doc, fresh(analysis), { now: NOW });
  assert.equal(res.changed, false);
  assert.equal(res.doc, doc);
  // Whitespace-only differences are not changes.
  const spaced = syncPageDoc(doc, fresh({ ...analysis, decisions: ['Use   Flutter '] }), { now: NOW });
  assert.equal(spaced.changed, false);
});

test('sync: untouched AI boxes update in place and move what is below them', () => {
  const doc = build(analysis);
  const risksBefore = body(doc, 'meeting.risks')!;
  const next = { ...analysis, decisions: ['Use Flutter', 'Launch in March', 'Blue theme', 'Weekly demos on Friday'] };
  const res = syncPageDoc(doc, fresh(next), { now: NOW });
  valid(res.doc);
  assert.equal(res.changed, true);
  assert.deepEqual(res.report.updated, ['meeting.decisions']);
  assert.match(sectionText(res.doc, 'meeting.decisions'), /Weekly demos on Friday/);
  const decisions = body(res.doc, 'meeting.decisions')!;
  assert.equal(decisions.userEdited, undefined);
  assert.equal(decisions.pendingAi, undefined);
  assert.equal(res.doc.meta?.syncedAt, NOW);
  // The box grew and the risks section moved down by the same amount.
  const grew = decisions.h - body(doc, 'meeting.decisions')!.h;
  assert.ok(grew > 0);
  const risksAfter = body(res.doc, 'meeting.risks')!;
  assert.ok(Math.abs(risksAfter.y - risksBefore.y - grew) < 0.05 || risksAfter.y < risksBefore.y, 'risks moved down (or flowed to a new page)');
  // A second sync with the same content changes nothing.
  assert.equal(syncPageDoc(res.doc, fresh(next), { now: NOW }).changed, false);
});

test('sync: edited boxes keep the user text and get a pending update; accept / merge / dismiss', () => {
  const doc = userEdit(build(analysis), 'meeting.decisions', 'My own decision notes');
  const next = { ...analysis, decisions: ['Use Flutter', 'Launch in March'] };
  const res = syncPageDoc(doc, fresh(next), { now: NOW, source: 'm1' });
  assert.deepEqual(res.report.pending, ['meeting.decisions']);
  assert.equal(sectionText(res.doc, 'meeting.decisions'), 'My own decision notes');
  const box = body(res.doc, 'meeting.decisions')!;
  assert.equal(box.pendingAi?.at, NOW);
  assert.equal(box.pendingAi?.source, 'm1');
  assert.equal(box.pendingAi?.blocks?.length, 2);
  valid(res.doc);
  const [update] = pendingUpdates(res.doc);
  assert.equal(update!.key, 'meeting.decisions');
  assert.equal(update!.mine, 'My own decision notes');
  assert.match(update!.ai, /Launch in March/);
  // Syncing the same content again does not re-stamp the pending update.
  assert.equal(syncPageDoc(res.doc, fresh(next), { now: '2026-12-12T00:00:00Z' }).changed, false);

  const accepted = acceptPendingUpdate(res.doc, box.id);
  assert.match(sectionText(accepted, 'meeting.decisions'), /Use Flutter\nLaunch in March/);
  assert.equal(body(accepted, 'meeting.decisions')!.pendingAi, undefined);
  assert.equal(body(accepted, 'meeting.decisions')!.userEdited, undefined);
  assert.equal(syncPageDoc(accepted, fresh(next), { now: NOW }).changed, false);

  const merged = mergePendingUpdate(res.doc, box.id);
  assert.equal(sectionText(merged, 'meeting.decisions'), 'My own decision notes\nUse Flutter\nLaunch in March');
  assert.equal(body(merged, 'meeting.decisions')!.pendingAi, undefined);
  assert.equal(body(merged, 'meeting.decisions')!.userEdited, true);
  assert.equal(syncPageDoc(merged, fresh(next), { now: NOW }).changed, false, 'merged box is not offered the same update again');

  const dismissed = dismissPendingUpdate(res.doc, box.id);
  assert.equal(sectionText(dismissed, 'meeting.decisions'), 'My own decision notes');
  assert.equal(pendingUpdates(dismissed).length, 0);
  assert.equal(syncPageDoc(dismissed, fresh(next), { now: NOW }).changed, false, 'dismissed update is not offered again');
  // A newer AI version is offered again.
  const newer = syncPageDoc(dismissed, fresh({ ...next, decisions: [...next.decisions, 'Blue theme'] }), { now: NOW });
  assert.deepEqual(newer.report.pending, ['meeting.decisions']);
});

test('sync: accept all, and the editor actions (accept / merge / dismiss / accept all are undoable)', () => {
  let doc = build(analysis);
  doc = userEdit(doc, 'meeting.decisions', 'Mine 1');
  doc = userEdit(doc, 'meeting.risks', 'Mine 2');
  const next = { ...analysis, decisions: ['Use Flutter', 'Launch in March'], risks: ['Tight deadline', 'Budget'] };
  const synced = syncPageDoc(doc, fresh(next), { now: NOW }).doc;
  assert.equal(pendingUpdates(synced).length, 2);
  const all = acceptAllPendingUpdates(synced);
  assert.equal(pendingUpdates(all).length, 0);
  assert.match(sectionText(all, 'meeting.risks'), /Budget/);

  let s = createEditorState(synced);
  s = editorReducer(s, { type: 'mergeAi', id: body(synced, 'meeting.decisions')!.id });
  assert.equal(sectionText(s.doc, 'meeting.decisions'), 'Mine 1\nUse Flutter\nLaunch in March');
  s = editorReducer(s, { type: 'dismissAi', id: body(synced, 'meeting.risks')!.id });
  assert.equal(pendingUpdates(s.doc).length, 0);
  s = editorReducer(s, { type: 'undo' });
  s = editorReducer(s, { type: 'undo' });
  assert.equal(pendingUpdates(s.doc).length, 2);
  s = editorReducer(s, { type: 'acceptAllAi' });
  assert.equal(pendingUpdates(s.doc).length, 0);
  s = editorReducer(s, { type: 'acceptAi', id: 'missing' });
  assert.equal(pendingUpdates(s.doc).length, 0);
});

test('sync: locked boxes and user-added boxes are never changed', () => {
  const base = build(analysis);
  const locked = edit(base, 'meeting.decisions', (el) => {
    el.locked = true;
  });
  const userBox: PageElement = { ...structuredClone(body(base, 'meeting.risks')!), id: 'el_user', source: 'user', ai: undefined, blocks: [{ id: 'b1', kind: 'paragraph', runs: [{ text: 'My note' }] }], y: 250, x: 20 } as PageElement;
  delete (userBox as Partial<TextElement>).ai;
  locked.pages[0]!.elements.push(userBox);
  const res = syncPageDoc(locked, fresh({ ...analysis, decisions: ['Something else'], risks: ['Other risk', 'More'] }), { now: NOW });
  assert.deepEqual(res.report.skippedLocked, ['meeting.decisions']);
  const before = body(locked, 'meeting.decisions')!;
  const after = body(res.doc, 'meeting.decisions')!;
  assert.deepEqual(after, before, 'locked box unchanged (content and position)');
  const user = elements(res.doc).find((x) => x.el.id === 'el_user')!.el as TextElement;
  assert.equal(user.blocks[0]!.runs[0]!.text, 'My note');
  assert.equal(user.source, 'user');
  assert.equal(user.ai, undefined);
});

test('sync: deleted AI sections are tombstoned and never come back', () => {
  const doc = build(analysis);
  let s = createEditorState(doc);
  const risks = elements(doc).filter(({ el }) => el.group === 'meeting.risks' || (el.type === 'text' && el.ai?.key === 'meeting.risks'));
  assert.ok(risks.length >= 2, 'heading + body share the group');
  s = editorReducer(s, { type: 'setPage', index: risks[0]!.pageIndex });
  s = editorReducer(s, { type: 'select', ids: risks.map((r) => r.el.id) });
  s = editorReducer(s, { type: 'deleteSelected' });
  assert.ok(s.doc.deletedKeys?.includes('meeting.risks'));
  const res = syncPageDoc(s.doc, fresh({ ...analysis, risks: ['Tight deadline', 'New risk'] }), { now: NOW });
  // The transcript is switched off (kept aside) by default, so sync leaves it alone and reports it too.
  assert.deepEqual(res.report.skippedDeleted, ['meeting.risks', 'meeting.transcript']);
  assert.equal(body(res.doc, 'meeting.risks'), undefined);
  assert.ok(!elements(res.doc).some(({ el }) => el.group === 'meeting.risks'));
  // Deleting only the body (heading kept) also prevents resurrection.
  const bodyOnly = structuredClone(doc);
  for (const p of bodyOnly.pages) p.elements = p.elements.filter((el) => !(el.type === 'text' && el.ai?.key === 'meeting.decisions'));
  const res2 = syncPageDoc(bodyOnly, fresh({ ...analysis, decisions: ['Changed'] }), { now: NOW });
  assert.deepEqual(res2.report.skippedDeleted, ['meeting.decisions', 'meeting.transcript']);
});

test('sync: a new section (new item list) is inserted in generated order', () => {
  const doc = build(analysis);
  const res = syncPageDoc(doc, fresh({ ...analysis, deliverables: ['Clickable prototype'] }), { now: NOW });
  valid(res.doc);
  assert.deepEqual(res.report.inserted, ['meeting.deliverables']);
  const order = elements(res.doc)
    .filter(({ el }) => el.type === 'text' && el.ai && !el.ai.key.endsWith('transcript'))
    .sort((a, b) => a.pageIndex - b.pageIndex || a.el.y - b.el.y)
    .map(({ el }) => (el as TextElement).ai!.key);
  const expected = fresh({ ...analysis, deliverables: ['Clickable prototype'] }).sections.map((s) => s.key).filter((k) => order.includes(k));
  assert.deepEqual(order, expected);
  // No overlaps on any page.
  for (const page of res.doc.pages) {
    const boxes = page.elements.filter((el) => el.group).sort((a, b) => a.y - b.y);
    for (let i = 1; i < boxes.length; i += 1) assert.ok(boxes[i]!.y >= boxes[i - 1]!.y + boxes[i - 1]!.h - 0.05, `overlap on ${boxes[i]!.id}`);
  }
  assert.equal(syncPageDoc(res.doc, fresh({ ...analysis, deliverables: ['Clickable prototype'] }), { now: NOW }).changed, false);
});

const projectInput = (meetings: ProjectDocInput['meetings']): ProjectDocInput => ({
  id: 'pdoc',
  projectId: 'p1',
  audience: 'team',
  language: 'en',
  brand: 'Briefly AI',
  projectName: 'Hospital app',
  order: 'newest',
  overview: { clientName: 'Acme', description: 'Booking app' },
  meetings,
  now: NOW,
});
const pm = (id: string, title: string, createdAt: string, a: Record<string, unknown>) => ({ meetingId: id, title, dateLabel: createdAt.slice(0, 10), createdAt, content: { analysis: a as never, transcriptText: '', transcriptLanguage: 'en' as const } });

test('project sync: a newly processed meeting is added in project order (newest first) with its divider', () => {
  const m1 = pm('m1', 'Kickoff', '2026-12-01T10:00:00Z', analysis);
  const doc = projectPageDoc(projectInput([m1]));
  const m2 = pm('m2', 'Design review', '2026-12-08T10:00:00Z', { summary: 'Went well.', decisions: ['Blue theme'] });
  const res = syncPageDoc(doc, projectDocContent(projectInput([m2, m1])), { now: NOW });
  valid(res.doc);
  assert.ok(res.report.inserted.some((k) => k.startsWith('project.m.m2.')));
  const titles = elements(res.doc)
    .filter(({ el }) => el.type === 'text' && el.role === 'heading' && (el.group === 'project.m.m1' || el.group === 'project.m.m2'))
    .sort((a, b) => a.pageIndex - b.pageIndex || a.el.y - b.el.y)
    .map(({ el }) => (el as TextElement).blocks[0]!.runs[0]!.text);
  assert.deepEqual(titles, ['Design review', 'Kickoff']);
  assert.match(sectionText(res.doc, 'project.m.m2.decisions'), /Blue theme/);
  assert.equal(syncPageDoc(res.doc, projectDocContent(projectInput([m2, m1])), { now: NOW }).changed, false);
});

test('sync: overflow grows the box, pushes content down and flows onto new pages', () => {
  const doc = build(analysis);
  const pages = doc.pages.length;
  const many = Array.from({ length: 60 }, (_, i) => `Decision number ${i + 1}: something long enough to wrap onto a second line of the box`);
  const res = syncPageDoc(doc, fresh({ ...analysis, decisions: many }), { now: NOW });
  valid(res.doc);
  assert.ok(res.doc.pages.length > pages, 'new pages were added');
  const chain = boundSections(res.doc).get('meeting.decisions')!;
  assert.ok(chain.length > 1, 'the box continues on the next page');
  assert.equal(new Set(chain.map((p) => p.el.flow?.chain)).size, 1);
  assert.equal(sectionText(res.doc, 'meeting.decisions').split('\n').length, 60);
  for (const page of res.doc.pages)
    for (const el of page.elements) assert.ok(el.locked || el.y + el.h <= page.h - res.doc.theme.margin.bottom + 0.05 || el.y <= res.doc.theme.margin.top + 0.05, `${el.id} passes the bottom margin`);
  // Re-sync is stable, and shrinking back joins the parts again.
  assert.equal(syncPageDoc(res.doc, fresh({ ...analysis, decisions: many }), { now: NOW }).changed, false);
  const back = syncPageDoc(res.doc, fresh(analysis), { now: NOW }).doc;
  assert.equal(boundSections(back).get('meeting.decisions')!.length, 1);
  assert.equal(sectionText(back, 'meeting.decisions'), 'Use Flutter');
  valid(back);
});

test('fresh content: Hindi documents reuse the translation memory; only new text is translated', async () => {
  const calls: Array<Record<string, string>> = [];
  const translate = async (texts: Record<string, string>) => {
    calls.push(texts);
    return Object.fromEntries(Object.entries(texts).map(([id, t]) => [id, `हि:${t}`]));
  };
  const src = { brand: 'Briefly AI', meeting: { id: 'm1', title: 'Kickoff', createdAt: NOW, analysis, transcript: { language: 'en', fullText: 'Hello.' } } };
  const shell = { ...build(analysis), language: 'hi' as const, scope: { kind: 'meeting' as const, id: 'm1' } };
  const first = await freshContentFor(shell, src, translate);
  assert.ok(first && first.translationMemory && calls.length === 1);
  const withMemory = { ...shell, meta: { ...shell.meta, translationMemory: first.translationMemory } };
  const again = await freshContentFor(withMemory, src, translate);
  assert.equal(calls.length, 1, 'nothing new to translate');
  assert.deepEqual(again!.content, first.content);
  await freshContentFor(withMemory, { ...src, meeting: { ...src.meeting, analysis: { ...analysis, decisions: ['Use Flutter', 'Blue theme'] } } }, translate);
  assert.deepEqual(Object.values(calls[1]!), ['Blue theme']);
  // Without a translator, missing translations are an error (the sync of that document fails alone).
  await assert.rejects(translateWithMemory({ a: 'New' }, 'hi', {}, undefined));
  assert.deepEqual(translationMemoryOf({ a: 'x' }, { a: 'y' }), { [hashText('x')]: 'y' });
  // Plans have no fresh content (versioned).
  assert.equal(await freshContentFor({ ...shell, scope: { kind: 'plan', id: 'x' } }, src, translate), null);
});
