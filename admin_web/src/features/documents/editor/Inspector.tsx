'use client';

import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  Eye,
  EyeOff,
  ImageUp,
  Lock,
  LockOpen,
  Minus,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { alignPatches, type Align } from '@/lib/pdfdoc/editor/geometry';
import { newId, type EditorAction, type ElementPatch } from '@/lib/pdfdoc/editor/state';
import type { DocPage, PageDoc, PageElement, TableElement, TextElement } from '@/lib/pdfdoc/types';
import { cn } from '@/lib/utils';
import type { DocumentPersistence } from '@/lib/pdfdoc/editor/persistence';
import { RewritePanel } from './RewritePanel';

const inputCls =
  'h-8 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-2 text-xs text-[var(--text-primary)] outline-none focus:border-[#2563eb]';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2 border-b border-[var(--border-subtle)] px-4 py-3 last:border-b-0">
      <div className="text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">{title}</div>
      {children}
    </div>
  );
}

function NumField({ label, value, onChange, step = 1, min, max, disabled }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; disabled?: boolean }) {
  return (
    <label className="block text-[11px] text-[var(--text-muted)]">
      {label}
      <input
        type="number"
        className={cn(inputCls, 'mt-0.5')}
        value={Number.isFinite(value) ? Math.round(value * 100) / 100 : ''}
        step={step}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (e.target.value !== '' && Number.isFinite(v)) onChange(v);
        }}
      />
    </label>
  );
}

function ColorField({ label, value, onChange, allowNone, disabled }: { label: string; value: string | undefined; onChange: (v: string | undefined) => void; allowNone?: boolean; disabled?: boolean }) {
  const hex = value && /^#[0-9a-f]{6}$/i.test(value) ? value : value && /^#[0-9a-f]{3}$/i.test(value) ? `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}` : '#ffffff';
  return (
    <label className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
      <span>{label}</span>
      <span className="flex items-center gap-1.5">
        {allowNone && (
          <button type="button" disabled={disabled} className={cn('rounded-md border px-1.5 py-0.5 text-[10px]', !value ? 'border-[#2563eb] text-[#2563eb]' : 'border-[var(--border-strong)]')} onClick={() => onChange(value ? undefined : '#dbeafe')}>
            {value ? 'None' : 'Add'}
          </button>
        )}
        <input type="color" aria-label={label} disabled={disabled || (allowNone && !value)} className="h-7 w-9 cursor-pointer rounded border border-[var(--border-strong)] bg-transparent p-0.5" value={hex} onChange={(e) => onChange(e.target.value)} />
      </span>
    </label>
  );
}

function IconBtn({ label, onClick, children, active, disabled, danger }: { label: string; onClick: () => void; children: ReactNode; active?: boolean; disabled?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-40',
        active && 'border-[#2563eb]/40 bg-[#2563eb]/10 text-[#2563eb]',
        danger && 'hover:text-red-600',
      )}
    >
      {children}
    </button>
  );
}

const ALIGN_BUTTONS: Array<{ align: Align; label: string; icon: ReactNode }> = [
  { align: 'left', label: 'Align left', icon: <AlignStartVertical className="h-4 w-4" /> },
  { align: 'center', label: 'Align centre', icon: <AlignCenterVertical className="h-4 w-4" /> },
  { align: 'right', label: 'Align right', icon: <AlignEndVertical className="h-4 w-4" /> },
  { align: 'top', label: 'Align top', icon: <AlignStartHorizontal className="h-4 w-4" /> },
  { align: 'middle', label: 'Align middle', icon: <AlignCenterHorizontal className="h-4 w-4" /> },
  { align: 'bottom', label: 'Align bottom', icon: <AlignEndHorizontal className="h-4 w-4" /> },
];

const TYPE_LABEL: Record<PageElement['type'], string> = { text: 'Text box', image: 'Image', logo: 'Logo', shape: 'Shape', table: 'Table' };

export function Inspector({
  doc,
  page,
  pageIndex,
  selected,
  dispatch,
  readOnly,
  onReplaceImage,
  onCompareAi,
  onRewrite,
  onReveal,
}: {
  doc: PageDoc;
  page: DocPage;
  pageIndex: number;
  selected: PageElement[];
  dispatch: (a: EditorAction) => void;
  readOnly: boolean;
  onReplaceImage: (elementId: string) => void;
  onCompareAi?: (elementId: string) => void;
  /** AI rewrite (server AI); the panel is hidden when absent. */
  onRewrite?: DocumentPersistence['rewrite'];
  /** Canvas AI design-cursor reveal after rewrite apply. */
  onReveal?: (elementId: string) => void;
}) {
  const update = (el: PageElement, key = `inspector:${el.id}`) => dispatch({ type: 'updateElement', id: el.id, element: el, key });
  const patch = (id: string, p: ElementPatch) => dispatch({ type: 'patchElements', patches: { [id]: p }, key: `inspector:${id}` });
  const align = (a: Align) => dispatch({ type: 'patchElements', patches: alignPatches(selected.filter((e) => !e.locked), a, page), key: `align:${Date.now()}` });

  if (!selected.length) {
    return (
      <div>
        <Section title={`Page ${pageIndex + 1}`}>
          <ColorField label="Background" value={page.background ?? '#ffffff'} disabled={readOnly} onChange={(v) => dispatch({ type: 'patchPage', index: pageIndex, patch: { background: v && v.toLowerCase() !== '#ffffff' ? v : undefined } })} />
          <p className="text-[11px] text-[var(--text-muted)]">A4 · {page.w} × {page.h} mm · {page.elements.length} element(s)</p>
        </Section>
        <Section title="Document">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
            <dt className="text-[var(--text-muted)]">Version</dt>
            <dd className="font-medium">{doc.audience === 'client' ? 'Client' : 'Team member'}</dd>
            <dt className="text-[var(--text-muted)]">Language</dt>
            <dd className="font-medium">{doc.language === 'hi' ? 'Hindi' : doc.language === 'hinglish' ? 'Hinglish' : 'English'}</dd>
            <dt className="text-[var(--text-muted)]">Pages</dt>
            <dd className="font-medium">{doc.pages.length}</dd>
          </dl>
        </Section>
        <Section title="Tips">
          <ul className="list-disc space-y-1 pl-4 text-[11px] text-[var(--text-muted)]">
            <li>Double-click a text box to edit its text.</li>
            <li>Drag to move; hold Alt to move without snapping.</li>
            <li>Shift-click or drag on the page to select several.</li>
            <li>Arrow keys nudge 1 mm (Shift: 10 mm).</li>
            <li>Ctrl/⌘ + C, V, D, Z, Y work as usual.</li>
          </ul>
        </Section>
      </div>
    );
  }

  if (selected.length > 1) {
    const allLocked = selected.every((e) => e.locked);
    return (
      <div>
        <Section title={`${selected.length} elements`}>
          <div className="flex flex-wrap gap-1">
            {ALIGN_BUTTONS.map((b) => (
              <IconBtn key={b.align} label={b.label} onClick={() => align(b.align)} disabled={readOnly}>
                {b.icon}
              </IconBtn>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            <IconBtn label={allLocked ? 'Unlock' : 'Lock'} onClick={() => dispatch({ type: 'toggleLock' })} disabled={readOnly} active={allLocked}>
              {allLocked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
            </IconBtn>
            <IconBtn label="Duplicate" onClick={() => dispatch({ type: 'duplicateSelected' })} disabled={readOnly}>
              <Copy className="h-4 w-4" />
            </IconBtn>
            <IconBtn label="Delete" onClick={() => dispatch({ type: 'deleteSelected' })} disabled={readOnly} danger>
              <Trash2 className="h-4 w-4" />
            </IconBtn>
          </div>
        </Section>
      </div>
    );
  }

  const el = selected[0]!;
  const locked = readOnly || !!el.locked;

  return (
    <div>
      <Section title={TYPE_LABEL[el.type]}>
        <div className="flex flex-wrap gap-1">
          <IconBtn label={el.locked ? 'Unlock (AI and layout can change it again)' : 'Lock (AI updates and moving are blocked)'} onClick={() => dispatch({ type: 'toggleLock' })} disabled={readOnly} active={el.locked}>
            {el.locked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
          </IconBtn>
          <IconBtn label={el.hidden ? 'Show in PDF' : 'Hide from PDF'} onClick={() => update({ ...el, hidden: el.hidden ? undefined : true } as PageElement)} disabled={locked} active={el.hidden}>
            {el.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </IconBtn>
          <IconBtn label="Duplicate" onClick={() => dispatch({ type: 'duplicateSelected' })} disabled={readOnly}>
            <Copy className="h-4 w-4" />
          </IconBtn>
          <IconBtn label="Bring to front" onClick={() => dispatch({ type: 'zOrder', dir: 'front' })} disabled={readOnly}>
            <ArrowUpToLine className="h-4 w-4" />
          </IconBtn>
          <IconBtn label="Bring forward" onClick={() => dispatch({ type: 'zOrder', dir: 'forward' })} disabled={readOnly}>
            <ArrowUp className="h-4 w-4" />
          </IconBtn>
          <IconBtn label="Send backward" onClick={() => dispatch({ type: 'zOrder', dir: 'backward' })} disabled={readOnly}>
            <ArrowDown className="h-4 w-4" />
          </IconBtn>
          <IconBtn label="Send to back" onClick={() => dispatch({ type: 'zOrder', dir: 'back' })} disabled={readOnly}>
            <ArrowDownToLine className="h-4 w-4" />
          </IconBtn>
          <IconBtn label="Delete" onClick={() => dispatch({ type: 'deleteSelected' })} disabled={locked} danger>
            <Trash2 className="h-4 w-4" />
          </IconBtn>
        </div>
      </Section>

      {(el.source === 'ai' || el.pendingAi) && (
        <Section title="AI content">
          {el.pendingAi ? (
            <div className="space-y-2 rounded-lg border border-[#2563eb]/30 bg-[#2563eb]/5 p-2.5">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#2563eb]">
                <Sparkles className="h-3.5 w-3.5" /> AI has an update
              </div>
              <p className="max-h-32 overflow-y-auto text-[11px] whitespace-pre-wrap text-[var(--text-primary)]">{el.pendingAi.text}</p>
              <div className="flex gap-1.5">
                <Button size="sm" variant="solid" disabled={locked} onClick={() => dispatch({ type: 'acceptAi', id: el.id })} title="Replace your text with the new AI version">
                  Accept
                </Button>
                <Button size="sm" variant="outline" disabled={locked} onClick={() => dispatch({ type: 'mergeAi', id: el.id })} title="Keep your text and add the new AI items">
                  Merge
                </Button>
                <Button size="sm" variant="ghost" disabled={locked} onClick={() => dispatch({ type: 'dismissAi', id: el.id })} title="Keep your text">
                  Dismiss
                </Button>
              </div>
              {onCompareAi && (
                <button type="button" className="text-[11px] font-medium text-[#2563eb] underline" onClick={() => onCompareAi(el.id)}>
                  Compare side by side
                </button>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-[var(--text-muted)]">
              {el.locked
                ? 'Locked: future AI updates will never change this box.'
                : el.userEdited
                  ? 'You edited this AI text. New AI content will be offered for review, never applied over your text.'
                  : 'Written by AI and not edited. It will update automatically when new meetings bring new content.'}
            </p>
          )}
        </Section>
      )}

      {el.type === 'text' && onRewrite && !locked && (
        <Section title="AI rewrite">
          <RewritePanel key={el.id} el={el} language={doc.language} rewrite={onRewrite} dispatch={dispatch} onReveal={onReveal} />
        </Section>
      )}
      <Section title="Position & size (mm)">
        <div className="grid grid-cols-2 gap-2">
          <NumField label="X" value={el.x} disabled={locked} onChange={(v) => patch(el.id, { x: v })} />
          <NumField label="Y" value={el.y} disabled={locked} onChange={(v) => patch(el.id, { y: v })} />
          <NumField label="Width" value={el.w} min={1} disabled={locked} onChange={(v) => patch(el.id, { w: v })} />
          <NumField label="Height" value={el.h} min={0.2} step={0.5} disabled={locked} onChange={(v) => patch(el.id, { h: v })} />
          <NumField label="Rotation °" value={el.rotation ?? 0} min={-180} max={180} disabled={locked} onChange={(v) => patch(el.id, { rotation: Math.max(-180, Math.min(180, v)) })} />
          <NumField label="Opacity %" value={Math.round((el.opacity ?? 1) * 100)} min={0} max={100} step={5} disabled={locked} onChange={(v) => patch(el.id, { opacity: Math.max(0, Math.min(100, v)) / 100 })} />
        </div>
        <div className="flex flex-wrap gap-1 pt-1">
          {ALIGN_BUTTONS.map((b) => (
            <IconBtn key={b.align} label={`${b.label} to page`} onClick={() => align(b.align)} disabled={locked}>
              {b.icon}
            </IconBtn>
          ))}
        </div>
      </Section>

      {el.type === 'text' && <TextProps el={el} disabled={locked} update={update} />}
      {el.type === 'shape' && (
        <Section title="Shape">
          {el.shape !== 'line' && <ColorField label="Fill" value={el.fill} allowNone disabled={locked} onChange={(v) => update({ ...el, fill: v })} />}
          <ColorField label={el.shape === 'line' ? 'Colour' : 'Border'} value={el.stroke} allowNone={el.shape !== 'line'} disabled={locked} onChange={(v) => update({ ...el, stroke: v })} />
          <div className="grid grid-cols-2 gap-2">
            <NumField label={el.shape === 'line' ? 'Thickness' : 'Border width'} value={el.shape === 'line' ? el.h : (el.strokeWidth ?? 0)} step={0.1} min={0} disabled={locked} onChange={(v) => (el.shape === 'line' ? update({ ...el, h: Math.max(0.2, v), strokeWidth: Math.max(0.2, v) }) : update({ ...el, strokeWidth: Math.max(0, v) }))} />
            {el.shape === 'rect' && <NumField label="Corner radius" value={el.radius ?? 0} step={0.5} min={0} disabled={locked} onChange={(v) => update({ ...el, radius: Math.max(0, v) || undefined })} />}
          </div>
        </Section>
      )}
      {el.type === 'image' && (
        <Section title="Image">
          <label className="block text-[11px] text-[var(--text-muted)]">
            Fit
            <select className={cn(inputCls, 'mt-0.5')} value={el.fit} disabled={locked} onChange={(e) => update({ ...el, fit: e.target.value as typeof el.fit })}>
              <option value="contain">Fit inside</option>
              <option value="cover">Fill and crop</option>
              <option value="fill">Stretch</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <NumField label="Corner radius" value={el.radius ?? 0} step={0.5} min={0} disabled={locked} onChange={(v) => update({ ...el, radius: Math.max(0, v) || undefined })} />
          </div>
          <label className="block text-[11px] text-[var(--text-muted)]">
            Description (alt text)
            <input className={cn(inputCls, 'mt-0.5')} value={el.alt ?? ''} disabled={locked} onChange={(e) => update({ ...el, alt: e.target.value })} />
          </label>
          <Button size="sm" variant="outline" disabled={locked} onClick={() => onReplaceImage(el.id)}>
            <ImageUp className="h-3.5 w-3.5" /> Replace image
          </Button>
        </Section>
      )}
      {el.type === 'logo' && (
        <Section title="Logo">
          <p className="text-[11px] text-[var(--text-muted)]">Shows the organisation logo from the document theme.</p>
        </Section>
      )}
      {el.type === 'table' && <TableProps el={el} disabled={locked} update={update} />}
    </div>
  );
}

function TextProps({ el, disabled, update }: { el: TextElement; disabled: boolean; update: (el: PageElement, key?: string) => void }) {
  const style = (p: Partial<TextElement['style']>) => update({ ...el, style: { ...el.style, ...p } });
  return (
    <Section title="Text box">
      <div className="grid grid-cols-2 gap-2">
        <NumField label="Font size (pt)" value={el.style.fontSize} min={4} max={120} step={0.5} disabled={disabled} onChange={(v) => style({ fontSize: Math.max(4, Math.min(120, v)) })} />
        <NumField label="Line height" value={el.style.lineHeight} min={0.8} max={3} step={0.05} disabled={disabled} onChange={(v) => style({ lineHeight: Math.max(0.8, Math.min(3, v)) })} />
      </div>
      <ColorField label="Text colour" value={el.style.color} disabled={disabled} onChange={(v) => v && style({ color: v })} />
      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span>Alignment</span>
        <div className="flex gap-0.5">
          {(['left', 'center', 'right', 'justify'] as const).map((a) => (
            <button key={a} type="button" disabled={disabled} onClick={() => style({ align: a })} className={cn('rounded-md px-1.5 py-1 text-[10px] capitalize', el.style.align === a ? 'bg-[#2563eb]/10 text-[#2563eb]' : 'hover:bg-[var(--bg-elevated)]')}>
              {a === 'center' ? 'Centre' : a}
            </button>
          ))}
        </div>
      </div>
      <label className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span>Bold box text</span>
        <input type="checkbox" disabled={disabled} checked={el.style.fontWeight === 700} onChange={(e) => style({ fontWeight: e.target.checked ? 700 : 400 })} />
      </label>
      <label className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span>Grow with text</span>
        <input type="checkbox" disabled={disabled} checked={!!el.autoGrow} onChange={(e) => update({ ...el, autoGrow: e.target.checked || undefined })} />
      </label>
      <p className="text-[11px] text-[var(--text-muted)]">Double-click the box to edit text; select words to make them bold, coloured or a different size.</p>
    </Section>
  );
}

function TableProps({ el, disabled, update }: { el: TableElement; disabled: boolean; update: (el: PageElement, key?: string) => void }) {
  const cols = el.columns.length;
  const setCell = (r: number, c: number, text: string) =>
    update(
      {
        ...el,
        rows: el.rows.map((row, ri) => (ri !== r ? row : { ...row, cells: el.columns.map((_, ci) => (ci === c ? { runs: [{ text }] } : (row.cells[ci] ?? { runs: [{ text: '' }] }))) })),
      },
      `table:${el.id}:${r}:${c}`,
    );
  const cellText = (r: number, c: number) => (el.rows[r]?.cells[c]?.runs ?? []).map((x) => x.text).join('');
  const addRow = () => update({ ...el, rows: [...el.rows, { id: newId('row'), cells: el.columns.map(() => ({ runs: [{ text: '' }] })) }], h: el.h + 8 });
  const removeRow = () => el.rows.length > 1 && update({ ...el, rows: el.rows.slice(0, -1), h: Math.max(8, el.h - 8) });
  const addCol = () => cols < 20 && update({ ...el, columns: [...el.columns, 1], rows: el.rows.map((row) => ({ ...row, cells: [...row.cells, { runs: [{ text: '' }] }] })) });
  const removeCol = () => cols > 1 && update({ ...el, columns: el.columns.slice(0, -1), rows: el.rows.map((row) => ({ ...row, cells: row.cells.slice(0, cols - 1) })) });
  return (
    <Section title="Table">
      <div className="flex flex-wrap items-center gap-1 text-[11px] text-[var(--text-muted)]">
        <span className="mr-1">Rows</span>
        <IconBtn label="Remove last row" onClick={removeRow} disabled={disabled || el.rows.length <= 1}>
          <Minus className="h-3.5 w-3.5" />
        </IconBtn>
        <span className="w-5 text-center font-medium text-[var(--text-primary)]">{el.rows.length}</span>
        <IconBtn label="Add row" onClick={addRow} disabled={disabled}>
          <Plus className="h-3.5 w-3.5" />
        </IconBtn>
        <span className="mr-1 ml-3">Columns</span>
        <IconBtn label="Remove last column" onClick={removeCol} disabled={disabled || cols <= 1}>
          <Minus className="h-3.5 w-3.5" />
        </IconBtn>
        <span className="w-5 text-center font-medium text-[var(--text-primary)]">{cols}</span>
        <IconBtn label="Add column" onClick={addCol} disabled={disabled || cols >= 20}>
          <Plus className="h-3.5 w-3.5" />
        </IconBtn>
      </div>
      <div className="max-h-72 overflow-auto rounded-lg border border-[var(--border-subtle)]">
        <table className="w-full border-collapse text-[11px]">
          <tbody>
            {el.rows.map((row, r) => (
              <tr key={row.id}>
                {el.columns.map((_, c) => (
                  <td key={c} className="border border-[var(--border-subtle)] p-0">
                    <input
                      aria-label={`Row ${r + 1}, column ${c + 1}`}
                      className={cn('w-full min-w-16 bg-transparent px-1.5 py-1 outline-none focus:bg-[#2563eb]/5', r === 0 && el.headerRow && 'font-semibold')}
                      value={cellText(r, c)}
                      disabled={disabled}
                      onChange={(e) => setCell(r, c, e.target.value)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <label className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span>Header row</span>
        <input type="checkbox" disabled={disabled} checked={el.headerRow} onChange={(e) => update({ ...el, headerRow: e.target.checked })} />
      </label>
      <ColorField label="Header fill" value={el.headerFill} allowNone disabled={disabled} onChange={(v) => update({ ...el, headerFill: v })} />
      <ColorField label="Borders" value={el.borderColor} disabled={disabled} onChange={(v) => v && update({ ...el, borderColor: v })} />
      <NumField label="Font size (pt)" value={el.style.fontSize} min={5} max={40} step={0.5} disabled={disabled} onChange={(v) => update({ ...el, style: { ...el.style, fontSize: Math.max(5, Math.min(40, v)) } })} />
    </Section>
  );
}
