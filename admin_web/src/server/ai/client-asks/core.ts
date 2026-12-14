/**
 * Client ask cards: reads the whole transcript section by section, checks every quote against it,
 * then merges repeats. No I/O — the AI call is injected.
 */
import { formatTimestamp, parseTimestamp } from '../../../lib/ai/chunking.ts';
import type { ClientAsk, TranscriptSegment } from '../../../lib/ai/types.ts';

export { isAsksGenerating } from '../../../lib/ai/client-asks-state.ts';

export type AskModel = (req: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  maxOutputTokens: number;
}) => Promise<unknown>;

const SECTION_SECONDS = 900;
const SECTION_CHARS = 24_000;
const LINE_CHARS = 4_000;
const CONCURRENCY = 2;

const STRINGS = { type: 'ARRAY', items: { type: 'STRING' } };
const CARD_PROPERTIES = {
  title: { type: 'STRING' },
  status: { type: 'STRING', enum: ['confirmed', 'suggested'] },
  priority: { type: 'STRING', enum: ['high', 'medium', 'low'] },
  howItShouldWork: STRINGS,
  look: { type: 'STRING' },
  weShould: STRINGS,
  unclear: STRINGS,
  worried: { type: 'BOOLEAN' },
  worryNote: { type: 'STRING' },
};

function listSchema(extra: Record<string, unknown>) {
  return {
    type: 'OBJECT',
    properties: {
      asks: {
        type: 'ARRAY',
        items: { type: 'OBJECT', properties: { ...CARD_PROPERTIES, ...extra }, required: ['title', ...Object.keys(extra)] },
      },
    },
    required: ['asks'],
  };
}

const CARD_RULES = `For each ask give:
- title: short name of what they want
- status: "confirmed" only if the client clearly asked for or agreed to it, else "suggested"
- priority: high, medium or low, based on how much the client stressed it
- howItShouldWork: the flow, rules and details, step by step
- look: how it should look or feel (empty if nothing was said)
- weShould: concrete next things our team should do
- unclear: what we still need to ask before building it
- worried / worryNote: true if the client sounded worried, unsure or unhappy about it, and why
Write in clear, simple English. Keep names and product terms as spoken. Never invent facts; use empty values for anything not discussed.`;

const SECTION_SYSTEM = `You work for a software and digital agency. You read one part of a client meeting transcript.
List EVERY thing the client asks for, wants, complains about or expects — small ones too. Do not stop at the main few.
${CARD_RULES}
- quote: the client's exact words for this ask, copied character for character from the transcript, in its original language and script (do not translate, do not include the time or speaker name). Empty if no single sentence says it.`;

const MERGE_SYSTEM = `MERGE client asks collected from consecutive parts of one meeting.
Combine entries about the same thing into one card with all their details. When they conflict, the later part wins.
Do not drop any distinct ask. In "sources" list the numbers of the entries each card was built from.
${CARD_RULES}`;

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const list = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
const level = <T extends string>(v: unknown, allowed: readonly T[], fallback: T) =>
  allowed.includes(v as T) ? (v as T) : fallback;

function records(raw: unknown): Record<string, unknown>[] {
  const asks = (raw as { asks?: unknown } | null)?.asks;
  if (!Array.isArray(asks)) throw new Error('The AI reply had no list of asks.');
  return asks.filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object' && str((a as { title?: unknown }).title)));
}

function toCard(a: Record<string, unknown>, evidence: Pick<ClientAsk, 'quote' | 'time' | 'speaker'>): ClientAsk {
  return {
    id: '',
    title: str(a.title),
    status: level(a.status, ['confirmed', 'suggested'] as const, 'suggested'),
    priority: level(a.priority, ['high', 'medium', 'low'] as const, 'medium'),
    ...evidence,
    howItShouldWork: list(a.howItShouldWork),
    look: str(a.look),
    weShould: list(a.weShould),
    unclear: list(a.unclear),
    worried: a.worried === true,
    worryNote: str(a.worryNote),
  };
}

export function splitSections(segments: TranscriptSegment[]): TranscriptSegment[][] {
  const out: TranscriptSegment[][] = [];
  let current: TranscriptSegment[] = [];
  let from = 0;
  let chars = 0;
  for (const s of segments) {
    const at = parseTimestamp(s.start);
    if (current.length && ((at != null && at - from >= SECTION_SECONDS) || chars + s.text.length > SECTION_CHARS)) {
      out.push(current);
      current = [];
      chars = 0;
    }
    if (!current.length) from = at ?? 0;
    current.push(s);
    chars += s.text.length;
  }
  if (current.length) out.push(current);
  return out;
}

const normalize = (t: string) => t.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

/** The segment where the quote starts, or null when the transcript does not contain it. */
export function findQuote(quote: string, segments: TranscriptSegment[]): TranscriptSegment | null {
  const needle = normalize(quote);
  if (needle.length < 8) return null;
  const starts: number[] = [];
  let joined = ' ';
  for (const s of segments) {
    starts.push(joined.length);
    const t = normalize(s.text);
    if (t) joined += `${t} `;
  }
  const at = joined.indexOf(` ${needle} `);
  if (at < 0) return null;
  let i = 0;
  while (i + 1 < starts.length && starts[i + 1]! <= at + 1) i++;
  return segments[i] ?? null;
}

/** Pasted transcripts have no timed segments: use their lines. */
function linesAsSegments(text: string): TranscriptSegment[] {
  return text
    .split('\n')
    .flatMap((line) => line.match(new RegExp(`.{1,${LINE_CHARS}}(\\s|$)|.{1,${LINE_CHARS}}`, 'g')) ?? [])
    .filter((t) => t.trim())
    .map((t) => ({ start: '', speaker: '', text: t.trim() }));
}

function rangeLabel(section: TranscriptSegment[], index: number): string {
  const first = parseTimestamp(section[0]?.start);
  const last = parseTimestamp(section.at(-1)?.end || section.at(-1)?.start);
  return first == null || last == null ? `part ${index + 1}` : `${formatTimestamp(first)}–${formatTimestamp(last)}`;
}

export async function runClientAsks(opts: {
  segments: TranscriptSegment[];
  fullText: string;
  context?: string;
  call: AskModel;
}): Promise<{ asks: ClientAsk[]; missed: string[] }> {
  const segments = opts.segments.some((s) => s.text?.trim()) ? opts.segments : linesAsSegments(opts.fullText);
  const sections = splitSections(segments);
  const context = opts.context ? `Context:\n${opts.context}\n\n` : '';
  const found: ClientAsk[][] = sections.map(() => []);
  const missed: string[] = [];
  let failure: unknown;
  let next = 0;

  const worker = async () => {
    while (next < sections.length) {
      const i = next++;
      const section = sections[i]!;
      const text = section.map((s) => (s.start ? `[${s.start}] ${s.speaker}: ${s.text}` : s.text)).join('\n');
      try {
        const reply = await opts.call({
          system: SECTION_SYSTEM,
          prompt: `${context}Part ${i + 1} of ${sections.length}. Transcript:\n"""\n${text}\n"""`,
          schema: listSchema({ quote: { type: 'STRING' } }),
          maxOutputTokens: 16_384,
        });
        found[i] = records(reply).map((a) => {
          const hit = findQuote(str(a.quote), section);
          return toCard(a, hit ? { quote: str(a.quote), time: hit.start, speaker: hit.speaker } : { quote: '', time: '', speaker: '' });
        });
      } catch (err) {
        failure = err;
        missed.push(rangeLabel(section, i));
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, sections.length) }, worker));
  if (sections.length && missed.length === sections.length) throw failure;

  const raw = found.flat();
  let asks = raw;
  if (sections.length > 1 && raw.length > 1) {
    try {
      const reply = await opts.call({
        system: MERGE_SYSTEM,
        prompt: `${context}Entries (JSON, in meeting order):\n${JSON.stringify(
          raw.map(({ id: _id, quote: _q, time: _t, speaker: _s, ...a }, n) => ({ n, ...a })),
        )}`,
        schema: listSchema({ sources: { type: 'ARRAY', items: { type: 'INTEGER' } } }),
        maxOutputTokens: 32_768,
      });
      const used = new Set<number>();
      const merged = records(reply).flatMap((a) => {
        const sources = (Array.isArray(a.sources) ? a.sources : [])
          .filter((n): n is number => Number.isInteger(n) && raw[n as number] !== undefined)
          .sort((x, y) => x - y);
        if (!sources.length) return [];
        sources.forEach((n) => used.add(n));
        // Quotes and times only ever come from the checked section asks; the latest one wins.
        const best = [...sources].reverse().map((n) => raw[n]!).find((c) => c.quote);
        const card = toCard(a, { quote: best?.quote ?? '', time: best?.time ?? '', speaker: best?.speaker ?? '' });
        return [{ first: sources[0]!, card }];
      });
      asks = [...merged, ...raw.flatMap((card, n) => (used.has(n) ? [] : [{ first: n, card }]))]
        .sort((x, y) => x.first - y.first)
        .map((x) => x.card);
    } catch {
      asks = raw;
    }
  }
  return { asks: asks.map((a, i) => ({ ...a, id: `ask_${i + 1}` })), missed };
}
