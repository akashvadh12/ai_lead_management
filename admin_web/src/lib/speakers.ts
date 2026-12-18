/** Stable speaker IDs + person map for meeting transcripts (pure). */

export type SpeakerPersonType = 'user' | 'lead' | 'custom';

export type SpeakerMapEntry = {
  label: string;
  displayName: string;
  type: SpeakerPersonType;
  refId: string | null;
};

export type SpeakerMap = Record<string, SpeakerMapEntry>;

type SpeakerSeg = { speaker: string };

const SPK_RE = /^spk_\d+$/i;

function emptyEntry(label: string): SpeakerMapEntry {
  return { label, displayName: '', type: 'custom', refId: null };
}

/** Seed map entries from raw labels (order preserved, deduped). */
export function seedMapFromLabels(labels: string[]): SpeakerMap {
  const { speakerMap } = normalizeTranscriptSpeakers({
    segments: labels.filter(Boolean).map((speaker) => ({ speaker, text: '' })),
  });
  return speakerMap;
}

/**
 * Convert AI labels (Speaker 1, names, …) into stable spk_N ids.
 * Existing spk_* ids are kept. Map entries for new ids start unassigned.
 */
export function normalizeTranscriptSpeakers<T extends SpeakerSeg>(input: {
  segments: T[];
  speakers?: string[];
  speakerMap?: SpeakerMap;
}): { segments: T[]; speakers: string[]; speakerMap: SpeakerMap } {
  const existing = { ...(input.speakerMap ?? {}) };
  const labelToId = new Map<string, string>();
  let next = 1;

  const maxExisting = Object.keys(existing)
    .map((k) => {
      const m = /^spk_(\d+)$/i.exec(k);
      return m ? Number(m[1]) : 0;
    })
    .reduce((a, b) => Math.max(a, b), 0);
  next = Math.max(next, maxExisting + 1);

  for (const [id, entry] of Object.entries(existing)) {
    if (!SPK_RE.test(id)) continue;
    const sid = `spk_${id.match(/\d+/)?.[0]}`;
    if (entry?.label) labelToId.set(entry.label.trim().toLowerCase(), sid);
    labelToId.set(sid.toLowerCase(), sid);
  }

  function alloc(raw: string): string {
    const label = String(raw ?? '').trim();
    if (!label) return '';
    const key = label.toLowerCase();
    const hit = labelToId.get(key);
    if (hit) return hit;
    if (SPK_RE.test(label)) {
      const sid = `spk_${label.match(/\d+/)![0]}`;
      labelToId.set(key, sid);
      labelToId.set(sid, sid);
      if (!existing[sid]) existing[sid] = emptyEntry(label);
      return sid;
    }
    const sid = `spk_${next++}`;
    labelToId.set(key, sid);
    existing[sid] = emptyEntry(label);
    return sid;
  }

  const segments = input.segments.map((s) => {
    const id = alloc(s.speaker);
    return { ...s, speaker: id || '' } as T;
  });

  const order: string[] = [];
  const seen = new Set<string>();
  for (const s of segments) {
    if (!s.speaker || seen.has(s.speaker)) continue;
    seen.add(s.speaker);
    order.push(s.speaker);
  }
  for (const raw of input.speakers ?? []) {
    const id = alloc(raw);
    if (id && !seen.has(id)) {
      seen.add(id);
      order.push(id);
    }
  }

  const speakerMap: SpeakerMap = {};
  for (const id of order) {
    speakerMap[id] = existing[id] ?? emptyEntry(id);
  }
  // Keep any mapped ids that somehow have no segments yet
  for (const [id, entry] of Object.entries(existing)) {
    if (SPK_RE.test(id) && !speakerMap[id]) speakerMap[id] = entry;
  }

  return { segments, speakers: order, speakerMap };
}

export function resolveSpeakerDisplayName(map: SpeakerMap | undefined, speakerId: string): string {
  const id = String(speakerId ?? '').trim();
  if (!id) return '';
  const e = map?.[id];
  if (!e) return id;
  const name = (e.displayName || e.label || id).trim();
  return name || id;
}

export function formatTranscriptFullText(
  segments: ReadonlyArray<{ start?: string | number; speaker: string; text?: string }>,
  speakerMap?: SpeakerMap,
): string {
  return segments
    .map((s) => {
      const label = resolveSpeakerDisplayName(speakerMap, s.speaker) || s.speaker || 'Speaker';
      const ts = s.start != null && String(s.start) !== '' ? `[${String(s.start)}] ` : '';
      return `${ts}${label}: ${s.text ?? ''}`;
    })
    .join('\n');
}

export function applySpeakerMapToTranscript<
  T extends {
    speakers?: string[];
    segments: Array<{ start?: string | number; speaker: string; text?: string }>;
    fullText?: string;
    speakerMap?: SpeakerMap;
  },
>(
  transcript: T,
  speakerMap: SpeakerMap,
  overrides?: { segments?: T['segments']; speakers?: string[] },
): T & { speakers: string[]; segments: T['segments']; speakerMap: SpeakerMap; fullText: string } {
  const segments = overrides?.segments ?? transcript.segments;
  const speakers =
    overrides?.speakers ??
    Array.from(new Set(segments.map((s) => s.speaker).filter(Boolean)));
  const fullText = formatTranscriptFullText(segments, speakerMap) || transcript.fullText || '';
  return {
    ...transcript,
    speakers,
    segments,
    speakerMap,
    fullText,
  };
}

export function mergeSpeakers<T extends SpeakerSeg>(
  map: SpeakerMap,
  segments: T[],
  sourceId: string,
  targetId: string,
): { speakerMap: SpeakerMap; segments: T[] } {
  if (!sourceId || !targetId || sourceId === targetId) {
    return { speakerMap: { ...map }, segments: segments.map((s) => ({ ...s })) };
  }
  const nextMap = { ...map };
  if (!nextMap[targetId] && nextMap[sourceId]) {
    nextMap[targetId] = { ...nextMap[sourceId] };
  }
  delete nextMap[sourceId];
  const nextSegs = segments.map(
    (s) => ({ ...s, speaker: s.speaker === sourceId ? targetId : s.speaker }) as T,
  );
  return { speakerMap: nextMap, segments: nextSegs };
}

export function isMeSpeaker(entry: SpeakerMapEntry | undefined, currentUserId: string | null): boolean {
  if (!entry || !currentUserId) return false;
  return entry.type === 'user' && entry.refId === currentUserId;
}

/** Attendee row stored on Meeting (no AI label). */
export type MeetingAttendee = {
  displayName: string;
  type: SpeakerPersonType;
  refId: string | null;
};

export function parseAttendees(raw: unknown): MeetingAttendee[] {
  if (!Array.isArray(raw)) return [];
  const out: MeetingAttendee[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const displayName = String(o.displayName ?? '').trim();
    if (!displayName) continue;
    const t = String(o.type ?? 'custom').toLowerCase();
    const type: SpeakerPersonType = t === 'user' || t === 'lead' ? t : 'custom';
    const refRaw = o.refId;
    const refId =
      refRaw == null || refRaw === '' ? null : String(refRaw).trim() || null;
    out.push({ displayName, type, refId });
  }
  return out;
}

export function formatAttendeesForPrompt(attendees: MeetingAttendee[]): string {
  if (!attendees.length) return '';
  const lines = attendees.map((a) => {
    const role = a.type === 'user' ? 'team' : a.type === 'lead' ? 'lead' : 'guest';
    return `- ${a.displayName} (${role})`;
  });
  return `Known attendees (use these names when a speaker is clearly one of them; otherwise keep Speaker N):\n${lines.join('\n')}\nIf unsure, use Speaker 1, Speaker 2, ... consistently — do not invent people.`;
}
