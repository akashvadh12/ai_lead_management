/**
 * The PDF version chooser shown when someone opens a PDF (web "PDF" menu, app PDF sheet):
 * - Full PDF: every section, freshly generated from the AI notes (print / save, not editable);
 * - Client version / Team version: the saved, editable documents for that audience
 *   (created from the AI notes the first time someone with edit rights opens them).
 * Pure so the same rules are tested once; the Flutter app mirrors them in pdf_versions.dart.
 */

import type { DocAudience } from './types.ts';

export type PdfVersionKey = 'full' | DocAudience;

export const PDF_VERSION_LABELS: Record<PdfVersionKey, string> = { full: 'Full PDF', client: 'Client version', team: 'Team version' };

const AUDIENCE_HINT: Record<DocAudience, string> = {
  client: 'Only what is meant for the client',
  team: 'Everything, incl. risks and budget (transcript only if you add it)',
};

export interface PdfVersionOption {
  key: PdfVersionKey;
  label: string;
  hint: string;
  /** print = make the full PDF; open = open the saved document; create = build it, then open it. */
  action: 'print' | 'open' | 'create';
  disabled: boolean;
  /** Why it is disabled (shown under the label). */
  reason?: string;
}

export interface PdfVersionInput {
  /** The full PDF is offered when present; [available] false shows it disabled with [reason]. */
  full?: { available: boolean; reason?: string } | null;
  canView: boolean;
  canEdit: boolean;
  /** Saved document id per audience: a string when saved, null when not created yet, absent while unknown. */
  existing: Partial<Record<DocAudience, string | null>>;
  /** Source not ready (e.g. not analysed yet): versions that do not exist yet cannot be created. */
  sourceUnavailableReason?: string | null;
}

export function pdfVersionOptions(input: PdfVersionInput): PdfVersionOption[] {
  const out: PdfVersionOption[] = [];
  if (input.full) {
    out.push({
      key: 'full',
      label: PDF_VERSION_LABELS.full,
      hint: 'Every section, freshly generated from the AI notes. Print or save.',
      action: 'print',
      disabled: !input.full.available,
      ...(input.full.available ? {} : { reason: input.full.reason ?? 'Not available yet.' }),
    });
  }
  for (const audience of ['client', 'team'] as const) {
    const id = input.existing[audience];
    const base = { key: audience, label: PDF_VERSION_LABELS[audience] } as const;
    if (typeof id === 'string') {
      out.push(
        input.canView
          ? { ...base, hint: 'Saved and editable · ' + AUDIENCE_HINT[audience], action: 'open', disabled: false }
          : { ...base, hint: AUDIENCE_HINT[audience], action: 'open', disabled: true, reason: 'Your role cannot open PDF documents.' },
      );
      continue;
    }
    const known = id === null;
    if (!input.canEdit) {
      out.push({ ...base, hint: AUDIENCE_HINT[audience], action: 'open', disabled: true, reason: known ? 'Not created yet. Ask someone who can edit PDFs to create it.' : 'Your role cannot create PDF documents.' });
    } else if (input.sourceUnavailableReason) {
      out.push({ ...base, hint: AUDIENCE_HINT[audience], action: 'create', disabled: true, reason: input.sourceUnavailableReason });
    } else {
      out.push({ ...base, hint: known ? 'Not created yet · built from the AI notes when you open it' : AUDIENCE_HINT[audience], action: 'create', disabled: false });
    }
  }
  return out;
}
