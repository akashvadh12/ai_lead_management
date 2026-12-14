import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { test } from 'node:test';

import { buildPlanUserPrompt } from '../plans/prompt.ts';
import type { ProjectPlanData } from '../plans/types.ts';
import { blockHtml, buildPdfDocumentHtml, hasDevanagari, pdfFileName, pdfFontCss } from './document.ts';
import { DOC_LANGUAGES, enumLabel, languageName, normalizeDocLanguage, pdfLabels, type PdfLabels } from './labels.ts';
import { buildMeetingPdfSections } from './meeting.ts';
import { buildPlanPdfSections } from './plan.ts';
import { documentTranslateSystemPrompt, planLanguageRule } from './prompts.ts';
import { chunkTexts, collectTexts, translatorFrom } from './translate.ts';

test('normalizeDocLanguage maps labels and tags, default English', () => {
  assert.equal(normalizeDocLanguage('hi'), 'hi');
  assert.equal(normalizeDocLanguage('Hindi'), 'hi');
  assert.equal(normalizeDocLanguage('hi-IN'), 'hi');
  assert.equal(normalizeDocLanguage('Hinglish'), 'hinglish');
  assert.equal(normalizeDocLanguage('auto'), 'en');
  assert.equal(normalizeDocLanguage(undefined), 'en');
});

test('every label exists in every language; Hindi is Devanagari, Hinglish is Roman, English is Latin', () => {
  const en = pdfLabels('en');
  const keys = Object.keys(en) as Array<keyof PdfLabels>;
  for (const { key } of DOC_LANGUAGES) {
    const l = pdfLabels(key);
    for (const k of keys) {
      assert.ok(typeof l[k] === 'string' && l[k].trim(), `${key}.${k} missing`);
    }
  }
  const hi = pdfLabels('hi');
  for (const k of ['summary', 'decisions', 'requirements', 'risks', 'phases', 'tasks', 'openQuestions'] as const) {
    assert.ok(hasDevanagari(hi[k]), `hi.${k} should be Devanagari: ${hi[k]}`);
  }
  const hing = pdfLabels('hinglish');
  for (const k of keys) {
    assert.ok(!hasDevanagari(hing[k]), `hinglish.${k} must be Roman script: ${hing[k]}`);
  }
  assert.notEqual(hing.summary, en.summary);
});

test('enumLabel localises priorities and statuses and leaves unknown values alone', () => {
  const hi = pdfLabels('hi');
  assert.equal(enumLabel('high', hi), 'उच्च');
  assert.equal(enumLabel('in_progress', hi), 'प्रगति में');
  assert.equal(enumLabel('weird', hi), 'weird');
  assert.equal(languageName('hi', pdfLabels('hi')), 'हिन्दी');
});

const analysis = {
  summary: 'Client wants a hospital app.',
  keyPoints: ['Booking', 'Payments'],
  decisions: ['Use Flutter'],
  requirements: [{ title: 'Booking', description: 'Online booking', status: 'confirmed', priority: 'high' }],
  actionItems: [{ task: 'Send quote', owner: 'Asha', dueDate: 'Friday' }],
  pendingQuestions: ['Which payment gateway?'],
  risks: ['Tight deadline'],
  timeline: { deadline: 'March', notes: '' },
  budget: { discussed: true, amount: 50000, currency: 'INR', notes: 'Fixed' },
};

test('meeting sections follow the document language: headings from labels, text through tr', () => {
  const labels = pdfLabels('hi');
  const hindi: Record<string, string> = {
    summary: 'क्लाइंट को अस्पताल का ऐप चाहिए।',
    'dec.0': 'Flutter का उपयोग करें',
    'q.0': 'कौन सा पेमेंट गेटवे?',
  };
  const sections = buildMeetingPdfSections(
    { analysis, transcriptText: 'हिंदी पाठ', transcriptLanguage: 'hi' },
    labels,
    'hi',
    translatorFrom(hindi),
  );
  const byId = Object.fromEntries(sections.map((s) => [s.id, s]));
  assert.equal(byId.summary!.title, 'सारांश');
  assert.equal(byId.summary!.text, 'क्लाइंट को अस्पताल का ऐप चाहिए।');
  assert.equal(byId.decisions!.text, '• Flutter का उपयोग करें');
  assert.equal(byId.questions!.title, 'खुले प्रश्न');
  assert.match(byId.requirements!.text, /\(पुष्टि हुई, उच्च प्राथमिकता\)/);
  assert.match(byId.actions!.text, /Send quote — Asha \(अंतिम तिथि Friday\)/);
  assert.match(byId.timeline!.text, /डेडलाइन: March/);
  assert.equal(byId.transcript!.title, 'ट्रांसक्रिप्ट (हिन्दी)');
  // untranslated ids keep the original text
  assert.equal(byId.keyPoints!.text, '• Booking\n• Payments');
});

test('meeting sections in English use English labels and skip empty sections', () => {
  const sections = buildMeetingPdfSections({ analysis: { summary: 'Hi' } }, pdfLabels('en'), 'en', translatorFrom(null));
  assert.deepEqual(sections.map((s) => s.id), ['summary']);
  assert.equal(sections[0]!.title, 'Summary');
});

test('collectTexts records every free-text id once for a single translation batch', () => {
  const { value, texts } = collectTexts((tr) =>
    buildMeetingPdfSections({ analysis }, pdfLabels('en'), 'en', tr),
  );
  assert.ok(value.length > 0);
  assert.equal(texts.summary, 'Client wants a hospital app.');
  assert.equal(texts['kp.1'], 'Payments');
  assert.equal(texts['act.0'], 'Send quote');
  assert.ok(!('act.0.owner' in texts), 'owner names and dates are not translated');
  assert.ok(!Object.values(texts).includes('Asha'));
});

test('chunkTexts splits by size and count', () => {
  const items = Array.from({ length: 5 }, (_, i) => ({ id: `i${i}`, text: 'x'.repeat(3000) }));
  const batches = chunkTexts(items, 6000, 60);
  assert.deepEqual(batches.map((b) => b.length), [2, 2, 1]);
  assert.equal(chunkTexts([], 10).length, 0);
  assert.deepEqual(chunkTexts(items.slice(0, 3).map((x) => ({ ...x, text: 'a' })), 6000, 2).map((b) => b.length), [2, 1]);
});

const plan: ProjectPlanData = {
  title: 'Hospital app plan',
  summary: 'Build the app in 8 weeks.',
  objectives: ['Launch MVP'],
  phases: [
    {
      name: 'Discovery',
      description: 'Understand scope',
      startDate: '2026-12-14',
      endDate: '2026-12-28',
      durationWeeks: 2,
      milestones: [{ title: 'Scope signed off', dueDate: '2026-12-20' }],
      tasks: [
        { id: 'T1.1', title: 'Workshops', owner: 'Asha', estimateHours: 8, dueDate: '2026-12-18', priority: 'high', status: 'todo' },
      ],
      deliverables: ['SRS document'],
    },
  ],
  deliverables: [{ title: 'Mobile app', dueDate: '2027-02-01' }],
  timeline: { startDate: '2026-12-14', endDate: '2027-02-08', totalDurationWeeks: 8 },
  risks: [{ risk: 'Scope creep', impact: 'high', likelihood: 'medium', mitigation: 'Change control' }],
  team: [{ role: 'Flutter developer', name: 'Ravi' }],
  assumptions: ['Client gives content on time'],
  openQuestions: ['Which payment provider?'],
  language: 'en',
};

test('plan sections use localised labels and enum values', () => {
  const labels = pdfLabels('hi');
  const sections = buildPlanPdfSections(plan, labels, translatorFrom({ 'ph.0.n': 'खोज', 'ph.0.t.0': 'वर्कशॉप' }));
  const phase = sections.find((s) => s.id === 'phase-0')!;
  assert.equal(phase.title, '1. खोज');
  assert.match(phase.text, /कार्य:/);
  assert.match(phase.text, /T1\.1 वर्कशॉप/);
  assert.match(phase.text, /उच्च प्राथमिकता/);
  assert.match(phase.text, /करना है/);
  assert.match(phase.text, /8 घंटे/);
  const risks = sections.find((s) => s.id === 'risks')!;
  assert.equal(risks.title, 'जोखिम');
  assert.match(risks.text, /प्रभाव: उच्च/);
  assert.match(risks.text, /समाधान: Change control/);
  assert.equal(sections.find((s) => s.id === 'objectives')!.title, 'उद्देश्य');
  assert.match(sections[0]!.text, /अवधि: 8 सप्ताह/);
});

test('plan collects only free text, not ids, owners, dates or enums', () => {
  const { texts } = collectTexts((tr) => buildPlanPdfSections(plan, pdfLabels('en'), tr));
  const values = Object.values(texts);
  assert.ok(values.includes('Workshops'));
  assert.ok(values.includes('Scope creep'));
  for (const bad of ['T1.1', 'Asha', 'high', 'todo', '2026-12-18']) assert.ok(!values.includes(bad), `${bad} must not be translated`);
});

test('PDF HTML carries Hindi text, language, font-face and escapes markup', () => {
  const html = buildPdfDocumentHtml({
    language: 'hi',
    title: 'अस्पताल ऐप <योजना>',
    subtitle: 'प्रोजेक्ट · संस्करण 1',
    brand: 'Brand & Co',
    footer: 'आंतरिक',
    fontCss: pdfFontCss('/fonts/r.ttf', '/fonts/b.ttf'),
    sections: [
      { id: 'summary', title: 'सारांश', text: 'पहली पंक्ति\n• बिंदु एक\n• बिंदु दो' },
      { id: 'empty', title: 'खाली', text: '  ' },
    ],
  });
  assert.match(html, /<html lang="hi">/);
  assert.match(html, /@font-face\{font-family:'BrieflyNoto';font-weight:400;src:url\('\/fonts\/r\.ttf'\)/);
  assert.match(html, /font-family: 'BrieflyNoto'/);
  assert.match(html, /<h2>सारांश<\/h2><p>पहली पंक्ति<\/p><ul><li>बिंदु एक<\/li><li>बिंदु दो<\/li><\/ul>/);
  assert.ok(!html.includes('खाली'), 'empty sections are left out');
  assert.ok(html.includes('अस्पताल ऐप &lt;योजना&gt;'));
  assert.ok(html.includes('Brand &amp; Co'));
  assert.match(buildPdfDocumentHtml({ language: 'hinglish', title: 't', brand: 'b', footer: 'f', sections: [] }), /lang="hi-Latn"/);
  assert.equal(blockHtml('- a\n\nb'), '<ul><li>a</li></ul><p>b</p>');
});

test('pdfFileName keeps Hindi letters instead of falling back to a generic name', () => {
  assert.equal(pdfFileName('अस्पताल ऐप योजना', 'hi'), 'अस्पताल_ऐप_योजना_hi.pdf');
  assert.equal(pdfFileName('Kickoff <ABC> & Co', 'en'), 'Kickoff_ABC_Co_en.pdf');
  assert.equal(pdfFileName('***', 'en', 'Meeting'), 'Meeting_en.pdf');
});

test('prompts: translation and plan language rules per language', () => {
  assert.match(documentTranslateSystemPrompt('hi'), /Devanagari/);
  assert.match(documentTranslateSystemPrompt('hinglish'), /Roman \(Latin\) script only/);
  assert.match(documentTranslateSystemPrompt('hinglish'), /Never use Devanagari/);
  assert.equal(planLanguageRule('en'), '');
  assert.match(planLanguageRule('hi'), /task status \(todo\|in_progress\|done\|blocked\)/);
});

test('plan user prompt adds the language rule only for Hindi and Hinglish', () => {
  const base = { project: { name: 'Shop' }, analyses: [], startDate: '2026-12-14' };
  assert.ok(!buildPlanUserPrompt(base).includes('OUTPUT LANGUAGE'));
  assert.ok(!buildPlanUserPrompt({ ...base, language: 'en' }).includes('OUTPUT LANGUAGE'));
  assert.match(buildPlanUserPrompt({ ...base, language: 'hi' }), /OUTPUT LANGUAGE: Write in Hindi using Devanagari/);
  assert.match(buildPlanUserPrompt({ ...base, language: 'hinglish' }), /OUTPUT LANGUAGE: Write in Hinglish/);
});

test('the bundled Devanagari font files exist', () => {
  for (const f of ['NotoSansDevanagari-Regular.subset.ttf', 'NotoSansDevanagari-Bold.subset.ttf']) {
    const p = new URL(`../../../public/fonts/${f}`, import.meta.url);
    assert.ok(existsSync(p), `${f} missing`);
    assert.ok(statSync(p).size > 50_000, `${f} looks empty`);
  }
});
