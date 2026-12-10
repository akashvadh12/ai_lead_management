import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GEMINI_MODEL,
  GEMINI_DECISION_MODEL,
  GEMINI_FAST_MODEL,
  buildGeminiThinkingConfig,
  geminiAcceptsTemperature,
  geminiModelChain,
  geminiSupportsThinkingConfig,
  isGemini3Plus,
  isModelRejection,
  isThinkingConfigRejection,
  normalizeGeminiModel,
  normalizeLanguageKey,
} from './gemini-models.ts';

test('normalizeGeminiModel maps retired ids forward and defaults empty values', () => {
  assert.equal(normalizeGeminiModel(''), DEFAULT_GEMINI_MODEL);
  assert.equal(normalizeGeminiModel(null), DEFAULT_GEMINI_MODEL);
  assert.equal(normalizeGeminiModel('models/gemini-2.5-flash'), 'gemini-3.5-flash-lite');
  assert.equal(normalizeGeminiModel('gemini-3.5-flash'), 'gemini-3.6-flash');
  assert.equal(normalizeGeminiModel('gemini-custom-x'), 'gemini-custom-x');
});

test('decision and fast model constants match expected Gemini ids', () => {
  assert.equal(GEMINI_DECISION_MODEL, 'gemini-decision-1');
  assert.equal(GEMINI_FAST_MODEL, 'gemini-3.5-flash-lite');
});

test('normalizeLanguageKey maps human labels and variants to canonical keys', () => {
  assert.equal(normalizeLanguageKey('English'), 'en');
  assert.equal(normalizeLanguageKey('en'), 'en');
  assert.equal(normalizeLanguageKey('EN-IN'), 'en');
  assert.equal(normalizeLanguageKey('Hindi'), 'hi');
  assert.equal(normalizeLanguageKey('hi'), 'hi');
  assert.equal(normalizeLanguageKey('Hinglish'), 'hinglish');
  assert.equal(normalizeLanguageKey('hinglish'), 'hinglish');
  assert.equal(normalizeLanguageKey('auto'), 'en');
  assert.equal(normalizeLanguageKey(''), 'en');
});

test('geminiSupportsThinkingConfig and isGemini3Plus classify model families accurately', () => {
  assert.equal(geminiSupportsThinkingConfig('gemini-3.5-transcribe'), false);
  assert.equal(geminiSupportsThinkingConfig('gemini-3.8-flash-tts'), false);
  assert.equal(geminiSupportsThinkingConfig('gemini-3.1-flash-image'), false);
  assert.equal(geminiSupportsThinkingConfig('gemini-decision-1'), false);
  assert.equal(geminiSupportsThinkingConfig('gemma-4-31b-it'), false);
  assert.equal(geminiSupportsThinkingConfig('gemini-3.8-flash'), true);
  assert.equal(geminiSupportsThinkingConfig('gemini-3.5-flash-lite'), true);
  assert.equal(geminiSupportsThinkingConfig('gemini-2.5-flash'), true);

  assert.equal(isGemini3Plus('gemini-3.8-flash'), true);
  assert.equal(isGemini3Plus('gemini-3.5-flash-lite'), true);
  assert.equal(isGemini3Plus('gemini-4-hydrogen'), true);
  assert.equal(isGemini3Plus('gemini-flash-latest'), true);
  assert.equal(isGemini3Plus('gemini-2.5-flash'), false);
});

test('buildGeminiThinkingConfig picks thinkingLevel for Gemini 3+ and thinkingBudget for 2.5', () => {
  assert.deepEqual(buildGeminiThinkingConfig('gemini-3.8-flash', { thinkingLevel: 'minimal' }), {
    thinkingLevel: 'minimal',
    includeThoughts: false,
  });
  assert.deepEqual(buildGeminiThinkingConfig('gemini-2.5-flash', { thinkingLevel: 'minimal' }), {
    thinkingBudget: 0,
  });
  assert.deepEqual(buildGeminiThinkingConfig('gemini-2.5-flash', { thinkingLevel: 'low' }), {
    thinkingBudget: 512,
  });
  assert.equal(buildGeminiThinkingConfig('gemini-3.5-transcribe', { thinkingLevel: 'minimal' }), undefined);
  assert.equal(isThinkingConfigRejection({ status: 400, message: 'INVALID_ARGUMENT: thinkingLevel is not supported' }), true);
  assert.equal(isThinkingConfigRejection({ status: 404, message: 'models/x is not found' }), false);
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
