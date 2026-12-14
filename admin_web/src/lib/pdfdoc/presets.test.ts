import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildCoverPage, buildSignatureBlock, COVER_GROUP, FOOTER_GROUP, HEADER_GROUP, isCoverPage, signaturePlacement, withCoverPage, withHeaderFooter, withoutHeaderFooter } from './blocks.ts';
import { applyBranding, brandingFromOrganization, brandingOfDoc, fontStack, validateBranding } from './branding.ts';
import { meetingDocContent, meetingPageDoc } from './convert.ts';
import { fillPageFields, renderPageDocHtml } from './render.ts';
import { syncPageDoc } from './sync.ts';
import { applyTemplate, BUILT_IN_TEMPLATES, startFromTemplate, templateContentFromDoc } from './templates.ts';
import { parsePageDoc, type PageDoc, type TextElement } from './types.ts';

let n = 0;
const newId = (p: string) => `${p}_${++n}`;
const input = (summary: string, language: 'en' | 'hi' = 'en') => ({ id: 'd1', meetingId: 'm1', audience: 'client' as const, language, brand: 'Briefly', title: 'Kickoff', content: { analysis: { summary, decisions: ['Use Flutter', 'Weekly demos'] } } });
const doc = (summary = 'Client wants an app.', language: 'en' | 'hi' = 'en'): PageDoc => meetingPageDoc(input(summary, language));
const texts = (els: ReadonlyArray<{ type: string }>) => els.filter((e): e is TextElement => e.type === 'text').map((e) => e.blocks.map((b) => b.runs.map((r) => r.text).join('')).join('\n'));

test('branding: validates, maps the organisation profile, and applies colours, font, name and logo', () => {
  assert.throws(() => validateBranding({ primary: 'blue', fontFamily: 'BrieflyNoto' }));
  assert.deepEqual(brandingFromOrganization({ name: 'Acme', logoUrl: 'https://x.test/l.png' }).logo, { kind: 'url', url: 'https://x.test/l.png' });
  assert.match(fontStack('Georgia'), /^'Georgia','BrieflyNoto','Noto Sans','Noto Sans Devanagari'/);
  const d = doc();
  const out = applyBranding(d, { orgName: 'Acme Corp', primary: '#aa0000', accent: '#00aa00', fontFamily: 'Georgia', logo: { kind: 'url', url: 'https://x.test/l.png' } }, newId);
  parsePageDoc(out);
  assert.equal(out.theme.primary, '#aa0000');
  assert.equal(out.theme.accent, '#00aa00');
  assert.equal(out.theme.fontFamily, 'Georgia');
  assert.ok(out.pages[0]!.elements.some((e) => e.type === 'logo'), 'logo added to the first page');
  assert.ok(texts(out.pages[0]!.elements).includes('Acme Corp'), 'brand line shows the organisation name');
  const oldPrimary = d.theme.primary;
  assert.ok(!JSON.stringify(out.pages).includes(oldPrimary), 'theme-coloured elements follow the new primary');
  const back = brandingOfDoc(out);
  assert.equal(back.primary, '#aa0000');
  assert.equal(back.fontFamily, 'Georgia');
  // Applying twice adds no second logo.
  assert.equal(applyBranding(out, back, newId).pages[0]!.elements.filter((e) => e.type === 'logo').length, 1);
});

test('cover page: title, organisation, client / date metadata and an accent bar; replaces an earlier cover', () => {
  const d = { ...doc(), theme: { ...doc().theme, logo: { kind: 'url' as const, url: 'https://x.test/l.png' } } };
  const cover = buildCoverPage(d, { title: 'Proposal', subtitle: 'Phase 1', orgName: 'Acme', client: 'Globex', date: '11 Dec 2026' }, newId);
  assert.ok(isCoverPage(cover));
  assert.ok(cover.elements.every((e) => e.group === COVER_GROUP));
  const t = texts(cover.elements);
  assert.ok(t.includes('Proposal') && t.includes('Phase 1') && t.includes('Acme'));
  assert.ok(t.some((x) => x.includes('Prepared for: Globex') && x.includes('Date: 11 Dec 2026')));
  assert.ok(cover.elements.some((e) => e.type === 'logo'));
  assert.ok(cover.elements.some((e) => e.type === 'shape' && e.x === 0 && e.h === cover.h), 'full-height accent bar');
  const once = withCoverPage(d, { title: 'A' }, newId);
  const twice = withCoverPage(once, { title: 'B' }, newId);
  assert.equal(twice.pages.length, d.pages.length + 1);
  assert.ok(texts(twice.pages[0]!.elements).includes('B'));
  parsePageDoc(twice);
  // Hindi labels.
  const hi = buildCoverPage(doc('नमस्ते', 'hi'), { title: 'प्रस्ताव', client: 'ग्राहक', date: 'आज' }, newId);
  assert.ok(texts(hi.elements).some((x) => /ग्राहक/.test(x)));
});

test('header & footer: on every page but the cover, inside the margins, with page numbers filled per page', () => {
  const d = withCoverPage({ ...doc(), pages: [...doc().pages, { ...doc().pages[0]!, id: 'p2', elements: [] }] }, { title: 'X' }, newId);
  const hf = withHeaderFooter(d, { headerText: 'Acme', footerText: 'Confidential', pageNumbers: true }, newId);
  parsePageDoc(hf);
  assert.ok(!hf.pages[0]!.elements.some((e) => e.group === HEADER_GROUP || e.group === FOOTER_GROUP), 'not on the cover');
  for (const p of hf.pages.slice(1)) {
    const chrome = p.elements.filter((e) => e.group === HEADER_GROUP || e.group === FOOTER_GROUP);
    assert.ok(chrome.length >= 4);
    for (const e of chrome.filter((x) => x.group === HEADER_GROUP)) assert.ok(e.y + e.h <= d.theme.margin.top + 0.01);
    for (const e of chrome.filter((x) => x.group === FOOTER_GROUP)) assert.ok(e.y >= p.h - d.theme.margin.bottom);
  }
  // Re-applying replaces, removing clears.
  const again = withHeaderFooter(hf, { footerText: 'Only footer' }, newId);
  assert.ok(!again.pages[1]!.elements.some((e) => e.group === HEADER_GROUP));
  assert.equal(withoutHeaderFooter(again).pages[1]!.elements.filter((e) => e.group === FOOTER_GROUP).length, 0);
  // {page}/{pages} fields.
  const num = hf.pages[2]!.elements.find((e): e is TextElement => e.type === 'text' && texts([e])[0]!.includes('{page}'))!;
  assert.deepEqual(texts([fillPageFields(num, 3, 3)]), ['Page 3 of 3']);
  const html = renderPageDocHtml(hf);
  assert.ok(html.includes('Page 2 of 3') && html.includes('Page 3 of 3') && !html.includes('{page}'));
});

test('signature block: caption, line, name, title and date below the content and inside the page', () => {
  const d = doc();
  const at = signaturePlacement(d, d.pages[0]!);
  const els = buildSignatureBlock(d, at, { name: 'Akash Vaidya', title: 'Director', date: '11 Dec 2026' }, newId);
  const group = els[0]!.group!;
  assert.match(group, /^preset\.signature\./);
  assert.ok(els.every((e) => e.group === group));
  const t = texts(els);
  assert.ok(t.includes('Signature') && t.includes('Akash Vaidya') && t.some((x) => x.includes('Director') && x.includes('Date: 11 Dec 2026')));
  assert.ok(els.some((e) => e.type === 'shape' && e.shape === 'line'));
  const bottom = Math.max(...d.pages[0]!.elements.map((e) => e.y + e.h));
  assert.ok(at.y >= Math.min(bottom, d.pages[0]!.h - d.theme.margin.bottom - 34) - 0.01);
  parsePageDoc({ ...d, pages: [{ ...d.pages[0]!, elements: [...d.pages[0]!.elements, ...els] }] });
});

test('AI sync and overflow never move header / footer and copy them onto new pages', () => {
  const base = withHeaderFooter(doc(), { headerText: 'Acme', pageNumbers: true }, newId);
  const chromeOf = (p: PageDoc['pages'][number]) => p.elements.filter((e) => e.group === HEADER_GROUP || e.group === FOOTER_GROUP).map((e) => [e.x, e.y, e.w, e.h]);
  const before = chromeOf(base.pages[0]!);
  const long = Array.from({ length: 60 }, (_, i) => `Sentence ${i} about the scope of the project and its delivery plan.`).join(' ');
  const res = syncPageDoc(base, meetingDocContent(input(long)));
  assert.ok(res.changed);
  assert.ok(res.doc.pages.length > 1, 'content overflowed');
  for (const p of res.doc.pages) assert.deepEqual(chromeOf(p), before);
});

test('templates: content drops AI data; apply keeps content and takes the look; start-from replaces the pages', () => {
  const d = doc();
  const branded = withHeaderFooter(withCoverPage(applyBranding(d, { orgName: 'Acme', primary: '#aa0000', fontFamily: 'Georgia' }, newId), { title: 'T' }, newId), { footerText: 'Acme', pageNumbers: true }, newId);
  const content = templateContentFromDoc(branded);
  parsePageDoc(content);
  const all = content.pages.flatMap((p) => p.elements);
  assert.ok(all.every((e) => !('ai' in e) && e.source !== 'ai' && !('userEdited' in e)));
  assert.equal(content.meta?.generator, 'template@1');

  const target = doc('Another meeting summary.');
  const applied = applyTemplate(target, content, newId);
  parsePageDoc(applied);
  assert.equal(applied.theme.primary, '#aa0000');
  assert.deepEqual(applied.theme.margin, target.theme.margin);
  assert.ok(isCoverPage(applied.pages[0]!));
  assert.ok(texts(applied.pages[0]!.elements).includes('Kickoff'), 'cover shows this document title');
  assert.ok(texts(applied.pages.flatMap((p) => p.elements)).some((x) => x.includes('Another meeting summary.')), 'content kept');
  assert.ok(applied.pages.slice(1).every((p) => p.elements.some((e) => e.group === FOOTER_GROUP)));

  const started = startFromTemplate(target, content, newId);
  parsePageDoc(started);
  assert.equal(started.pages.length, content.pages.length);
  assert.ok(!texts(started.pages.flatMap((p) => p.elements)).some((x) => x.includes('Another meeting summary.')));
  const synced = syncPageDoc(started, meetingDocContent(input('Another meeting summary.')));
  assert.ok(!texts(synced.doc.pages.flatMap((p) => p.elements)).some((x) => x.includes('Another meeting summary.')), 'AI sync does not bring the old sections back');
  // A template with other sections tombstones the document's AI sections.
  const blank = startFromTemplate(target, { theme: target.theme, pages: [{ id: 'p', w: 210, h: 297, elements: [] }] }, newId);
  assert.ok((blank.deletedKeys ?? []).length > 0);

  for (const b of BUILT_IN_TEMPLATES) parsePageDoc({ ...target, ...b.build({ theme: target.theme, language: 'en', title: 'X', orgName: 'Acme' }, newId) });
});

test('printable document: self-contained HTML with fonts, resolved images, page numbers and a safe file name', async () => {
  const { assetIdsOf, buildPrintableDocument, pdfFileName } = await import('./printable.ts');
  const base = withHeaderFooter(doc(), { footerText: 'Acme', pageNumbers: true }, newId);
  const img = { id: 'img1', type: 'image' as const, source: 'user' as const, x: 20, y: 200, w: 40, h: 30, fit: 'contain' as const, src: { kind: 'asset' as const, assetId: 'a1' } };
  const img2 = { ...img, id: 'img2', src: { kind: 'asset' as const, assetId: 'a2' } };
  const d: PageDoc = { ...base, theme: { ...base.theme, logo: { kind: 'asset', assetId: 'logo1' } }, pages: [{ ...base.pages[0]!, elements: [...base.pages[0]!.elements, img, img2] }] };
  assert.deepEqual(assetIdsOf(d).sort(), ['a1', 'a2', 'logo1']);
  const out = buildPrintableDocument(d, { fontUrls: { regular: 'data:font/ttf;base64,AAA', bold: 'data:font/ttf;base64,BBB' }, assetUrls: { a1: 'data:image/png;base64,iVBOR', logo1: 'https://storage.test/logo.png?sig=1' } });
  assert.ok(out.html.includes("font-family:'BrieflyNoto'") && out.html.includes('data:font/ttf;base64,AAA'));
  assert.ok(out.html.includes('data:image/png;base64,iVBOR'));
  assert.ok(out.html.includes('Page 1 of 1') && !out.html.includes('{page}'));
  assert.deepEqual(out.missingAssets, ['a2']);
  assert.equal(out.pageCount, 1);
  assert.equal(out.fileName, `${d.fileTitle || d.title}.pdf`);
  assert.equal(pdfFileName('बैठक: नोट्स / v2?'), 'बैठक नोट्स v2.pdf');
  assert.equal(pdfFileName('  ...  '), 'document.pdf');
});
