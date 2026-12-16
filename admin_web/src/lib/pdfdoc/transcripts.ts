/**
 * Transcripts in saved documents (pure). A transcript is never shown by default: every document is
 * built with its transcript section switched off (kept in `hiddenSections`, so nothing is lost), the
 * editor and previews hide it, and it only comes back when someone turns "Include transcripts" on
 * while exporting. Older documents that still show a transcript are handled the same way at render
 * time, so no data migration is needed.
 */

import { setSectionHidden, listStructure } from './structure.ts';
import type { SyncOptions } from './sync.ts';
import type { PageDoc } from './types.ts';

/** Section keys of transcripts: `meeting.transcript`, or `project.m.<meetingId>.transcript` inside a project document. */
export const isTranscriptKey = (key: string): boolean => key === 'transcript' || key.endsWith('.transcript');

/** Does [doc] carry a transcript (shown or switched off)? */
export function hasTranscript(doc: PageDoc): boolean {
  return listStructure(doc).some((s) => isTranscriptKey(s.key));
}

/** Is a transcript currently on the pages of [doc]? */
export function showsTranscript(doc: PageDoc): boolean {
  return listStructure(doc).some((s) => isTranscriptKey(s.key) && !s.hidden);
}

/**
 * [doc] with every transcript section switched on ([include] true) or off (false, the default
 * everywhere). Returns [doc] itself when nothing needs to change.
 */
export function withTranscripts(doc: PageDoc, include = false, opts: SyncOptions = {}): PageDoc {
  let out = doc;
  for (const s of listStructure(doc)) {
    if (isTranscriptKey(s.key) && s.hidden === include) out = setSectionHidden(out, s.key, !include, opts);
  }
  return out;
}
