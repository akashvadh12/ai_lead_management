import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMaskedAiSettings } from './mask.ts';

test('buildMaskedAiSettings masks secrets and never leaks raw key material', () => {
  const rawGemini = 'AIzaSyVerySecretRawToken9999';
  const res = buildMaskedAiSettings({
    provider: 'gemini',
    baseUrl: '',
    transcriptionModel: 'gemini-2.5-flash',
    analysisModel: 'gemini-2.5-flash',
    speechModel: '',
    decryptedKeys: [{ provider: 'gemini', plaintext: rawGemini, keyVersion: 1 }],
  });

  const serialized = JSON.stringify(res);
  assert.equal(serialized.includes(rawGemini), false);
  assert.equal(res.keys.gemini.configured, true);
  assert.equal(res.keys.gemini.masked, 'AIza••••9999');
  assert.deepEqual(Object.keys(res.keys), ['gemini']);
});
