import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pdfLabels } from '../pdf/labels.ts';
import { collectTexts } from '../pdf/translate.ts';
import { buildProjectPdfContent, orderProjectMeetings, projectContentSections, projectPageDoc, type ProjectDocInput } from './convert.ts';
import { parsePageDoc, type PageDoc, type TextElement } from './types.ts';

const kickoff = {
  summary: 'Client wants a hospital app.',
  keyPoints: ['Booking first'],
  decisions: ['Use Flutter'],
  requirements: [
    { title: 'Booking', description: 'Online booking', status: 'confirmed', priority: 'high' },
    { title: 'Doctor chat', description: 'Chat', status: 'suggested', priority: 'low' },
  ],
  actionItems: [{ task: 'Send quote', owner: 'Asha', dueDate: 'Friday' }],
  risks: ['Tight deadline'],
  budget: { discussed: true, amount: 50000, currency: 'INR', notes: 'Fixed price' },
  timeline: { deadline: 'March', notes: '' },
};
const review = {
  summary: 'Design review went well.',
  decisions: ['Blue theme'],
  deliverables: ['Clickable prototype'],
  risks: ['Payment gateway approval'],
  pendingQuestions: ['Which SMS provider?'],
};

const input = (over: Partial<ProjectDocInput> = {}): ProjectDocInput => ({
  id: 'p1-doc',
  projectId: 'p1',
  audience: 'team',
  language: 'en',
  brand: 'Briefly AI',
  projectName: 'Hospital app',
  overview: { clientName: 'Acme Health', description: 'Patient booking app.', timeline: 'Q1 2027', budget: 900000, currency: 'INR', internalOverview: '## Status\n- Client is price sensitive' },
  meetings: [
    { meetingId: 'm1', title: 'Kickoff', dateLabel: '1 Dec 2026', createdAt: '2026-12-01T10:00:00Z', content: { analysis: kickoff, transcriptText: 'Hello from kickoff.', transcriptLanguage: 'en' } },
    { meetingId: 'm2', title: 'Design review', dateLabel: '8 Dec 2026', createdAt: '2026-12-08T10:00:00Z', content: { analysis: review, transcriptText: 'Review transcript.', transcriptLanguage: 'en' } },
  ],
  ...over,
});

const texts = (doc: PageDoc) => doc.pages.flatMap((p) => p.elements).filter((e): e is TextElement => e.type === 'text');
const allText = (doc: PageDoc) => texts(doc).flatMap((e) => e.blocks.map((b) => b.runs.map((r) => r.text).join(''))).join('\n');
const partTitles = (doc: PageDoc) => texts(doc).filter((e) => e.role === 'heading' && e.style.fontSize === 16).map((e) => e.blocks[0]!.runs[0]!.text);

test('project document: overview, then one part per meeting, newest first like the project page', () => {
  const doc = projectPageDoc(input());
  assert.deepEqual(parsePageDoc(JSON.parse(JSON.stringify(doc))), doc);
  assert.deepEqual(doc.scope, { kind: 'project', id: 'p1' });
  assert.equal(doc.title, 'Hospital app');
  assert.deepEqual(partTitles(doc), ['Design review', 'Kickoff']);
  const t = allText(doc);
  assert.ok(t.indexOf('Project overview') < t.indexOf('Design review'));
  assert.match(t, /Project report · Acme Health · 2 meetings/);
  assert.match(t, /Period: 1 Dec 2026 – 8 Dec 2026/);
  assert.match(t, /8 Dec 2026/);
  // Oldest-first is available too.
  assert.deepEqual(partTitles(projectPageDoc(input({ order: 'oldest' }))), ['Kickoff', 'Design review']);
});

test('project document: team version has everything, client version only client-safe content', () => {
  const team = allText(projectPageDoc(input({ showTranscripts: true })));
  for (const s of ['Tight deadline', 'Payment gateway approval', 'INR 50000', 'Budget: INR 900000', 'Internal overview', 'Client is price sensitive', 'Hello from kickoff.', 'Doctor chat', 'Key points']) {
    assert.ok(team.includes(s), `team should include ${s}`);
  }
  const client = allText(projectPageDoc(input({ audience: 'client' })));
  for (const s of ['Tight deadline', 'Payment gateway approval', '50000', '900000', 'Internal overview', 'price sensitive', 'Hello from kickoff.', 'Review transcript.', 'Doctor chat', 'Key points', 'Risks', 'Transcript']) {
    assert.ok(!client.includes(s), `client must not include ${s}`);
  }
  for (const s of ['Client wants a hospital app.', 'Use Flutter', 'Booking', 'Clickable prototype', 'Send quote', 'Which SMS provider?', 'Agreed requirements', 'Next steps to confirm', 'Prepared for the client']) {
    assert.ok(client.includes(s), `client should include ${s}`);
  }
});

test('project document: per-meeting keys are stable across languages and meetings never collide', () => {
  const en = projectContentSections(input());
  const keys = en.flatMap((s) => s.blocks.map((b) => b.aiKey).filter(Boolean));
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(en.some((s) => s.key === 'project.m.m1.decisions'));
  assert.ok(en.some((s) => s.key === 'project.m.m2.decisions'));
  assert.ok(en.find((s) => s.key === 'project.m.m1')?.part);
  // Translation ids are prefixed per meeting.
  const { texts: ids } = collectTexts((tr) => buildProjectPdfContent(input(), pdfLabels('hi'), 'hi', 'team', tr));
  assert.equal(ids['m.m1.summary'], 'Client wants a hospital app.');
  assert.equal(ids['m.m2.summary'], 'Design review went well.');
  assert.equal(ids['p.description'], 'Patient booking app.');
  const hi = projectContentSections(input({ language: 'hi', translations: { 'm.m1.summary': 'क्लाइंट को अस्पताल ऐप चाहिए।' } }));
  assert.deepEqual(
    hi.flatMap((s) => s.blocks.map((b) => b.aiKey)),
    en.flatMap((s) => s.blocks.map((b) => b.aiKey)),
  );
});

test('project document: Hindi headings, chrome and translated text', () => {
  const hi = pdfLabels('hi');
  const doc = projectPageDoc(input({ language: 'hi', translations: { 'm.m1.summary': 'क्लाइंट को अस्पताल ऐप चाहिए।', 'm.m2.title': 'डिज़ाइन समीक्षा' } }));
  const t = allText(doc);
  for (const s of [hi.projectOverview, hi.summary, hi.decisions, hi.projectReport, hi.internalTeam, `${hi.meetings}: 2`, 'क्लाइंट को अस्पताल ऐप चाहिए।']) assert.ok(t.includes(s), `hindi should include ${s}`);
  assert.ok(!t.includes('Project overview'));
  assert.deepEqual(partTitles(doc), ['डिज़ाइन समीक्षा', 'Kickoff']);
  assert.equal(doc.language, 'hi');
  assert.match(doc.fileTitle, /team_hi/);
  assert.notEqual(hi.projectOverview, pdfLabels('en').projectOverview);
});

test('project document: a meeting title is never left alone at the bottom of a page', () => {
  const many = Array.from({ length: 9 }, (_, i) => ({
    meetingId: `m${i}`,
    title: `Meeting ${i}`,
    dateLabel: `${i + 1} Dec 2026`,
    createdAt: `2026-12-${String(i + 1).padStart(2, '0')}T10:00:00Z`,
    content: { analysis: { ...kickoff, decisions: Array.from({ length: 6 }, (_, k) => `Decision ${i}.${k} with enough words to take a line`) }, transcriptText: '' },
  }));
  const doc = projectPageDoc(input({ meetings: many }));
  assert.ok(doc.pages.length > 2);
  for (const page of doc.pages) {
    const els = page.elements.filter((e): e is TextElement => e.type === 'text');
    const last = els.filter((e) => e.role !== 'footer').at(-1);
    assert.ok(!(last?.role === 'heading') && !(last?.role === 'subtitle' && els.at(-2)?.style.fontSize === 16), 'page ends with a divider');
  }
  assert.equal(partTitles(doc).length, 9);
});

test('project document: meetings without content are skipped; ordering handles missing dates', () => {
  const doc = projectPageDoc(input({ meetings: [...input().meetings, { meetingId: 'empty', title: 'Not analysed', content: { analysis: null, transcriptText: '' } }] }));
  assert.ok(!allText(doc).includes('Not analysed'));
  const ordered = orderProjectMeetings([{ createdAt: undefined, n: 'x' }, { createdAt: '2026-01-02', n: 'b' }, { createdAt: '2026-01-01', n: 'a' }]);
  assert.deepEqual(ordered.map((m) => m.n), ['b', 'a', 'x']);
  assert.deepEqual(orderProjectMeetings(ordered, 'oldest').map((m) => m.n), ['a', 'b', 'x']);
});
