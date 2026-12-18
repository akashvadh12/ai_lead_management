import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMaskedAiSettings } from './mask.ts';

test('buildMaskedAiSettings masks secrets and never leaks raw key material', () => {
  const rawGemini = 'AIzaSyVerySecretRawToken9999';
  const res = buildMaskedAiSettings({
    provider: 'gemini',
    transcriptionModel: 'gemini-3.5-transcribe',
    analysisModel: 'gemini-3.8-flash',
    decryptedKeys: [{ provider: 'gemini', plaintext: rawGemini, keyVersion: 1 }],
  });

  const serialized = JSON.stringify(res);
  assert.equal(serialized.includes(rawGemini), false);
  assert.equal(res.keys.gemini.configured, true);
  assert.equal(res.keys.gemini.masked, 'AIza••••9999');
  assert.deepEqual(res.keys.gemini.maskedList, ['AIza••••9999']);
  assert.equal(res.keys.gemini.keyCount, 1);
  assert.deepEqual(Object.keys(res.keys), ['gemini']);
});

test('buildMaskedAiSettings masks multiple backup keys individually', () => {
  const raw1 = 'AIzaSyPrimaryKeyToken1111';
  const raw2 = 'AIzaSyBackupKeyToken2222';
  const res = buildMaskedAiSettings({
    provider: 'gemini',
    transcriptionModel: 'gemini-3.5-flash-lite',
    analysisModel: 'gemini-3.8-flash',
    decryptedKeys: [{ provider: 'gemini', plaintext: `${raw1}\n${raw2}`, keyVersion: 1 }],
  });

  const serialized = JSON.stringify(res);
  assert.equal(serialized.includes(raw1), false);
  assert.equal(serialized.includes(raw2), false);
  assert.equal(res.keys.gemini.configured, true);
  assert.equal(res.keys.gemini.keyCount, 2);
  assert.equal(res.keys.gemini.masked, 'AIza••••1111');
  assert.deepEqual(res.keys.gemini.maskedList, ['AIza••••1111', 'AIza••••2222']);
});

test('buildMaskedAiSettings merges personal and organization-shared keys without exposing raw secrets', () => {
  const personal = 'AIzaSyPersonalKey1111';
  const orgOwner = 'AIzaSyOrgOwnerKey2222';
  const res = buildMaskedAiSettings({
    provider: 'gemini',
    transcriptionModel: 'gemini-3.5-flash-lite',
    analysisModel: 'gemini-3.8-flash',
    decryptedKeys: [
      { provider: 'gemini', plaintext: personal, keyVersion: 1, source: 'personal' },
      { provider: 'gemini', plaintext: `${personal}\n${orgOwner}`, keyVersion: 1, source: 'organization' },
    ],
  });

  const serialized = JSON.stringify(res);
  assert.equal(serialized.includes(personal), false);
  assert.equal(serialized.includes(orgOwner), false);
  assert.equal(res.keys.gemini.configured, true);
  assert.equal(res.keys.gemini.keyCount, 2);
  assert.equal(res.keys.gemini.personalKeyCount, 1);
  assert.equal(res.keys.gemini.sharedKeyCount, 1);
  assert.deepEqual(res.keys.gemini.keySources, ['personal', 'organization']);
  assert.deepEqual(res.keys.gemini.maskedList, ['AIza••••1111', 'AIza••••2222']);
});
