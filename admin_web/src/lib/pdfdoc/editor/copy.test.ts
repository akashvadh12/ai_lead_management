import assert from 'node:assert/strict';
import { test } from 'node:test';

import { meetingPageDoc } from '../convert.ts';
import { parsePageDoc, type ImageElement, type PageDoc, type TextElement } from '../types.ts';
import { audienceLabel, copyIntoDocument, copySummary, payloadAssetIds, siblingAudience, toUserCopy } from './copy.ts';

const content = {
  analysis: { summary: 'Hospital app.', decisions: ['Use Flutter', 'Weekly demos'], risks: ['Tight deadline'], actionItems: [{ task: 'Send quote', owner: 'Asha' }] },
  transcriptText: 'Hello.',
};
const make = (audience: 'client' | 'team'): PageDoc =>
  meetingPageDoc({ id: `d-${audience}`, meetingId: 'm1', audience, language: 'en', brand: 'Briefly', title: 'Kickoff', content });

const image: ImageElement = { id: 'img1', type: 'image', x: 200, y: 280, w: 60, h: 40, source: 'user', fit: 'contain', src: { kind: 'asset', assetId: 'a1' } };

test('copy: siblings and labels', () => {
  assert.equal(siblingAudience('client'), 'team');
  assert.equal(siblingAudience('team'), 'client');
  assert.equal(audienceLabel('team'), 'Team member version');
});

test('copy: selected elements become user content on the same page of the sibling', () => {
  const team = make('team');
  const client = make('client');
  const body = team.pages[0]!.elements.find((e): e is TextElement => e.type === 'text' && e.role === 'body' && !!e.ai)!;
  assert.ok(body.blocks.some((b) => b.ai));
  const before = JSON.stringify(client);
  const result = copyIntoDocument(client, { kind: 'elements', pageIndex: 5, elements: [body, image] }, { a1: 'b9' });
  assert.equal(JSON.stringify(client), before, 'target is not mutated');
  assert.equal(result.pageIndex, client.pages.length - 1, 'clamped to the last page');
  assert.equal(result.count, 2);
  const added = result.doc.pages[result.pageIndex]!.elements.slice(-2);
  const [text, img] = added as [TextElement, ImageElement];
  assert.notEqual(text.id, body.id);
  assert.equal(text.source, 'user');
  assert.equal(text.ai, undefined);
  assert.ok(text.blocks.every((b) => !b.ai && !body.blocks.some((o) => o.id === b.id)));
  assert.deepEqual(text.blocks.map((b) => b.runs), body.blocks.map((b) => b.runs));
  assert.deepEqual(img.src, { kind: 'asset', assetId: 'b9' }, 'image remapped to the copy in the target');
  assert.ok(img.x + img.w <= 210 && img.y + img.h <= 297, 'kept on the page');
  assert.deepEqual(parsePageDoc(JSON.parse(JSON.stringify(result.doc))), result.doc);
  assert.equal(copySummary({ kind: 'elements', pageIndex: 5, elements: [body, image] }, result, 'client'), `Copied 2 items to page ${result.pageIndex + 1} of the Client version.`);
});

test('copy: pages are appended with fresh ids and no AI bindings or flow chains', () => {
  const team = make('team');
  const client = make('client');
  const payload = { kind: 'pages' as const, pages: team.pages };
  const result = copyIntoDocument(client, payload);
  assert.equal(result.doc.pages.length, client.pages.length + team.pages.length);
  assert.equal(result.pageIndex, client.pages.length);
  const copied = result.doc.pages.slice(client.pages.length);
  assert.ok(copied.every((p, i) => p.id !== team.pages[i]!.id));
  const els = copied.flatMap((p) => p.elements);
  assert.ok(els.every((e) => e.source === 'user' && !e.ai && !e.pendingAi && !(e.type === 'text' && e.flow)));
  assert.ok(els.some((e) => e.type === 'text' && e.blocks.some((b) => b.runs.some((r) => r.text.includes('Tight deadline')))));
  assert.deepEqual(parsePageDoc(JSON.parse(JSON.stringify(result.doc))), result.doc);
  assert.match(copySummary(payload, result, 'client'), /^Copied (the page|\d+ pages) to the Client version/);
});

test('copy: asset ids to re-upload, and unknown assets stay as they are', () => {
  assert.deepEqual(payloadAssetIds({ kind: 'elements', pageIndex: 0, elements: [image, { ...image, id: 'img2' }] }), ['a1']);
  assert.deepEqual(payloadAssetIds({ kind: 'pages', pages: [{ id: 'p', w: 210, h: 297, elements: [image] }] }), ['a1']);
  assert.deepEqual((toUserCopy(image) as ImageElement).src, image.src);
});
