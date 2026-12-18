import assert from 'node:assert/strict';
import test from 'node:test';

import { isPublicPath } from '../auth/public-paths.ts';
import { LEGAL_META, PRIVACY_POLICY, TERMS_AND_CONDITIONS } from './policies.ts';

test('public-paths allows privacy and terms routes without session cookie', () => {
  for (const path of ['/privacy-policy', '/terms-and-conditions', '/privacy', '/terms', '/login']) {
    assert.equal(isPublicPath(path), true, `Expected ${path} to be public`);
  }
  assert.equal(isPublicPath('/meetings'), false);
  assert.equal(isPublicPath('/settings'), false);
});

test('legal metadata has concrete ResilienceSoft contact details and no placeholders', () => {
  assert.equal(LEGAL_META.website, 'https://brieflyai.resiliencesoft.com');
  assert.equal(LEGAL_META.email, 'info@resiliencesoft.com');
  assert.ok(LEGAL_META.address.includes('Bilaspur'));
  assert.ok(LEGAL_META.effectiveDate.length > 0);
});

test('privacy policy and terms contain all sections without [Insert ...] placeholders', () => {
  assert.equal(PRIVACY_POLICY.sections.length, 14);
  assert.equal(TERMS_AND_CONDITIONS.sections.length, 18);

  const serialized = JSON.stringify({ PRIVACY_POLICY, TERMS_AND_CONDITIONS });
  assert.equal(/\[Insert\s+[^\]]+\]/i.test(serialized), false);
});
