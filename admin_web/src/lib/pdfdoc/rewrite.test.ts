import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildRewritePrompt, detectScript, MAX_REWRITE_CHARS, parseRewriteOutput, rewriteItemsToBlocks, rewriteRequestSchema, rewriteSourceText, translateTarget } from './rewrite.ts';
import type { TextBlock } from './types.ts';

test('rewrite request validation', () => {
  assert.equal(rewriteRequestSchema.safeParse({ action: 'shorten', text: 'Hello' }).success, true);
  assert.equal(rewriteRequestSchema.safeParse({ action: 'shorten', text: '   ' }).success, false);
  assert.equal(rewriteRequestSchema.safeParse({ action: 'nope', text: 'x' }).success, false);
  assert.equal(rewriteRequestSchema.safeParse({ action: 'custom', text: 'x' }).success, false, 'custom needs an instruction');
  assert.equal(rewriteRequestSchema.safeParse({ action: 'custom', text: 'x', instruction: 'Friendlier' }).success, true);
  assert.equal(rewriteRequestSchema.safeParse({ action: 'expand', text: 'x'.repeat(MAX_REWRITE_CHARS + 1) }).success, false);
  assert.equal(rewriteRequestSchema.parse({ action: 'formal', text: 'x' }).language, 'en');
});

test('rewrite prompts: action, language and translation direction', () => {
  assert.equal(detectScript('Weekly demo every Friday'), 'en');
  assert.equal(detectScript('हर शुक्रवार साप्ताहिक डेमो'), 'hi');
  assert.equal(translateTarget({ text: 'Hello team' }), 'hi');
  assert.equal(translateTarget({ text: 'नमस्ते टीम' }), 'en');
  const tr = buildRewritePrompt(rewriteRequestSchema.parse({ action: 'translate', text: 'Hello team' }));
  assert.match(tr.system, /Translate the text into Hindi \(Devanagari script\)/);
  assert.equal(tr.prompt, 'Hello team');
  const back = buildRewritePrompt(rewriteRequestSchema.parse({ action: 'translate', text: 'नमस्ते टीम' }));
  assert.match(back.system, /into English/);
  assert.match(buildRewritePrompt(rewriteRequestSchema.parse({ action: 'bullets', text: 'a. b.' })).system, /"- "/);
  assert.match(buildRewritePrompt(rewriteRequestSchema.parse({ action: 'shorten', text: 'a', instruction: 'Keep dates' })).system, /Also: Keep dates/);
  assert.match(buildRewritePrompt(rewriteRequestSchema.parse({ action: 'formal', text: 'हम कल मिलेंगे' })).system, /Answer in Hindi/);
  assert.match(buildRewritePrompt(rewriteRequestSchema.parse({ action: 'custom', text: 'x', instruction: 'Make it rhyme' })).system, /Make it rhyme/);
});

test('rewrite output parsing: fences, quotes, markdown, bullets and numbered items', () => {
  assert.deepEqual(parseRewriteOutput('```\nFirst para\ncontinues.\n\nSecond.\n```'), [
    { kind: 'paragraph', text: 'First para continues.' },
    { kind: 'paragraph', text: 'Second.' },
  ]);
  assert.deepEqual(parseRewriteOutput('"Quoted **bold** text"'), [{ kind: 'paragraph', text: 'Quoted bold text' }]);
  assert.deepEqual(parseRewriteOutput('Intro\n- one\n* two\n• three\n1. first\n2) second'), [
    { kind: 'paragraph', text: 'Intro' },
    { kind: 'bullet', text: 'one' },
    { kind: 'bullet', text: 'two' },
    { kind: 'bullet', text: 'three' },
    { kind: 'numbered', text: 'first' },
    { kind: 'numbered', text: 'second' },
  ]);
  assert.deepEqual(parseRewriteOutput('## Heading\nहिंदी पाठ'), [
    { kind: 'paragraph', text: 'Heading' },
    { kind: 'paragraph', text: 'हिंदी पाठ' },
  ]);
  assert.deepEqual(parseRewriteOutput('   '), []);
});

test('rewrite source text and blocks', () => {
  const blocks: TextBlock[] = [
    { id: 'a', kind: 'paragraph', runs: [{ text: 'Intro ' }, { text: 'bold', bold: true }] },
    { id: 'b', kind: 'bullet', runs: [{ text: 'Item' }] },
  ];
  assert.equal(rewriteSourceText(blocks, null), 'Intro bold\n- Item');
  assert.equal(rewriteSourceText(blocks, 1), 'Item');
  let i = 0;
  const out = rewriteItemsToBlocks([{ kind: 'paragraph', text: 'P' }, { kind: 'bullet', text: 'B' }], (p) => `${p}${++i}`);
  assert.deepEqual(out, [
    { id: 'b1', kind: 'paragraph', runs: [{ text: 'P' }] },
    { id: 'b2', kind: 'bullet', runs: [{ text: 'B' }] },
  ]);
});
