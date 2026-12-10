import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GEMINI_MODEL,
  geminiAcceptsTemperature,
  geminiModelChain,
  isModelRejection,
  normalizeGeminiModel,
} from './gemini-models.ts';

test('normalizeGeminiModel maps retired ids forward and defaults empty values', () => {
  assert.equal(normalizeGeminiModel(''), DEFAULT_GEMINI_MODEL);
  assert.equal(normalizeGeminiModel(null), DEFAULT_GEMINI_MODEL);
  assert.equal(normalizeGeminiModel('models/gemini-2.5-flash'), 'gemini-3.5-flash-lite');
  assert.equal(normalizeGeminiModel('gemini-3.5-flash'), 'gemini-3.6-flash');
  assert.equal(normalizeGeminiModel('gemini-custom-x'), 'gemini-custom-x');
});

test('geminiModelChain puts the requested model first without duplicates', () => {
  const chain = geminiModelChain('gemini-3.8-flash');
  assert.equal(chain[0], 'gemini-3.8-flash');
  assert.equal(new Set(chain).size, chain.length);
});

test('temperature is only sent to models that still accept it', () => {
  assert.equal(geminiAcceptsTemperature('gemini-3.5-flash-lite'), true);
  assert.equal(geminiAcceptsTemperature('gemini-3.6-flash'), false);
  assert.equal(geminiAcceptsTemperature('gemini-4.0-pro'), false);
});

test('isModelRejection distinguishes bad model ids from key/billing problems', () => {
  assert.equal(isModelRejection({ status: 404, message: 'models/x is not found' }), true);
  assert.equal(isModelRejection({ status: 400, message: 'Invalid model name' }), true);
  assert.equal(isModelRejection({ status: 400, message: 'API key not valid' }), false);
  assert.equal(isModelRejection({ status: 403, message: 'PERMISSION_DENIED' }), false);
});
