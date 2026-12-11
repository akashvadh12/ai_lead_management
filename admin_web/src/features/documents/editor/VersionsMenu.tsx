'use client';

import { Check, ChevronDown, Copy, Files, Layers, Loader2, SquareStack } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { audienceLabel, siblingAudience } from '@/lib/pdfdoc/editor/copy';
import type { DocLanguage } from '@/lib/pdf/labels';
import type { DocAudience } from '@/lib/pdfdoc/types';
import { cn } from '@/lib/utils';

export type CopyScope = 'elements' | 'page' | 'all';

const VERSIONS: ReadonlyArray<{ audience: DocAudience; language: DocLanguage; label: string }> = [
  { audience: 'client', language: 'en', label: 'Client · English' },
  { audience: 'client', language: 'hi', label: 'Client · हिन्दी' },
  { audience: 'team', language: 'en', label: 'Team member · English' },
  { audience: 'team', language: 'hi', label: 'Team member · हिन्दी' },
];

const LANG_SHORT: Record<DocLanguage, string> = { en: 'EN', hi: 'HI', hinglish: 'Hinglish' };

/**
 * Switch between the Client / Team member and English / Hindi versions of a document, and copy
 * the selection, this page or every page into the other audience's version.
 */
export function VersionsMenu({
  audience,
  language,
  readOnly,
  selectionCount,
  pageNumber,
  pageCount,
  onOpen,
  onCopy,
}: {
  audience: DocAudience;
  language: DocLanguage;
  readOnly: boolean;
  selectionCount: number;
  pageNumber: number;
  pageCount: number;
  onOpen: (audience: DocAudience, language: DocLanguage) => Promise<void>;
  onCopy: (scope: CopyScope) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const other = audienceLabel(siblingAudience(audience));

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    try {
      await fn();
      setOpen(false);
    } finally {
      setBusy(null);
    }
  }

  const item = (key: string, label: string, icon: ReactNode, onClick: () => Promise<void>, opts: { disabled?: boolean; checked?: boolean; hint?: string } = {}) => (
    <button
      key={key}
      type="button"
      role="menuitem"
      disabled={opts.disabled || busy !== null}
      onClick={() => void run(key, onClick)}
      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] hover:bg-[var(--bg-elevated)] disabled:pointer-events-none disabled:opacity-40"
    >
      <span className="flex h-4 w-4 items-center justify-center">{busy === key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : icon}</span>
      <span className="flex-1">
        {label}
        {opts.hint && <span className="block text-[10px] text-[var(--text-muted)]">{opts.hint}</span>}
      </span>
      {opts.checked && <Check className="h-3.5 w-3.5 text-[#2563eb]" />}
    </button>
  );

  return (
    <div className="relative">
      <button
        type="button"
        title="Versions: switch audience or language, or copy to the other version"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn('inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium hover:bg-[var(--bg-elevated)]', open && 'bg-[#2563eb]/10 text-[#2563eb]')}
      >
        <Layers className="h-4 w-4" /> {audience === 'client' ? 'Client' : 'Team'} · {LANG_SHORT[language]}
        <ChevronDown className="h-3 w-3 opacity-60" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => busy === null && setOpen(false)} aria-hidden="true" />
          <div role="menu" className="absolute top-full right-0 z-20 mt-1 w-72 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1 shadow-xl">
            <div className="px-2.5 pt-1.5 pb-1 text-[10px] font-semibold tracking-wide text-[var(--text-muted)] uppercase">Open version</div>
            {VERSIONS.map((v) =>
              item(
                `open:${v.audience}:${v.language}`,
                v.label,
                <Files className="h-3.5 w-3.5" />,
                () => onOpen(v.audience, v.language),
                { checked: v.audience === audience && v.language === language, disabled: v.audience === audience && v.language === language },
              ),
            )}
            {!readOnly && (
              <>
                <div className="my-1 h-px bg-[var(--border-subtle)]" />
                <div className="px-2.5 pt-1 pb-1 text-[10px] font-semibold tracking-wide text-[var(--text-muted)] uppercase">Copy to {other}</div>
                {item('copy:elements', selectionCount ? `Selected item${selectionCount === 1 ? '' : 's'} (${selectionCount})` : 'Selected items', <Copy className="h-3.5 w-3.5" />, () => onCopy('elements'), {
                  disabled: selectionCount === 0,
                  hint: selectionCount ? `Placed on page ${pageNumber} of the ${other.toLowerCase()}` : 'Select boxes on the page first',
                })}
                {item('copy:page', `This page (${pageNumber})`, <SquareStack className="h-3.5 w-3.5" />, () => onCopy('page'), { hint: 'Added as a new last page' })}
                {pageCount > 1 && item('copy:all', `All ${pageCount} pages`, <SquareStack className="h-3.5 w-3.5" />, () => onCopy('all'), { hint: 'Added after its existing pages' })}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
