import assert from 'node:assert/strict';
import { test } from 'node:test';

import { meetingPageDoc } from '../../lib/pdfdoc/convert.ts';
import { buildPrintableDocument } from '../../lib/pdfdoc/printable.ts';
import { buildResendPayload } from '../email/provider.ts';
import { ApiError } from '../http/errors.ts';
import { CHROMIUM_MISSING_MESSAGE, findChromium, renderPdf } from './chromium.ts';
import { createDocumentCore } from './core.ts';
import { createMemoryStore } from './memory-store.ts';
import {
  approvalActionSchema,
  approvalState,
  buildDocumentEmail,
  createShareLinkSchema,
  createSharingCore,
  emailDocumentSchema,
  hashShareToken,
  linkStatus,
  pdfAttachmentName,
} from './sharing.ts';

const DAY = 86_400_000;
const pageDoc = (audience: 'client' | 'team' = 'client', language: 'en' | 'hi' = 'en', summary = 'Client wants a field-sales app.') =>
  meetingPageDoc({ id: 'd', meetingId: 'm1', audience, language, brand: 'B', title: 'Kickoff', content: { analysis: { summary } } });

async function setup(audience: 'client' | 'team' = 'client') {
  const store = createMemoryStore({ file: null });
  let now = Date.parse('2026-12-11T10:00:00.000Z');
  const clock = { now: () => now, advance: (ms: number) => (now += ms) };
  const core = createDocumentCore(store);
  const sharing = createSharingCore(store, clock.now);
  const { document } = await core.openOrCreate('org1', 'u1', { scopeKind: 'meeting', scopeId: 'm1', audience, language: 'en', content: pageDoc(audience) });
  return { store, core, sharing, clock, id: document.id };
}

const isApi = (status: number, reason?: string) => (e: unknown) =>
  e instanceof ApiError && e.status === status && (!reason || (e as ApiError & { details?: { reason?: string } }).details?.reason === reason);

test('share links: hashed token, expiry, view tracking, revocation and tenant scoping', async () => {
  const { store, sharing, clock, id } = await setup();
  const created = await sharing.createLink('org1', 'u1', id, createShareLinkSchema.parse({ expiresInDays: 7, recipientEmail: 'Client@Example.com' }));
  assert.match(created.token, /^[A-Za-z0-9_-]{32}$/);
  assert.equal(created.path, `/share/${created.token}`);
  assert.equal(created.link.recipientEmail, 'client@example.com');
  assert.equal(created.link.expiresAt, '2026-12-18T10:00:00.000Z');
  const stored = (await store.listShareLinks(id))[0]!;
  assert.equal(stored.tokenHash, hashShareToken(created.token));
  assert.ok(!JSON.stringify(stored).includes(created.token), 'the raw token is never stored');

  // Not viewed yet; resolving without counting leaves it so.
  await sharing.resolveToken(created.token);
  assert.equal((await sharing.listLinks('org1', id))[0]!.viewCount, 0);
  await sharing.resolveToken(created.token, { countView: true });
  clock.advance(60_000);
  await sharing.resolveToken(created.token, { countView: true });
  const viewed = (await sharing.listLinks('org1', id))[0]!;
  assert.equal(viewed.viewCount, 2);
  assert.equal(viewed.firstViewedAt, '2026-12-11T10:00:00.000Z');
  assert.equal(viewed.lastViewedAt, '2026-12-11T10:01:00.000Z');

  // Bad, unknown, expired and revoked tokens all fail as 404.
  await assert.rejects(sharing.resolveToken('short'), isApi(404));
  await assert.rejects(sharing.resolveToken('x'.repeat(32)), isApi(404));
  clock.advance(7 * DAY);
  await assert.rejects(sharing.resolveToken(created.token), isApi(404));
  assert.equal((await sharing.listLinks('org1', id))[0]!.status, 'expired');

  const never = await sharing.createLink('org1', 'u1', id, createShareLinkSchema.parse({ expiresInDays: null }));
  assert.equal(never.link.expiresAt, null);
  clock.advance(400 * DAY);
  await sharing.resolveToken(never.token);
  await assert.rejects(sharing.revokeLink('org2', id, never.link.id), isApi(404));
  const revoked = await sharing.revokeLink('org1', id, never.link.id);
  assert.equal(revoked.status, 'revoked');
  await assert.rejects(sharing.resolveToken(never.token), isApi(404));
  await assert.rejects(sharing.listLinks('org2', id), isApi(404));
});

test('link status and schemas', () => {
  assert.equal(linkStatus({ expiresAt: null, revokedAt: null }), 'active');
  assert.equal(linkStatus({ expiresAt: '2020-01-01T00:00:00Z', revokedAt: null }), 'expired');
  assert.equal(linkStatus({ expiresAt: null, revokedAt: '2020-01-01T00:00:00Z' }), 'revoked');
  assert.equal(createShareLinkSchema.parse({}).expiresInDays, 14);
  assert.throws(() => createShareLinkSchema.parse({ expiresInDays: 3 }));
  assert.throws(() => approvalActionSchema.parse({ action: 'publish' }));
});

test('approval gate: blocks sharing / email until approved; any edit needs re-approval', async () => {
  const { store, core, sharing, id } = await setup('client');
  // Off by default: sharing works without approval.
  assert.equal((await sharing.approvalOf('org1', id)).approval.status, 'not_required');
  await sharing.createLink('org1', 'u1', id, createShareLinkSchema.parse({}));

  await store.setBranding('org1', { primary: '#2563eb', fontFamily: 'BrieflyNoto', requireClientApproval: true }, 'admin');
  assert.equal((await sharing.approvalOf('org1', id)).approval.status, 'draft');
  await assert.rejects(sharing.createLink('org1', 'u1', id, createShareLinkSchema.parse({})), isApi(409, 'APPROVAL_REQUIRED'));
  await assert.rejects(sharing.assertCanSend('org1', id), isApi(409, 'APPROVAL_REQUIRED'));

  assert.equal((await sharing.setApproval('org1', 'u1', id, 'request', false)).status, 'pending_approval');
  await assert.rejects(sharing.setApproval('org1', 'u1', id, 'approve', false), isApi(403));
  const approved = await sharing.setApproval('org1', 'admin', id, 'approve', true);
  assert.equal(approved.status, 'approved');
  assert.equal(approved.approvedByUid, 'admin');
  assert.equal(approved.approvedRevision, 1);
  const link = await sharing.createLink('org1', 'u1', id, createShareLinkSchema.parse({}));
  await sharing.resolveToken(link.token);

  // Editing invalidates the approval; existing links stop showing the document.
  await core.save('org1', 'u1', id, { baseRevision: 1, content: { ...pageDoc('client'), title: 'Edited' } });
  const after = (await sharing.approvalOf('org1', id)).approval;
  assert.equal(after.status, 'draft');
  assert.equal(after.stale, true);
  await assert.rejects(sharing.assertCanSend('org1', id), isApi(409, 'APPROVAL_REQUIRED'));
  await assert.rejects(sharing.resolveToken(link.token), isApi(404));
  await sharing.setApproval('org1', 'admin', id, 'approve', true);
  await sharing.resolveToken(link.token);
});

test('approval is never required for team documents', async () => {
  const { store, sharing, id } = await setup('team');
  await store.setBranding('org1', { primary: '#2563eb', fontFamily: 'BrieflyNoto', requireClientApproval: true }, 'admin');
  const row = (await store.get(id))!;
  assert.equal(approvalState(row, true).status, 'not_required');
  await sharing.createLink('org1', 'u1', id, createShareLinkSchema.parse({}));
  await assert.rejects(sharing.setApproval('org1', 'u1', id, 'request', true), isApi(400));
});

test('email: validation, attachment name, body and Resend payload with the PDF', () => {
  assert.throws(() => emailDocumentSchema.parse({ to: [], subject: 'x' }));
  assert.throws(() => emailDocumentSchema.parse({ to: ['not-an-email'], subject: 'x' }));
  assert.throws(() => emailDocumentSchema.parse({ to: ['a@b.co'], subject: '  ' }));
  assert.throws(() => emailDocumentSchema.parse({ to: Array.from({ length: 11 }, (_, i) => `u${i}@b.co`), subject: 'x' }));
  const ok = emailDocumentSchema.parse({ to: ['A@B.co'], subject: 'Your plan' });
  assert.deepEqual(ok.to, ['a@b.co']);
  assert.equal(ok.includeShareLink, false);
  assert.equal(pdfAttachmentName('Plan: v2 / "Final"'), 'Plan v2 Final .pdf'.replace(' .pdf', '.pdf'));
  assert.equal(pdfAttachmentName('बैठक सारांश'), 'बैठक सारांश.pdf');
  assert.equal(pdfAttachmentName('   '), 'document.pdf');
  const body = buildDocumentEmail({ message: 'Hi <team>', title: 'Kickoff', senderName: 'Akash', orgName: 'Acme', shareUrl: 'https://x.test/share/abc' });
  assert.ok(body.text.includes('Hi <team>') && body.text.includes('https://x.test/share/abc'));
  assert.ok(body.html.includes('Hi &lt;team&gt;') && !body.html.includes('<team>'));
  const payload = buildResendPayload({ provider: 'resend', apiKey: 'k', from: 'Briefly <no-reply@x.test>' }, {
    to: ['a@b.co', 'c@d.co'],
    subject: 'S',
    text: 't',
    attachments: [{ filename: 'Kickoff.pdf', content: 'JVBERi0=', contentType: 'application/pdf' }],
  });
  assert.deepEqual(payload.to, ['a@b.co', 'c@d.co']);
  assert.deepEqual((payload as { attachments?: unknown }).attachments, [{ filename: 'Kickoff.pdf', content: 'JVBERi0=', content_type: 'application/pdf' }]);
});

test('chromium lookup: env path first, then usual locations, else a clear error', async () => {
  const has = (set: string[]) => (p: string) => set.includes(p);
  assert.equal(findChromium({ CHROMIUM_PATH: '/x/chrome' }, has(['/x/chrome', '/usr/bin/chromium'])), '/x/chrome');
  assert.equal(findChromium({ CHROMIUM_PATH: '/missing' }, has(['/usr/bin/chromium'])), '/usr/bin/chromium');
  assert.equal(findChromium({}, has([])), null);
  const prev = process.env.CHROMIUM_PATH;
  if (!findChromium()) {
    await assert.rejects(renderPdf('<p>x</p>'), (e: unknown) => e instanceof ApiError && e.status === 503 && e.message === CHROMIUM_MISSING_MESSAGE);
  }
  process.env.CHROMIUM_PATH = prev;
});

test('server PDF: renders a Hindi document to A4 PDF when Chromium is available', { skip: !findChromium() && 'Chromium not installed' }, async () => {
  const { readFileSync } = await import('node:fs');
  const font = (name: string) => `data:font/ttf;base64,${readFileSync(new URL(`../../../public/fonts/${name}`, import.meta.url)).toString('base64')}`;
  const printable = buildPrintableDocument(pageDoc('client', 'hi', 'ग्राहक को ऑफ़लाइन मोड वाला ऐप चाहिए।'), {
    fontUrls: { regular: font('NotoSansDevanagari-Regular.subset.ttf'), bold: font('NotoSansDevanagari-Bold.subset.ttf') },
    assetUrls: {},
  });
  const pdf = await renderPdf(printable.html, { timeoutMs: 60_000 });
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  const text = pdf.toString('latin1');
  const box = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(text);
  assert.ok(box && Math.abs(Number(box[1]) - 595) < 1.5 && Math.abs(Number(box[2]) - 842) < 1.5, `A4 pages (${box?.[0]})`);
  assert.ok(/[A-Z]{6}\+NotoSansDevanagari/.test(text), 'Noto Devanagari font embedded');
});
