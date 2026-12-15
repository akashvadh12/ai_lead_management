import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pdfLabels } from '../pdf/labels.ts';
import type { ProjectPlanData } from '../plans/types.ts';
import {
  TEAM_ONLY_MEETING_SECTIONS,
  buildMeetingAudienceSections,
  meetingPageDoc,
  parseSectionText,
  planPageDoc,
} from './convert.ts';
import { layoutPageDoc, type DocContent } from './layout.ts';
import { estimateLines, estimateMeasurer } from './measure.ts';
import { renderPageDocHtml } from './render.ts';
import { PAGE_DOC_SCHEMA_VERSION, parsePageDoc, safeParsePageDoc, type PageDoc, type TextElement } from './types.ts';
import { hashText } from './units.ts';
import { translatorFrom } from '../pdf/translate.ts';

const analysis = {
  summary: 'Client wants a hospital app.',
  keyPoints: ['Booking', 'Payments'],
  clientObjectives: ['Reduce queues'],
  decisions: ['Use Flutter', 'Weekly demos'],
  requirements: [
    { title: 'Booking', description: 'Online booking', status: 'confirmed', priority: 'high' },
    { title: 'Chat', description: 'Doctor chat', status: 'suggested', priority: 'low' },
  ],
  technologyStack: ['Flutter'],
  actionItems: [{ task: 'Send quote', owner: 'Asha', dueDate: 'Friday' }],
  pendingQuestions: ['Which payment gateway?'],
  risks: ['Tight deadline'],
  timeline: { deadline: 'March', notes: '' },
  budget: { discussed: true, amount: 50000, currency: 'INR', notes: 'Fixed' },
};

const base = {
  id: 'doc1',
  meetingId: 'm1',
  language: 'en' as const,
  brand: 'Resiliencesoft Briefly AI',
  title: 'Kickoff',
  subtitle: '11 Dec 2026 · Hospital',
  content: { analysis, transcriptText: 'Hello.\nHi there.', transcriptLanguage: 'en' as const },
};

const texts = (doc: PageDoc) => doc.pages.flatMap((p) => p.elements).filter((e): e is TextElement => e.type === 'text');
const allText = (doc: PageDoc) => texts(doc).flatMap((e) => e.blocks.map((b) => b.runs.map((r) => r.text).join(''))).join('\n');

test('schema: generated documents validate, bad input is rejected, missing version migrates', () => {
  const doc = meetingPageDoc({ ...base, audience: 'team' });
  assert.equal(doc.schemaVersion, PAGE_DOC_SCHEMA_VERSION);
  assert.deepEqual(parsePageDoc(JSON.parse(JSON.stringify(doc))), doc);
  const { schemaVersion: _v, ...noVersion } = doc;
  assert.equal(parsePageDoc(noVersion).schemaVersion, PAGE_DOC_SCHEMA_VERSION);
  assert.equal(safeParsePageDoc({ ...doc, audience: 'boss' }).success, false);
  assert.equal(safeParsePageDoc({ ...doc, pages: [] }).success, false);
  const badColour = structuredClone(doc);
  (badColour.pages[0]!.elements[0] as TextElement).style.color = 'red';
  assert.equal(safeParsePageDoc(badColour).success, false);
  const withImage = structuredClone(doc);
  withImage.pages[0]!.elements.push({ id: 'img', type: 'image', x: 10, y: 10, w: 40, h: 20, source: 'user', fit: 'contain', src: { kind: 'asset', assetId: 'a1' } });
  assert.equal(safeParsePageDoc(withImage).success, true);
});

test('client version mirrors Flutter: no internal sections, confirmed requirements only, renamed headings', () => {
  const labels = pdfLabels('en');
  const ids = (a: 'client' | 'team') => buildMeetingAudienceSections(base.content, labels, 'en', a, translatorFrom(null)).map((s) => s.id);
  const team = ids('team');
  const client = ids('client');
  for (const id of TEAM_ONLY_MEETING_SECTIONS) assert.ok(!client.includes(id), id);
  assert.ok(team.includes('risks') && team.includes('transcript') && team.includes('keyPoints'));
  const doc = meetingPageDoc({ ...base, audience: 'client' });
  const body = allText(doc);
  assert.ok(body.includes('Booking — Online booking'));
  assert.ok(!body.includes('Chat'), 'suggested requirement hidden');
  assert.ok(!body.includes('confirmed') && !body.includes('INR'), 'no status or budget');
  assert.ok(body.includes(labels.agreedRequirements) && body.includes(labels.nextSteps));
  assert.ok(body.includes(`${labels.preparedForClient} · Resiliencesoft Briefly AI`));
  const teamDoc = meetingPageDoc({ ...base, audience: 'team' });
  assert.ok(allText(teamDoc).includes(`${labels.internalTeam} · Resiliencesoft Briefly AI`));
  assert.ok(allText(teamDoc).includes('INR 50000'));
  assert.match(doc.fileTitle, /^Kickoff_client_en$/);
});

test('AI keys are stable across order changes and languages; transcript is synced but has no AI items', () => {
  const doc = meetingPageDoc({ ...base, audience: 'team', showTranscripts: true });
  const reordered = meetingPageDoc({ ...base, audience: 'team', content: { ...base.content, analysis: { ...analysis, decisions: ['Weekly demos', 'Use Flutter'] } } });
  const decisionKeys = (d: PageDoc) =>
    texts(d).filter((e) => e.ai?.key === 'meeting.decisions').flatMap((e) => e.blocks.map((b) => b.ai!.key)).sort();
  assert.equal(decisionKeys(doc).length, 2);
  assert.deepEqual(decisionKeys(doc), decisionKeys(reordered));
  const hindi = meetingPageDoc({ ...base, audience: 'team', language: 'hi', translations: { 'dec.0': 'Flutter का उपयोग करें', 'dec.1': 'साप्ताहिक डेमो' } });
  assert.deepEqual(decisionKeys(hindi), decisionKeys(doc));
  const hb = texts(hindi).find((e) => e.ai?.key === 'meeting.decisions')!.blocks[0]!;
  assert.equal(hb.runs[0]!.text, 'Flutter का उपयोग करें');
  assert.equal(hb.ai!.baseHash, hashText('Flutter का उपयोग करें'));
  const transcript = texts(doc).filter((e) => e.role === 'body' && e.style.preWrap);
  assert.ok(transcript.length > 0);
  assert.ok(transcript.every((e) => e.source === 'template' && e.ai?.key === 'meeting.transcript' && e.blocks.every((b) => !b.ai)));
  const allKeys = texts(doc).flatMap((e) => e.blocks.map((b) => b.ai?.key).filter(Boolean));
  assert.equal(new Set(allKeys).size, allKeys.length, 'item keys are unique');
});

test('parseSectionText matches blockHtml rules', () => {
  assert.deepEqual(parseSectionText('Intro\n• one\n- two\n\nEnd'), [
    { kind: 'paragraph', text: 'Intro' },
    { kind: 'bullet', text: 'one' },
    { kind: 'bullet', text: 'two' },
    { kind: 'paragraph', text: 'End' },
  ]);
});

test('estimateLines wraps by width and handles Devanagari marks', () => {
  assert.equal(estimateLines('short', 178, 11.5), 1);
  const long = 'word '.repeat(200);
  const lines = estimateLines(long, 178, 11.5);
  assert.ok(lines > 8 && lines < 20, String(lines));
  assert.ok(estimateLines(long, 89, 11.5) >= lines * 2 - 1);
  assert.ok(estimateLines('क्लाइंट को अस्पताल का ऐप चाहिए', 178, 11.5) === 1);
});

test('pagination: elements stay inside page margins, long sections continue on new pages', () => {
  const many = Array.from({ length: 120 }, (_, i) => `Decision number ${i} about the hospital booking flow and payments`);
  const longParagraph = 'Long transcript line '.repeat(900);
  const doc = meetingPageDoc({
    ...base,
    audience: 'team',
    showTranscripts: true,
    content: { analysis: { ...analysis, decisions: many }, transcriptText: longParagraph, transcriptLanguage: 'en' },
  });
  assert.ok(doc.pages.length >= 4, `pages: ${doc.pages.length}`);
  for (const page of doc.pages) {
    for (const el of page.elements) {
      assert.ok(el.x >= 16 - 0.01 && el.x + el.w <= 210 - 16 + 0.01, `x ${el.id}`);
      assert.ok(el.y >= 18 - 0.01, `top ${el.id}`);
      assert.ok(el.y + el.h <= 297 - 18 + 0.05, `bottom ${el.id} ${el.y + el.h}`);
    }
    // No overlapping boxes on a page.
    const boxes = [...page.elements].sort((a, b) => a.y - b.y);
    for (let i = 1; i < boxes.length; i++) assert.ok(boxes[i]!.y >= boxes[i - 1]!.y + boxes[i - 1]!.h - 0.05, `overlap ${boxes[i]!.id}`);
  }
  const decisionParts = texts(doc).filter((e) => e.ai?.key === 'meeting.decisions');
  assert.ok(decisionParts.length >= 2);
  assert.equal(new Set(decisionParts.map((e) => e.flow?.chain)).size, 1);
  assert.deepEqual(decisionParts.map((e) => e.flow?.part), decisionParts.map((_, i) => i));
  assert.equal(decisionParts.reduce((n, e) => n + e.blocks.length, 0), 120, 'no item lost or duplicated');
  // The long transcript paragraph is split between words and nothing is lost.
  const transcriptWords = texts(doc)
    .filter((e) => e.style.preWrap)
    .flatMap((e) => e.blocks.map((b) => b.runs[0]!.text))
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;
  assert.equal(transcriptWords, longParagraph.trim().split(/\s+/).length);
  // A heading is never the last thing on a page.
  for (const page of doc.pages) {
    const last = [...page.elements].filter((e) => e.type === 'text').sort((a, b) => a.y - b.y).pop() as TextElement;
    assert.notEqual(last.role, 'heading');
  }
});

test('layout uses the injected measurer', () => {
  const content: DocContent = { brand: 'B', title: 'T', footer: 'F', sections: [{ key: 's', title: 'S', ai: true, blocks: Array.from({ length: 20 }, (_, i) => ({ kind: 'bullet' as const, text: `item ${i}`, aiKey: `s:${i}` })) }] };
  const meta = { id: 'x', fileTitle: 'x', scope: { kind: 'meeting' as const, id: 'm' }, audience: 'team' as const, language: 'en' as const, generator: 't' };
  const tall = { height: (el: Parameters<typeof estimateMeasurer.height>[0]) => el.blocks.length * 20 };
  assert.equal(layoutPageDoc(content, meta).pages.length, 1);
  assert.ok(layoutPageDoc(content, meta, { measurer: tall }).pages.length >= 2);
});

test('plan converter keeps every section and binds AI keys', () => {
  const plan: ProjectPlanData = {
    title: 'Hospital plan',
    summary: 'Build the app.',
    objectives: ['Launch in March'],
    phases: [{ name: 'Discovery', description: 'Workshops', milestones: [{ title: 'Sign-off' }], tasks: [{ id: 'T1', title: 'Interview staff', priority: 'high', status: 'todo' }], deliverables: ['Spec'] }],
    deliverables: [{ title: 'App' }],
    timeline: { totalDurationWeeks: 12 },
    risks: [{ risk: 'Scope creep', impact: 'high' }],
    team: [{ role: 'PM', name: 'Asha' }],
    assumptions: ['Client gives API access'],
    openQuestions: ['Hosting?'],
  };
  const doc = planPageDoc({ id: 'p', planId: 'plan1', audience: 'team', language: 'en', brand: 'B', title: plan.title, subtitle: 'Hospital · Version 2', projectName: 'Hospital', version: 2, plan });
  const body = allText(doc);
  for (const s of ['Build the app.', 'Launch in March', '1. Discovery', 'T1 Interview staff', 'Scope creep', 'PM — Asha', 'Hosting?']) assert.ok(body.includes(s), s);
  assert.ok(texts(doc).some((e) => e.ai?.key === 'plan.phase-0'));
  assert.equal(doc.scope.kind, 'plan');
});

test('renderer: A4 pages, absolute mm positions, font CSS, escaping and safe images', () => {
  const doc = meetingPageDoc({ ...base, audience: 'client', title: 'Kickoff <script>' });
  doc.pages[0]!.elements.push(
    { id: 'img1', type: 'image', x: 150, y: 20, w: 40, h: 20, source: 'user', fit: 'contain', src: { kind: 'url', url: 'javascript:alert(1)' } },
    { id: 'img2', type: 'image', x: 150, y: 20, w: 40, h: 20, source: 'user', fit: 'cover', src: { kind: 'asset', assetId: 'a1' } },
    { id: 'logo', type: 'logo', x: 170, y: 18, w: 24, h: 10, source: 'template', fit: 'contain' },
    { id: 'hidden', type: 'shape', shape: 'rect', x: 0, y: 0, w: 1, h: 1, source: 'user', fill: '#ff0000', hidden: true },
  );
  doc.theme = { ...doc.theme, logo: { kind: 'url', url: 'https://example.com/logo.png' } };
  const html = renderPageDocHtml(doc, { fontCss: "@font-face{font-family:'BrieflyNoto'}", resolveAsset: (id) => (id === 'a1' ? 'https://storage.example.com/a1.png' : undefined) });
  assert.ok(html.includes('@page { size: 210mm 297mm; margin: 0; }'));
  assert.ok(html.includes("@font-face{font-family:'BrieflyNoto'}"));
  assert.ok(html.includes("font-family: 'BrieflyNoto'"));
  assert.equal((html.match(/class="page"/g) ?? []).length, doc.pages.length);
  assert.ok(html.includes('left:16mm;top:18mm'));
  assert.ok(html.includes('Kickoff &lt;script&gt;') && !html.includes('<script>'));
  assert.ok(!html.includes('javascript:'));
  assert.ok(html.includes('src="https://storage.example.com/a1.png"'));
  assert.ok(html.includes('src="https://example.com/logo.png"'));
  assert.ok(!html.includes('data-id="hidden"'));
  assert.ok(html.includes('<ul><li>'));
  assert.ok(html.includes('lang="en"'));
});

test('Hindi document renders Devanagari with the hi lang tag', () => {
  const doc = meetingPageDoc({ ...base, audience: 'team', language: 'hi', translations: { summary: 'क्लाइंट को अस्पताल का ऐप चाहिए।' } });
  const html = renderPageDocHtml(doc);
  assert.ok(html.includes('lang="hi"'));
  assert.ok(html.includes('क्लाइंट को अस्पताल का ऐप चाहिए।'));
  assert.ok(html.includes(pdfLabels('hi').summary));
});
