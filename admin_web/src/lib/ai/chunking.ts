/**
 * Pure helpers for long-meeting (chunked) processing: chunk planning, timestamp
 * math and overlap stitching. No I/O, so it can be shared with Cloud Functions.
 */
import type { TranscriptSegment } from './types.ts';

export const CHUNK_SECONDS = 600;
/** Devanagari / Hinglish output is ~2-3x the tokens, so use shorter parts. */
export const CHUNK_SECONDS_INDIC = 300;

export function chunkSecondsFor(language: string): number {
  return language === 'hi' || language === 'hinglish' ? CHUNK_SECONDS_INDIC : CHUNK_SECONDS;
}
export const CHUNK_OVERLAP_SECONDS = 15;
/** Audio up to this length is processed as a single chunk. */
export const SINGLE_CHUNK_MAX_SECONDS = 12 * 60;

export interface ChunkPlanItem {
  index: number;
  /** Absolute start of the audio slice (includes the overlap with the previous chunk). */
  startSec: number;
  endSec: number;
  /** Absolute boundary where this chunk's "own" audio starts (no overlap). */
  boundarySec: number;
}

export function planChunks(
  durationSec: number,
  opts: { chunkSec?: number; overlapSec?: number; singleMaxSec?: number } = {},
): ChunkPlanItem[] {
  const chunkSec = opts.chunkSec ?? CHUNK_SECONDS;
  const overlap = opts.overlapSec ?? CHUNK_OVERLAP_SECONDS;
  const singleMax = opts.singleMaxSec ?? SINGLE_CHUNK_MAX_SECONDS;
  const dur = Math.max(0, Math.ceil(durationSec));
  if (dur <= singleMax) return [{ index: 0, startSec: 0, endSec: dur, boundarySec: 0 }];
  let count = Math.ceil(dur / chunkSec);
  // Avoid a tiny trailing chunk: fold a tail shorter than 2 minutes into the previous one.
  if (count > 1 && dur - (count - 1) * chunkSec < Math.min(120, chunkSec / 3)) count -= 1;
  const out: ChunkPlanItem[] = [];
  for (let i = 0; i < count; i++) {
    const boundary = i * chunkSec;
    out.push({
      index: i,
      startSec: Math.max(0, boundary - (i > 0 ? overlap : 0)),
      endSec: i === count - 1 ? dur : (i + 1) * chunkSec,
      boundarySec: boundary,
    });
  }
  return out;
}

/** Parses "SS", "MM:SS", "HH:MM:SS" (optionally with fractions) to seconds. */
export function parseTimestamp(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw !== 'string') return null;
  const parts = raw.trim().replace(/[^\d:.]/g, '').split(':').filter((p) => p !== '');
  if (!parts.length || parts.length > 3) return null;
  let total = 0;
  for (const p of parts) {
    const n = Number(p);
    if (!Number.isFinite(n)) return null;
    total = total * 60 + n;
  }
  return total;
}

export function formatTimestamp(sec: number, forceHours = false): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 || forceHours ? `${pad(h)}:${pad(m)}:${pad(ss)}` : `${pad(m)}:${pad(ss)}`;
}

/** Converts chunk-relative segment times to absolute meeting times. */
export function offsetSegments(
  segments: ReadonlyArray<TranscriptSegment>,
  offsetSec: number,
  totalDurationSec: number,
): TranscriptSegment[] {
  const hours = totalDurationSec >= 3600;
  return segments
    .filter((s) => s && typeof s.text === 'string' && s.text.trim())
    .map((s) => {
      const start = parseTimestamp(s.start) ?? 0;
      const end = parseTimestamp(s.end);
      return {
        ...s,
        start: formatTimestamp(start + offsetSec, hours),
        ...(end != null ? { end: formatTimestamp(end + offsetSec, hours) } : {}),
      };
    });
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** Share of `a`'s words that also appear in `b` (multiset). */
export function containment(a: string, b: string): number {
  const wa = words(a);
  if (!wa.length) return 1;
  const bag = new Map<string, number>();
  for (const w of words(b)) bag.set(w, (bag.get(w) ?? 0) + 1);
  let hit = 0;
  for (const w of wa) {
    const n = bag.get(w) ?? 0;
    if (n > 0) {
      hit++;
      bag.set(w, n - 1);
    }
  }
  return hit / wa.length;
}

/**
 * Appends `next` chunk segments (absolute times) after `prev`, dropping the
 * text repeated in the overlap window around `boundarySec`.
 */
export function stitchSegments(
  prev: ReadonlyArray<TranscriptSegment>,
  next: ReadonlyArray<TranscriptSegment>,
  boundarySec: number,
  overlapSec: number = CHUNK_OVERLAP_SECONDS,
): TranscriptSegment[] {
  const out = [...prev];
  const windowStart = boundarySec - overlapSec - 30;
  const tailText = prev
    .filter((s) => (parseTimestamp(s.start) ?? 0) >= windowStart)
    .map((s) => s.text)
    .join(' ');
  for (const seg of next) {
    const start = parseTimestamp(seg.start) ?? boundarySec;
    if (start < boundarySec + 3 && tailText) {
      // The previous chunk's last segment may be a cut-off prefix of this one: keep the longer.
      const last = out[out.length - 1];
      if (
        last &&
        out.length > 0 &&
        containment(last.text, seg.text) >= 0.8 &&
        words(seg.text).length > words(last.text).length
      ) {
        out[out.length - 1] = { ...seg, start: last.start };
        continue;
      }
      if (containment(seg.text, tailText) >= 0.6) continue; // repeated from the previous chunk
    }
    out.push(seg);
  }
  return out;
}

export function fullTextOf(segments: ReadonlyArray<TranscriptSegment>): string {
  return segments.map((s) => `[${s.start}] ${s.speaker}: ${s.text}`).join('\n');
}

/** Data Connect rejects variables holding more than 100 list elements, so long transcripts are stored with at most this many segments. */
export const MAX_STORED_SEGMENTS = 90;

/**
 * Merges neighbouring segments (same speaker first, then any) until at most `max` remain.
 * No text is lost; only the line granularity of very long transcripts gets coarser.
 */
export function capSegments(segments: ReadonlyArray<TranscriptSegment>, max: number = MAX_STORED_SEGMENTS): TranscriptSegment[] {
  if (segments.length <= max) return [...segments];
  const k = Math.ceil(segments.length / max);
  const out: TranscriptSegment[] = [];
  for (let i = 0; i < segments.length; i += k) {
    const group = segments.slice(i, i + k);
    const first = group[0]!;
    const sameSpeaker = group.every((g) => g.speaker === first.speaker);
    const last = group[group.length - 1]!;
    out.push({
      start: first.start,
      ...(last.end ?? first.end ? { end: last.end ?? first.end } : {}),
      speaker: first.speaker,
      text: group.map((g, j) => (sameSpeaker || (j > 0 && g.speaker === group[j - 1]!.speaker) ? g.text : `${g.speaker}: ${g.text}`)).join(' '),
    });
  }
  return out;
}
