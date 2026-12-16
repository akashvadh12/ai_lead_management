'use client';

import { ChevronDown, FileText, Loader2, PenLine, Printer, UserRound, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Fragment, useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { useOrg } from '@/features/organizations/useOrg';
import type { DocLanguage } from '@/lib/pdf/labels';
import type { DocAudience, DocScopeKind } from '@/lib/pdfdoc/types';
import { pdfVersionOptions, type PdfVersionKey } from '@/lib/pdfdoc/versions';
import { cn } from '@/lib/utils';

/** Languages an editable document can be built in. */
const EDIT_PDF_LANGUAGES: ReadonlyArray<{ key: DocLanguage; label: string; short: string }> = [
  { key: 'en', label: 'English', short: 'EN' },
  { key: 'hi', label: 'हिन्दी', short: 'HI' },
];

const ICONS: Record<PdfVersionKey, typeof Users> = { full: Printer, client: UserRound, team: Users };

/**
 * PDF version chooser: Full PDF (every section, printed fresh from the AI notes) or the saved,
 * editable Client / Team member version, in English or Hindi. [open] returns the saved document
 * id (built from the AI notes the first time) and the editor opens on it.
 */
export function EditPdfButton({
  orgId,
  open,
  disabled,
  disabledReason,
  defaultLanguage,
  label,
  full,
  scope,
}: {
  orgId: string;
  open: (audience: DocAudience, language: DocLanguage) => Promise<string>;
  /** The source is not ready (e.g. not analysed): versions not created yet cannot be built. */
  disabled?: boolean;
  disabledReason?: string;
  /** Pre-selected language (e.g. the page's PDF language); Hinglish falls back to English. */
  defaultLanguage?: DocLanguage;
  label?: string;
  /** Offers "Full PDF" (print or save every section in the chosen language). */
  full?: {
    run: (language: DocLanguage, opts: { includeTranscripts: boolean }) => Promise<void>;
    busy?: boolean;
    /** The source has a transcript: show the "Include transcripts" switch (off every time the menu opens). */
    hasTranscript?: boolean;
  };
  /** Source of the documents, to show which versions are saved already. */
  scope?: { kind: DocScopeKind; id: string };
}) {
  const { can } = useOrg();
  const router = useRouter();
  const { toast } = useToast();
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState<PdfVersionKey | null>(null);
  const [picked, setPicked] = useState<DocLanguage | null>(null);
  const [includeTranscripts, setIncludeTranscripts] = useState(false);
  const [existing, setExisting] = useState<Partial<Record<DocAudience, string | null>>>({});
  const language: DocLanguage = picked ?? (defaultLanguage === 'hi' ? 'hi' : 'en');
  const canEdit = can('documents.edit');
  const canView = can('documents.view') || canEdit;
  const scopeKind = scope?.kind;
  const scopeId = scope?.id;

  // Which versions are saved already (refreshed each time the menu opens or the language changes).
  useEffect(() => {
    if (!menu || !scopeKind || !scopeId || !orgId) return;
    let cancelled = false;
    void (async () => {
      const { findDocument } = await import('@/lib/pdfdoc/editor/api');
      const look = (a: DocAudience) => findDocument(orgId, scopeKind, scopeId, a, language).catch(() => undefined);
      const [client, team] = await Promise.all([look('client'), look('team')]);
      if (!cancelled) setExisting({ ...(client === undefined ? {} : { client }), ...(team === undefined ? {} : { team }) });
    })();
    return () => {
      cancelled = true;
      setExisting({});
    };
  }, [menu, scopeKind, scopeId, orgId, language]);

  if (!canView && !full) return null;
  const options = pdfVersionOptions({
    full: full ? { available: true } : null,
    canView,
    canEdit,
    existing,
    sourceUnavailableReason: disabled ? disabledReason || 'Not ready yet' : null,
  });

  async function choose(key: PdfVersionKey) {
    setMenu(false);
    setBusy(key);
    try {
      if (key === 'full') {
        await full?.run(language, { includeTranscripts: !!full.hasTranscript && includeTranscripts });
        setBusy(null);
        return;
      }
      const id = existing[key] || (await open(key, language));
      router.push('/documents/' + encodeURIComponent(id) + '?org=' + encodeURIComponent(orgId));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not open the PDF.', 'error');
      setBusy(null);
    }
  }

  const working = busy !== null || !!full?.busy;
  return (
    <div className="relative">
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          setIncludeTranscripts(false);
          setMenu((v) => !v);
        }}
        disabled={(disabled && !full) || working}
        title={disabled && !full ? disabledReason : 'Full PDF, or the saved client / team version (editable)'}
        aria-haspopup="menu"
        aria-expanded={menu}
      >
        {working ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : full ? <FileText className="h-3.5 w-3.5" /> : <PenLine className="h-3.5 w-3.5" />}
        {busy && busy !== 'full' ? 'Opening…' : label ?? (full ? 'PDF' : 'Edit PDF')}
        <ChevronDown className="h-3 w-3 opacity-60" />
      </Button>
      {menu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} aria-hidden="true" />
          <div role="menu" aria-label="Choose a PDF version" className="absolute top-full right-0 z-50 mt-1 w-72 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1 shadow-xl">
            <div className="flex items-center justify-between gap-2 px-2.5 pt-1.5 pb-2">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">Language</span>
              <div role="radiogroup" aria-label="Document language" className="flex rounded-lg border border-[var(--border-subtle)] p-0.5">
                {EDIT_PDF_LANGUAGES.map((l) => (
                  <button
                    key={l.key}
                    type="button"
                    role="radio"
                    aria-checked={language === l.key}
                    onClick={() => setPicked(l.key)}
                    className={cn('rounded-md px-2 py-0.5 text-[11px] font-medium', language === l.key ? 'bg-[#2563eb] text-white' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]')}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
            {options.map((o) => {
              const Icon = ICONS[o.key];
              return (
                <Fragment key={o.key}>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={o.disabled}
                    onClick={() => void choose(o.key)}
                    className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#2563eb]" />
                    <span>
                      <span className="block text-[13px] font-medium text-[var(--text-primary)]">{o.label}</span>
                      <span className="block text-[11px] text-[var(--text-muted)]">{o.reason ?? o.hint}</span>
                    </span>
                  </button>
                  {o.key === 'full' && full?.hasTranscript && (
                    <label className="mx-2.5 mb-1 flex cursor-pointer items-center gap-2 rounded-lg pl-6.5 text-[11px] text-[var(--text-muted)]">
                      <input type="checkbox" checked={includeTranscripts} onChange={(e) => setIncludeTranscripts(e.target.checked)} data-testid="full-pdf-include-transcripts" />
                      Include transcripts (Full PDF)
                    </label>
                  )}
                </Fragment>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
