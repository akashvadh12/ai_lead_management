import assert from 'node:assert/strict';
import test from 'node:test';
import type { TranscriptSegment } from '../../../lib/ai/types.ts';
import { findQuote, isAsksGenerating, runClientAsks, splitSections, type AskModel } from './core.ts';

const seg = (start: string, text: string, speaker = 'Client'): TranscriptSegment => ({ start, speaker, text });
const two = [seg('00:10', 'People should book without calling us.'), seg('16:00', 'We also want WhatsApp reminders.')];

const ask = (title: string, quote: string, extra: Record<string, unknown> = {}) => ({
  title, quote, status: 'confirmed', priority: 'high', howItShouldWork: ['step'], look: 'simple',
  weShould: ['design screens'], unclear: ['refunds?'], worried: false, worryNote: '', ...extra,
});

/** Section calls answer from the text they were given; merge calls answer with `merge`. */
function fake(merge?: unknown): AskModel {
  return async ({ system, prompt }) => {
    if (system.startsWith('MERGE')) {
      if (merge instanceof Error) throw merge;
      return merge ?? { asks: [] };
    }
    return {
      asks: [
        ...(prompt.includes('book without calling') ? [ask('Online booking', 'book without calling us')] : []),
        ...(prompt.includes('WhatsApp') ? [ask('Reminders', 'WhatsApp reminders')] : []),
      ],
    };
  };
}

test('sections split every 15 minutes and by size when there are no times', () => {
  assert.equal(splitSections(two).length, 2);
  assert.equal(splitSections([seg('', 'x'.repeat(20_000)), seg('', 'y'.repeat(20_000))]).length, 2);
});

test('a quote is matched across segments, ignoring punctuation, also in Devanagari', () => {
  const segs = [seg('01:00', 'लोग बिना कॉल किए'), seg('01:05', 'बुकिंग कर सकें।')];
  assert.equal(findQuote('बिना कॉल किए बुकिंग कर सकें', segs)?.start, '01:00');
  assert.equal(findQuote('people should BOOK, without calling', two)?.start, '00:10');
  assert.equal(findQuote('we need a mobile app', two), null);
});

test('an invented quote is not shown as the client words', async () => {
  const out = await runClientAsks({
    segments: [two[0]!],
    fullText: '',
    call: async () => ({ asks: [ask('Booking', 'I will pay double for this')] }),
  });
  assert.equal(out.asks[0]!.quote, '');
  assert.equal(out.asks[0]!.time, '');
});

test('pasted text without segments still yields cards', async () => {
  const out = await runClientAsks({ segments: [], fullText: 'Client: people should book without calling us', call: fake() });
  assert.equal(out.asks[0]!.title, 'Online booking');
  assert.equal(out.asks[0]!.quote, 'book without calling us');
});

test('merge combines cards but quotes and times come from the checked section asks', async () => {
  const out = await runClientAsks({
    segments: two,
    fullText: '',
    call: fake({ asks: [{ ...ask('Booking with reminders', 'made up'), sources: [0, 1] }] }),
  });
  assert.equal(out.asks.length, 1);
  assert.equal(out.asks[0]!.title, 'Booking with reminders');
  assert.equal(out.asks[0]!.quote, 'WhatsApp reminders');
  assert.equal(out.asks[0]!.time, '16:00');
});

test('asks the merge leaves out are kept, and a failed merge keeps everything', async () => {
  const partial = await runClientAsks({
    segments: two, fullText: '', call: fake({ asks: [{ ...ask('Booking', ''), sources: [0] }] }),
  });
  assert.deepEqual(partial.asks.map((a) => a.title), ['Booking', 'Reminders']);
  const failed = await runClientAsks({ segments: two, fullText: '', call: fake(new Error('boom')) });
  assert.deepEqual(failed.asks.map((a) => a.title), ['Online booking', 'Reminders']);
});

test('one failed section is reported without losing the others; all failing throws', async () => {
  const base = fake();
  const out = await runClientAsks({
    segments: two,
    fullText: '',
    call: async (req) => {
      if (req.prompt.includes('WhatsApp')) throw new Error('quota');
      return base(req);
    },
  });
  assert.deepEqual(out.asks.map((a) => a.title), ['Online booking']);
  assert.deepEqual(out.missed, ['16:00–16:00']);
  await assert.rejects(runClientAsks({ segments: two, fullText: '', call: async () => { throw new Error('quota'); } }), /quota/);
});

test('generating expires after 10 minutes', () => {
  const at = Date.parse('2026-01-01T00:00:00Z');
  const data = { status: 'generating' as const, asks: [], startedAt: new Date(at).toISOString() };
  assert.equal(isAsksGenerating(data, at + 60_000), true);
  assert.equal(isAsksGenerating(data, at + 11 * 60_000), false);
  assert.equal(isAsksGenerating(undefined, at), false);
});
