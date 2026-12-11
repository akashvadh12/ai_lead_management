'use client';

import { LayoutTemplate, Loader2, Star, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import type { DocumentLibrary } from '@/lib/pdfdoc/editor/library';
import { newId } from '@/lib/pdfdoc/editor/state';
import { applyTemplate, BUILT_IN_TEMPLATES, startFromTemplate, type TemplateSummary } from '@/lib/pdfdoc/templates';
import type { PageDoc } from '@/lib/pdfdoc/types';
import { cn } from '@/lib/utils';

const selectCls = 'h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-sm';
const audienceText = (a: TemplateSummary['audience']) => (a === 'client' ? 'Client' : a === 'team' ? 'Team' : 'Client & team');

/**
 * Templates: save this document as a template, apply a template's look (theme, logo, header &
 * footer, cover) to this document, or start this document over from a template.
 */
export function TemplatesDialog({
  open,
  onClose,
  library,
  doc,
  orgName,
  readOnly,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  library: DocumentLibrary;
  doc: PageDoc;
  orgName?: string;
  readOnly: boolean;
  /** Applies the new document as one undoable step. */
  onChange: (next: PageDoc, message: string) => void;
}) {
  const [list, setList] = useState<{ items: TemplateSummary[]; builtIn: TemplateSummary[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [audience, setAudience] = useState<'' | 'client' | 'team'>('');
  const [isDefault, setIsDefault] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setList(await library.listTemplates());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the templates.');
    }
  }, [library]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    library
      .listTemplates()
      .then((l) => !cancelled && setList(l))
      .catch((err: unknown) => !cancelled && setError(err instanceof Error ? err.message : 'Could not load the templates.'));
    return () => {
      cancelled = true;
    };
  }, [open, library]);

  async function templateDoc(t: TemplateSummary): Promise<Pick<PageDoc, 'theme' | 'pages'>> {
    const built = BUILT_IN_TEMPLATES.find((b) => b.id === t.id);
    if (built) return built.build({ theme: doc.theme, language: doc.language, title: doc.title, orgName, date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) }, newId);
    return (await library.getTemplate(t.id)).content;
  }

  async function use(t: TemplateSummary, mode: 'apply' | 'start') {
    setBusy(`${mode}:${t.id}`);
    setError(null);
    try {
      const tpl = await templateDoc(t);
      if (mode === 'apply') onChange(applyTemplate(doc, tpl, newId), `Applied the “${t.name}” template.`);
      else onChange(startFromTemplate(doc, tpl, newId), `Started over from the “${t.name}” template. Undo (Ctrl+Z) to go back.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not use this template.');
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    setBusy('save');
    setError(null);
    try {
      const t = await library.saveTemplate({ name: name.trim(), description: description.trim() || undefined, audience: audience || null, isDefault }, doc);
      setNotice(`Saved “${t.name}” as a template.`);
      setName('');
      setDescription('');
      setIsDefault(false);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the template.');
    } finally {
      setBusy(null);
    }
  }

  async function act(fn: () => Promise<unknown>, key: string) {
    setBusy(key);
    try {
      await fn();
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  }

  const row = (t: TemplateSummary) => (
    <li key={t.id} className="rounded-xl border border-[var(--border-subtle)] p-3" data-testid="template-row">
      <div className="flex items-start gap-2">
        <LayoutTemplate className="mt-0.5 h-4 w-4 shrink-0 text-[#2563eb]" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[13px] font-semibold">{t.name}</span>
            {t.builtIn && <span className="rounded bg-[var(--bg-elevated)] px-1.5 text-[10px] text-[var(--text-muted)]">Built-in</span>}
            {!t.builtIn && <span className="rounded bg-[var(--bg-elevated)] px-1.5 text-[10px] text-[var(--text-muted)]">{audienceText(t.audience)}</span>}
            {t.isDefault && <span className="rounded bg-amber-500/15 px-1.5 text-[10px] font-semibold text-amber-700">Default for new documents</span>}
          </div>
          {t.description && <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{t.description}</p>}
          {!t.builtIn && t.createdBy && <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">By {t.createdBy}{t.pageCount ? ` · ${t.pageCount} page(s)` : ''}</p>}
        </div>
      </div>
      {!readOnly && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Button size="sm" variant="default" disabled={!!busy} onClick={() => void use(t, 'apply')} title="Use this template's colours, font, logo, header & footer and cover; keep the content">
            {busy === `apply:${t.id}` && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Apply look
          </Button>
          <Button size="sm" variant="outline" disabled={!!busy} onClick={() => void use(t, 'start')} title="Replace this document's pages with the template">
            Start from template
          </Button>
          {!t.builtIn && (
            <>
              <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => void act(() => library.updateTemplate(t.id, { isDefault: !t.isDefault }), `def:${t.id}`)}>
                <Star className={cn('h-3.5 w-3.5', t.isDefault && 'fill-amber-500 text-amber-500')} /> {t.isDefault ? 'Not default' : 'Make default'}
              </Button>
              <Button size="sm" variant="ghost" disabled={!!busy} className="text-red-600" onClick={() => void act(() => library.deleteTemplate(t.id), `del:${t.id}`)} aria-label={`Delete ${t.name}`}>
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </>
          )}
        </div>
      )}
    </li>
  );

  return (
    <Modal open={open} onClose={onClose} title="Templates" subtitle="Reuse a look and layout across documents" maxWidth="max-w-2xl">
      <div className="space-y-4" data-testid="templates-dialog">
        {error && <div className="rounded-lg bg-red-500/10 px-3 py-2 text-[12px] text-red-600">{error}</div>}
        {notice && <div className="rounded-lg bg-emerald-500/10 px-3 py-2 text-[12px] text-emerald-700">{notice}</div>}
        {!readOnly && (
          <section className="space-y-2 rounded-xl bg-[var(--bg-elevated)] p-3">
            <h3 className="text-[12px] font-semibold">Save this document as a template</h3>
            <div className="grid grid-cols-2 gap-2">
              <Input aria-label="Template name" placeholder="Name, e.g. Client proposal" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
              <select aria-label="Template audience" className={selectCls} value={audience} onChange={(e) => setAudience(e.target.value as typeof audience)}>
                <option value="">Client & team</option>
                <option value="client">Client version</option>
                <option value="team">Team version</option>
              </select>
            </div>
            <Input aria-label="Template description" placeholder="Description (optional)" value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} />
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-[12px]">
                <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} /> New documents start with this look
              </label>
              <Button size="sm" variant="default" disabled={!name.trim() || busy === 'save'} onClick={() => void save()}>
                {busy === 'save' && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save template
              </Button>
            </div>
          </section>
        )}
        {!list && !error && (
          <div className="flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading templates…
          </div>
        )}
        {list && (
          <>
            <section className="space-y-2">
              <h3 className="text-[12px] font-semibold text-[var(--text-muted)]">Your organisation</h3>
              {list.items.length ? <ul className="space-y-2">{list.items.map(row)}</ul> : <p className="text-[12px] text-[var(--text-muted)]">No saved templates yet.</p>}
            </section>
            <section className="space-y-2">
              <h3 className="text-[12px] font-semibold text-[var(--text-muted)]">Built-in</h3>
              <ul className="space-y-2">{list.builtIn.map(row)}</ul>
            </section>
          </>
        )}
      </div>
    </Modal>
  );
}
