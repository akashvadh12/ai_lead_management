import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pdfLabels } from '../pdf/labels.ts';
import { buildMeetingPdfSections, withTranscriptChoice, type MeetingPdfInput } from '../pdf/meeting.ts';
import { emailDocumentSchema } from '../../server/documents/sharing.ts';
import { meetingPageDoc, projectPageDoc, type ProjectDocInput } from './convert.ts';
import { createEditorState, editorReducer } from './editor/state.ts';
import { buildPrintableDocument } from './printable.ts';
import { hasTranscript, isTranscriptKey, showsTranscript, withTranscripts } from './transcripts.ts';
import { listStructure } from './structure.ts';
import { parsePageDoc, type PageDoc, type TextElement } from './types.ts';

const analysis = { summary: 'Client wants a hospital app.', decisions: ['Use Flutter'], risks: ['Tight deadline'], actionItems: [{ task: 'Send quote', owner: 'Asha' }] };
const content: MeetingPdfInput = { analysis, transcriptText: 'SECRET transcript line one.\nSECRET transcript line two.', transcriptLanguage: 'en' };
const base = { id: 'doc1', meetingId: 'm1', language: 'en' as const, brand: 'Briefly', title: 'Kickoff', content };

const text = (doc: PageDoc) =>
  doc.pages
    .flatMap((p) => p.elements)
    .filter((e): e is TextElement => e.type === 'text')
    .flatMap((e) => e.blocks.map((b) => b.runs.map((r) => r.text).join('')))
    .join('\n');
const fonts = { regular: 'data:font/ttf;base64,AA==', bold: 'data:font/ttf;base64,AA==' };

test('transcripts: a new team or client document keeps the transcript switched off by default', () => {
  for (const audience of ['team', 'client'] as const) {
    const doc = meetingPageDoc({ ...base, audience });
    assert.ok(!text(doc).includes('SECRET'), audience + ' document must not show the transcript');
    assert.ok(hasTranscript(doc), audience + ' keeps the transcript to opt into');
    assert.ok(!showsTranscript(doc));
    assert.deepEqual(Object.keys(doc.hiddenSections ?? {}), ['meeting.transcript']);
    parsePageDoc(JSON.parse(JSON.stringify(doc)));
  }
});

test('transcripts: opting in shows it, opting out again gives back the same pages', () => {
  const off = meetingPageDoc({ ...base, audience: 'team' });
  const on = withTranscripts(off, true);
  assert.ok(text(on).includes('SECRET transcript line one.') && text(on).includes('SECRET transcript line two.'));
  assert.ok(showsTranscript(on) && on.hiddenSections === undefined);
  assert.equal(text(withTranscripts(on, false)), text(off));
  assert.equal(withTranscripts(off, false), off, 'nothing to change returns the same document');
  assert.equal(text(meetingPageDoc({ ...base, audience: 'client', showTranscripts: true })).includes('SECRET'), true);
});

test('transcripts: a saved document that still shows the transcript is hidden at render time, no migration needed', () => {
  const legacy = meetingPageDoc({ ...base, audience: 'team', showTranscripts: true });
  assert.ok(text(legacy).includes('SECRET'));
  const shown = withTranscripts(legacy, false);
  assert.ok(!text(shown).includes('SECRET'));
  assert.ok(hasTranscript(shown));
  assert.ok(text(withTranscripts(shown, true)).includes('SECRET'));
  // The Sections list still knows the transcript (the editor panel hides it behind isTranscriptKey).
  assert.ok(listStructure(shown).some((s) => isTranscriptKey(s.key) && s.hidden));
});

test('transcripts: documents without a transcript are left alone', () => {
  const doc = meetingPageDoc({ ...base, audience: 'team', content: { analysis } });
  assert.ok(!hasTranscript(doc));
  assert.equal(withTranscripts(doc, false), doc);
  assert.equal(withTranscripts(doc, true), doc);
});

test('transcripts: the editor never opens, restores or applies a document with the transcript showing', () => {
  const legacy = meetingPageDoc({ ...base, audience: 'team', showTranscripts: true });
  const s = createEditorState(legacy);
  assert.ok(!text(s.doc).includes('SECRET') && hasTranscript(s.doc));
  const replaced = editorReducer(createEditorState(meetingPageDoc({ ...base, audience: 'team' })), { type: 'replaceDoc', doc: legacy });
  assert.ok(!text(replaced.doc).includes('SECRET'));
  const applied = editorReducer(s, { type: 'applyDoc', doc: legacy });
  assert.ok(!text(applied.doc).includes('SECRET'));
});

const projectInput = (over: Partial<ProjectDocInput> = {}): ProjectDocInput => ({
  id: 'p1',
  projectId: 'p1',
  audience: 'team',
  language: 'en',
  brand: 'Briefly',
  projectName: 'Hospital app',
  overview: { clientName: 'Acme' },
  meetings: [
    { meetingId: 'm1', title: 'Kickoff', dateLabel: '1 Dec 2026', createdAt: '2026-12-01T10:00:00Z', content: { analysis, transcriptText: 'ALPHA transcript.' } },
    { meetingId: 'm2', title: 'Review', dateLabel: '8 Dec 2026', createdAt: '2026-12-08T10:00:00Z', content: { analysis, transcriptText: 'BETA transcript.' } },
  ],
  ...over,
});

test('transcripts: project documents hide every meeting transcript by default and show them all when opted in', () => {
  for (const audience of ['team', 'client'] as const) {
    const off = projectPageDoc(projectInput({ audience }));
    assert.ok(!text(off).includes('ALPHA') && !text(off).includes('BETA'), audience);
    assert.deepEqual(Object.keys(off.hiddenSections ?? {}).sort(), ['project.m.m1.transcript', 'project.m.m2.transcript']);
    const on = withTranscripts(off, true);
    assert.ok(text(on).includes('ALPHA') && text(on).includes('BETA'), audience);
  }
});

test('transcripts: the printable HTML (app export, email, share link) leaves the transcript out unless asked', () => {
  const saved = meetingPageDoc({ ...base, audience: 'team', showTranscripts: true });
  const hidden = meetingPageDoc({ ...base, audience: 'team' });
  for (const doc of [saved, hidden]) {
    const preview = buildPrintableDocument(doc, { fontUrls: fonts, assetUrls: {} });
    assert.ok(!preview.html.includes('SECRET'), 'default export has no transcript');
    assert.ok(preview.hasTranscript && !preview.includesTranscripts);
    const off = buildPrintableDocument(doc, { fontUrls: fonts, assetUrls: {}, includeTranscripts: false });
    assert.ok(!off.html.includes('SECRET'));
    const on = buildPrintableDocument(doc, { fontUrls: fonts, assetUrls: {}, includeTranscripts: true });
    assert.ok(on.html.includes('SECRET transcript line one.'), 'opt-in export has it');
    assert.ok(on.includesTranscripts && on.hasTranscript);
  }
  const none = buildPrintableDocument(meetingPageDoc({ ...base, audience: 'team', content: { analysis } }), { fontUrls: fonts, assetUrls: {}, includeTranscripts: true });
  assert.ok(!none.hasTranscript && !none.includesTranscripts);
});

test('transcripts: Full PDF input drops the transcript unless it is asked for', () => {
  const labels = pdfLabels('en');
  const ids = (input: MeetingPdfInput) => buildMeetingPdfSections(input, labels, 'en', (_id, t) => t).map((s) => s.id);
  assert.ok(ids(content).includes('transcript'), 'the builder itself still knows the section');
  assert.ok(!ids(withTranscriptChoice(content)).includes('transcript'));
  assert.ok(!ids(withTranscriptChoice(content, false)).includes('transcript'));
  assert.ok(ids(withTranscriptChoice(content, true)).includes('transcript'));
});

test('transcripts: emailed PDFs have no transcript unless includeTranscripts is sent', () => {
  const body = { to: ['a@example.com'], subject: 'PDF' };
  assert.equal(emailDocumentSchema.parse(body).includeTranscripts, false);
  assert.equal(emailDocumentSchema.parse({ ...body, includeTranscripts: true }).includeTranscripts, true);
});
