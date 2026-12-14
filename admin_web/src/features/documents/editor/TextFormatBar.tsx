'use client';

import { Bold, Eraser, Italic, List, ListOrdered, Strikethrough, Underline } from 'lucide-react';
import { useRef, type ReactNode, type RefObject } from 'react';

import { applySelectionFontSize } from '@/lib/pdfdoc/editor/richtext';
import { cn } from '@/lib/utils';
import type { FormatState } from './format';

const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48];

function Btn({ label, active, onRun, children }: { label: string; active?: boolean; onRun: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      // Keep the text selection: act on mousedown and never take focus.
      onMouseDown={(e) => {
        e.preventDefault();
        onRun();
      }}
      className={cn(
        'inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
        active && 'bg-[#2563eb]/10 text-[#2563eb]',
      )}
    >
      {children}
    </button>
  );
}

/** Rich text controls for the text box being edited (selection-level formatting). */
export function TextFormatBar({ editableRef, format, onChanged }: { editableRef: RefObject<HTMLDivElement | null>; format: FormatState; onChanged: () => void }) {
  // Selects and the colour picker take focus, which drops the text selection: remember it first.
  const rangeRef = useRef<Range | null>(null);
  const saveRange = () => {
    const sel = window.getSelection();
    const root = editableRef.current;
    if (sel && sel.rangeCount && root?.contains(sel.anchorNode)) rangeRef.current = sel.getRangeAt(0).cloneRange();
  };
  const restoreRange = (root: HTMLElement) => {
    root.focus({ preventScroll: true });
    const range = rangeRef.current;
    if (!range || !root.contains(range.startContainer)) return;
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  };
  const run = (cmd: string, value?: string, restore = false) => {
    const root = editableRef.current;
    if (!root) return;
    if (restore) restoreRange(root);
    else root.focus({ preventScroll: true });
    document.execCommand('styleWithCSS', false, cmd === 'foreColor' ? 'true' : 'false');
    document.execCommand(cmd, false, value);
    root.dispatchEvent(new Event('input', { bubbles: true }));
    onChanged();
  };
  return (
    <div className="flex flex-wrap items-center gap-0.5" role="toolbar" aria-label="Text formatting">
      <select
        aria-label="Paragraph style"
        className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-1.5 text-xs"
        value={format.block}
        onMouseDown={saveRange}
        onChange={(e) => run('formatBlock', e.target.value === 'p' ? 'P' : e.target.value.toUpperCase(), true)}
      >
        <option value="p">Normal text</option>
        <option value="h1">Heading 1</option>
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
      </select>
      <select
        aria-label="Font size of selected text"
        className="h-8 w-[4.5rem] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-1.5 text-xs"
        value=""
        onMouseDown={saveRange}
        onChange={(e) => {
          const root = editableRef.current;
          if (!root || !e.target.value) return;
          restoreRange(root);
          if (applySelectionFontSize(root, Number(e.target.value))) {
            root.dispatchEvent(new Event('input', { bubbles: true }));
            onChanged();
          }
        }}
      >
        <option value="">Size</option>
        {SIZES.map((s) => (
          <option key={s} value={s}>
            {s} pt
          </option>
        ))}
      </select>
      <span className="mx-1 h-5 w-px bg-[var(--border-subtle)]" />
      <Btn label="Bold (Ctrl+B)" active={format.bold} onRun={() => run('bold')}>
        <Bold className="h-4 w-4" />
      </Btn>
      <Btn label="Italic (Ctrl+I)" active={format.italic} onRun={() => run('italic')}>
        <Italic className="h-4 w-4" />
      </Btn>
      <Btn label="Underline (Ctrl+U)" active={format.underline} onRun={() => run('underline')}>
        <Underline className="h-4 w-4" />
      </Btn>
      <Btn label="Strikethrough" active={format.strike} onRun={() => run('strikeThrough')}>
        <Strikethrough className="h-4 w-4" />
      </Btn>
      <label className="relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg hover:bg-[var(--bg-elevated)]" title="Text colour" onMouseDown={saveRange}>
        <span className="text-[13px] font-bold text-[var(--text-primary)] underline decoration-[#dc2626] decoration-[3px] underline-offset-2">A</span>
        <input type="color" aria-label="Text colour" className="absolute inset-0 cursor-pointer opacity-0" defaultValue="#dc2626" onChange={(e) => run('foreColor', e.target.value, true)} />
      </label>
      <span className="mx-1 h-5 w-px bg-[var(--border-subtle)]" />
      <Btn label="Bulleted list" active={format.ul} onRun={() => run('insertUnorderedList')}>
        <List className="h-4 w-4" />
      </Btn>
      <Btn label="Numbered list" active={format.ol} onRun={() => run('insertOrderedList')}>
        <ListOrdered className="h-4 w-4" />
      </Btn>
      <Btn label="Clear formatting" onRun={() => run('removeFormat')}>
        <Eraser className="h-4 w-4" />
      </Btn>
    </div>
  );
}
