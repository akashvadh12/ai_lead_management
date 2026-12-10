import test from 'node:test';
import assert from 'node:assert/strict';
import { assertSafeExternalUrl, isPrivateOrReservedIp } from './ssrf.ts';

test('isPrivateOrReservedIp flags loopback, private, link-local, ULA', () => {
  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('fe80::1'), true);
  assert.equal(isPrivateOrReservedIp('1.1.1.1'), false);
});

test('assertSafeExternalUrl blocks http and internal hosts', async () => {
  await assert.rejects(() => assertSafeExternalUrl('http://api.openai.com'), /HTTPS/);
  await assert.rejects(() => assertSafeExternalUrl('https://169.254.169.254/latest'), /Disallowed/);
});
