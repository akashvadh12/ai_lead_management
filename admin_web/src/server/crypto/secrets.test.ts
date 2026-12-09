import test from 'node:test';
import assert from 'node:assert/strict';
import { decryptSecret, encryptSecret, maskSecret } from './secrets.ts';

test('encryptSecret + decryptSecret round-trips with per-record salt and user binding', () => {
  const a = encryptSecret('AIzaSySuperSecret12345', 'user-1');
  const b = encryptSecret('AIzaSySuperSecret12345', 'user-1');
  assert.notEqual(a.salt, b.salt);
  assert.notEqual(a.encryptedKey, b.encryptedKey);
  assert.equal(decryptSecret(a, 'user-1'), 'AIzaSySuperSecret12345');
  assert.throws(() => decryptSecret(a, 'user-2'));
});

test('maskSecret obscures middle characters', () => {
  assert.equal(maskSecret('sk-proj-1234567890abcd'), 'sk-p••••abcd');
  assert.equal(maskSecret('short'), '••••••••');
});
