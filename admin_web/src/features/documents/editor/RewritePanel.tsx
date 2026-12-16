'use client';

import { Loader2, Wand2 } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import type { DocumentPersistence } from '@/lib/pdfdoc/editor/persistence';
import { newId, type EditorAction } from '@/lib/pdfdoc/editor/state';
import { detectScript, MAX_REWRITE_CHARS, REWRITE_ACTIONS, REWRITE_LABELS, rewriteItemsToBlocks, rewriteSourceText, type RewriteAction, type RewriteItem } from '@/lib/pdfdoc/rewrite';
import type { DocLanguage } from '@/lib/pdf/labels';
import type { TextElement } from '@/lib/pdfdoc/types';
import { cn } from '@/lib/utils';

const fieldCls = 'w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-2 text-xs text-[var(--text-primary)] outline-none focus:border-[#2563eb]';

function Items({ items }: { items: RewriteItem[] }) {
  return (
    <div className="space-y-1">
      {items.map((it, i) => (
        <p key={i} className={cn('text-[12px] leading-snug', it.kind !== 'paragraph' && 'pl-3')}>
          {it.kind === 'bullet' ? '• ' : it.kind === 'numbered' ? `${items.slice(0, i + 1).filter((x) => x.kind === 'numbered').length}. ` : ''}
          {it.text}
        </p>
      ))}
    </div>
  );
}

/**
 * AI Rewrite for one text box or one of its paragraphs: pick an action, preview before / after,
 * then Apply (one undoable step; the box is marked as edited by you) or Cancel.
 */
export function RewritePanel({
  el,
  language,
  rewrite,
  dispatch,
  onReveal,
}: {
  el: TextElement;
  language: DocLanguage;
  rewrite: NonNullable<DocumentPersistence['rewrite']>;
  dispatch: (a: EditorAction) => void;
  /** After Apply, trigger the canvas AI design-cursor reveal for this box. */
  onReveal?: (elementId: string) => void;
}) {
  const [action, setAction] = useState<RewriteAction>('shorten');
  const [instruction, setInstruction] = useState('');
  const [blockIndex, setBlockIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ before: string; items: RewriteItem[]; blockIndex: number | null } | null>(null);

  const index = blockIndex !== null && blockIndex < el.blocks.length ? blockIndex : null;
  const source = rewriteSourceText(el.blocks, index);
  const targetLanguage = detectScript(source) === 'hi' ? 'en' : 'hi';
  const tooLong = source.length > MAX_REWRITE_CHARS;

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await rewrite({
        action,
        text: source,
        instruction: instruction.trim() || undefined,
        targetLanguage: action === 'translate' ? targetLanguage : undefined,
        language,
      });
      if (!res.items.length) throw new Error('The AI returned nothing. Try again.');
      setPreview({ before: source, items: res.items, blockIndex: index });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rewrite this text.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2" data-testid="rewrite-panel">
      {el.blocks.length > 1 && (
        <label className="block text-[11px] text-[var(--text-muted)]">
          Rewrite
          <select aria-label="Part to rewrite" className={cn(fieldCls, 'mt-0.5 h-8')} value={index === null ? 'all' : String(index)} onChange={(e) => { setBlockIndex(e.target.value === 'all' ? null : Number(e.target.value)); setPreview(null); }}>
            <option value="all">Whole box</option>
            {el.blocks.map((b, i) => (
              <option key={b.id} value={String(i)}>
                {`Paragraph ${i + 1}: ${rewriteSourceText(el.blocks, i).slice(0, 36)}`}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="flex flex-wrap gap-1" role="group" aria-label="Rewrite action">
        {REWRITE_ACTIONS.map((a) => (
          <button
            key={a}
            type="button"
            aria-pressed={action === a}
            onClick={() => setAction(a)}
            className={cn('rounded-md border px-2 py-1 text-[11px]', action === a ? 'border-[#2563eb] bg-[#2563eb]/10 text-[#2563eb]' : 'border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]')}
          >
            {a === 'translate' ? (targetLanguage === 'hi' ? 'Translate → हिंदी' : 'Translate → English') : REWRITE_LABELS[a]}
          </button>
        ))}
      </div>
      {(action === 'custom' || instruction) && (
        <textarea
          aria-label="Rewrite instruction"
          className={cn(fieldCls, 'min-h-14 py-1.5')}
          maxLength={500}
          placeholder={action === 'custom' ? 'Tell the AI what to do, e.g. “Make it friendlier”' : 'Extra instruction (optional)'}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
        />
      )}
      {action !== 'custom' && !instruction && (
        <button type="button" className="text-[11px] text-[#2563eb] underline" onClick={() => setInstruction(' ')}>
          Add an instruction
        </button>
      )}
      {tooLong && <p className="text-[11px] text-amber-700">This text is too long to rewrite at once; pick one paragraph.</p>}
      {!preview && (
        <Button size="sm" variant="outline" className="w-full" disabled={busy || tooLong || !source.trim() || (action === 'custom' && !instruction.trim())} onClick={() => void generate()}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />} {busy ? 'Rewriting…' : 'Preview rewrite'}
        </Button>
      )}
      {error && <p className="rounded-lg bg-red-500/10 px-2 py-1.5 text-[11px] text-red-600">{error}</p>}
      {preview && (
        <div className="space-y-2" data-testid="rewrite-preview">
          <div className="rounded-lg border border-[var(--border-subtle)] p-2">
            <div className="mb-1 text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">Before</div>
            <p className="text-[12px] leading-snug whitespace-pre-wrap text-[var(--text-muted)]">{preview.before}</p>
          </div>
          <div className="rounded-lg border border-[#2563eb]/40 bg-[#2563eb]/5 p-2">
            <div className="mb-1 text-[10px] font-semibold tracking-wider text-[#2563eb] uppercase">After</div>
            <Items items={preview.items} />
          </div>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant="default"
              className="flex-1"
              data-testid="rewrite-apply"
              onClick={() => {
                dispatch({ type: 'rewriteText', id: el.id, blocks: rewriteItemsToBlocks(preview.items, newId), blockIndex: preview.blockIndex });
                setPreview(null);
                onReveal?.(el.id);
              }}
            >
              Apply
            </Button>
            <Button size="sm" variant="outline" className="flex-1" onClick={() => setPreview(null)}>
              Cancel
            </Button>
          </div>
          <button type="button" className="text-[11px] text-[#2563eb] underline" disabled={busy} onClick={() => void generate()}>
            {busy ? 'Rewriting…' : 'Try again'}
          </button>
        </div>
      )}
    </div>
  );
}
