import test from 'node:test';
import assert from 'node:assert/strict';
import { buildResendPayload, getEmailConfig, isValidEmail, sendEmail } from './provider.ts';

test('email is disabled unless RESEND_API_KEY and EMAIL_FROM are both set', () => {
  assert.equal(getEmailConfig({}).provider, 'none');
  assert.equal(getEmailConfig({ RESEND_API_KEY: 'k' }).provider, 'none');
  assert.equal(getEmailConfig({ RESEND_API_KEY: 'k', EMAIL_FROM: 'Briefly <a@b.co>' }).provider, 'resend');
});

test('sendEmail posts a Resend payload and reports failures without throwing', async () => {
  const cfg = getEmailConfig({ RESEND_API_KEY: 'k', EMAIL_FROM: 'a@b.co' });
  const payload = buildResendPayload(cfg, { to: 'x@y.co', subject: 's', text: 't', replyTo: 'r@y.co' });
  assert.deepEqual(payload.to, ['x@y.co']);
  assert.equal(payload.reply_to, 'r@y.co');
  let called = '';
  const okFetch = (async (url: string) => {
    called = url;
    return new Response(JSON.stringify({ id: 'e1' }), { status: 200 });
  }) as unknown as typeof fetch;
  assert.deepEqual(await sendEmail({ to: 'x@y.co', subject: 's', text: 't' }, cfg, okFetch), { ok: true, id: 'e1' });
  assert.equal(called, 'https://api.resend.com/emails');
  const badFetch = (async () => new Response(JSON.stringify({ message: 'bad from' }), { status: 422 })) as unknown as typeof fetch;
  assert.deepEqual(await sendEmail({ to: 'x@y.co', subject: 's', text: 't' }, cfg, badFetch), { ok: false, error: 'bad from' });
  assert.equal((await sendEmail({ to: 'x', subject: 's', text: 't' }, getEmailConfig({}))).ok, false);
});

test('isValidEmail', () => {
  assert.equal(isValidEmail('a@b.co'), true);
  assert.equal(isValidEmail('nope'), false);
});
