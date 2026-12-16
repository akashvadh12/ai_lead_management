'use client';

import { Bot, Check, FileText, LoaderCircle, MessageCircle, Sparkles, Undo2, Wand2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PromptInput } from '@/components/ui/ai-chat-input';
import StreamingText from '@/components/ui/streaming-text';
import { apiRequest } from '@/lib/api/client';
import type { AiEditResult, AiOp } from '@/lib/pdfdoc/ai-edit';
import { newId, type EditorAction } from '@/lib/pdfdoc/editor/state';
import type { SaveSnapshot } from '@/lib/pdfdoc/editor/autosave';
import type { PageDoc, TextBlock } from '@/lib/pdfdoc/types';
import { cn } from '@/lib/utils';

type Proposal = { elementId: string; replacement: string; rationale: string };
type Turn = { id: string; role: 'user' | 'assistant'; text: string; edits?: Proposal[]; followUps?: string[]; result?: Pick<AiEditResult, 'applied' | 'skipped' | 'changed'> };
type Mode = 'edit' | 'ask';

const EDIT_STARTERS = ['Make this document more concise', 'Translate everything to Hindi', 'Make the headings dark green and bigger', 'Add a pricing table on a new last page'];

export function DocumentAssistantPanel({
  doc, orgId, docId, save, readOnly, dispatch, selection, pageNumber, onApplyAi, canUndo, onClose,
}: {
  doc: PageDoc;
  orgId?: string;
  docId: string;
  save: SaveSnapshot;
  readOnly: boolean;
  dispatch: (action: EditorAction) => void;
  selection: string[];
  pageNumber: number;
  /** Applies AI edit operations to the open document as one undo step. */
  onApplyAi: (ops: AiOp[]) => Promise<AiEditResult>;
  canUndo: boolean;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<Mode>('edit');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingMemory, setPendingMemory] = useState<{ prompt: string; summary: string; baseRevision: number; elementId: string; replacement: string } | null>(null);
  const [savingMemory, setSavingMemory] = useState(false);
  const [memorySaved, setMemorySaved] = useState(false);
  const base = useMemo(() => `/api/v1/organizations/${encodeURIComponent(orgId ?? '')}/documents/${encodeURIComponent(docId)}`, [orgId, docId]);
  const appliedTextStillPresent = Boolean(pendingMemory && doc.pages.some((page) => page.elements.some((element) =>
    element.id === pendingMemory.elementId && element.type === 'text' &&
    element.blocks.map((block) => block.runs.map((run) => run.text).join('')).join('\n\n') === pendingMemory.replacement,
  )));
  const savedAfterApply = Boolean(pendingMemory && appliedTextStillPresent && save.status === 'saved' && save.revision > pendingMemory.baseRevision);

  /** Client abort slightly under server maxDuration so the spinner never sticks forever. */
  const assistantSignal = (): AbortSignal | undefined => {
    try {
      return typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(290_000)
        : undefined;
    } catch {
      return undefined;
    }
  };

  /** Edit mode: the AI plans operations, the editor applies them at once (Undo reverts the whole command). */
  const sendEdit = async (message: string) => {
    if (!orgId) {
      setError('Choose an organisation to use the PDF assistant.');
      return;
    }
    setError(null);
    setTurns((current) => [...current, { id: newId('chat'), role: 'user', text: message }]);
    setSending(true);
    try {
      const { data } = await apiRequest<{ summary: string; ops: AiOp[] }>(`${base}/assistant/edit`, {
        method: 'POST',
        json: { message, selection, page: pageNumber },
        signal: assistantSignal(),
      });
      const result = data.ops.length ? await onApplyAi(data.ops) : { applied: [], skipped: [], changed: false, touchedIds: [], focusPageIndex: null };
      setTurns((current) => [...current, { id: newId('chat'), role: 'assistant', text: data.summary, result }]);
    } catch (err) {
      const timedOut = err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError');
      setError(timedOut ? 'The PDF edit took too long. Try a smaller change, then retry.' : err instanceof Error ? err.message : 'The assistant could not edit the PDF.');
    } finally {
      setSending(false);
    }
  };

  const sendMessage = async (message: string) => {
    if (mode === 'edit') return sendEdit(message);
    if (!orgId) {
      setError('Choose an organisation to use the PDF assistant.');
      return;
    }
    setError(null);
    setMemorySaved(false);
    setPendingMemory(null);
    const userTurn: Turn = { id: newId('chat'), role: 'user', text: message };
    setTurns((current) => [...current, userTurn]);
    setSending(true);
    try {
      const { data } = await apiRequest<{ answer: string; edits: Proposal[]; followUps: string[] }>(`${base}/assistant`, {
        method: 'POST',
        json: { message },
        signal: assistantSignal(),
      });
      setTurns((current) => [...current, { id: newId('chat'), role: 'assistant', text: data.answer, edits: data.edits, followUps: data.followUps }]);
    } catch (err) {
      const timedOut = err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError');
      setError(timedOut ? 'The assistant took too long. Please try again with a shorter question.' : err instanceof Error ? err.message : 'The assistant could not respond.');
    } finally {
      setSending(false);
    }
  };

  const applyProposal = (proposal: Proposal, prompt: string) => {
    const element = doc.pages.flatMap((page) => page.elements).find((candidate) => candidate.id === proposal.elementId);
    if (!element || element.type !== 'text' || element.locked) {
      setError('That text block changed or is locked. Ask the assistant to review the current PDF again.');
      return;
    }
    const normalizedReplacement = proposal.replacement.split(/\n{2,}/).map((paragraph) => paragraph.trim()).filter(Boolean).join('\n\n');
    const blocks: TextBlock[] = normalizedReplacement.split(/\n{2,}/).map((paragraph, index): TextBlock => {
      const old = element.blocks[index] ?? element.blocks[0];
      return old
        ? { ...old, id: index === 0 ? old.id : newId('text'), kind: 'paragraph', runs: [{ text: paragraph.trim() }] }
        : { id: newId('text'), kind: 'paragraph', runs: [{ text: paragraph.trim() }] };
    }).filter((block) => block.runs[0]?.text.trim());
    dispatch({ type: 'setTextBlocks', id: element.id, blocks, key: `assistant:${element.id}` });
    setPendingMemory({ prompt, summary: `${proposal.rationale || 'Updated PDF text'} — “${normalizedReplacement.slice(0, 420)}”`, baseRevision: save.revision, elementId: element.id, replacement: normalizedReplacement });
    setMemorySaved(false);
    setError(null);
  };

  const saveMemory = async () => {
    if (!pendingMemory || !savedAfterApply || savingMemory) return;
    setSavingMemory(true);
    setError(null);
    try {
      await apiRequest(`${base}/assistant/memory`, {
        method: 'POST',
        json: { prompt: pendingMemory.prompt, summary: pendingMemory.summary, savedRevision: save.revision },
      });
      setPendingMemory(null);
      setMemorySaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update project memory.');
    } finally {
      setSavingMemory(false);
    }
  };

  const proposals = useMemo(() => {
    const seen = new Set<string>();
    return turns.flatMap((turn) => (turn.role === 'assistant' ? (turn.edits ?? []).map((edit) => ({ ...edit, prompt: turns[turns.indexOf(turn) - 1]?.text ?? '' })) : []))
      .filter((proposal) => {
        const key = `${proposal.elementId}:${proposal.replacement}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [turns]);
  const chatEdits = useMemo(() => new Set(turns.filter((turn) => turn.role === 'assistant').flatMap((turn) => turn.edits?.map((edit) => edit.elementId) ?? [])), [turns]);

  return (
    <section className="flex h-full min-h-0 flex-col" aria-label="PDF assistant">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--border-subtle)] px-3">
        <span className="flex size-7 items-center justify-center rounded-lg bg-[#2563eb]/10 text-[#2563eb]"><Sparkles className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[13px] font-semibold">PDF assistant</h2>
          <p className="text-[10px] text-[var(--text-muted)]">{mode === 'edit' ? 'Tell me what to change · one tap to undo' : 'Project context · edits need your approval'}</p>
        </div>
        <div role="tablist" aria-label="Assistant mode" className="flex rounded-lg bg-[var(--bg-elevated)] p-0.5 text-[10px] font-medium">
          {(['edit', 'ask'] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cn('rounded-md px-2 py-1 capitalize', mode === m ? 'bg-[var(--bg-card)] text-[#2563eb] shadow-sm' : 'text-[var(--text-muted)]')}>{m}</button>
          ))}
        </div>
        <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]" aria-label="Close assistant"><X className="size-4" /></button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {!turns.length ? (
          <div className="pt-5">
            <div className="mb-3 flex size-9 items-center justify-center rounded-xl bg-[#2563eb]/10 text-[#2563eb]"><Bot className="size-5" /></div>
            <h3 className="text-[13px] font-semibold">What would you like to change?</h3>
            <p className="mt-1 text-[11px] leading-5 text-[var(--text-muted)]">{mode === 'edit' ? 'Describe a change in your own words: text, layout, colors, tables, pages. I apply it right away; Undo reverts it. Locked elements are never touched.' : 'I can review this PDF and suggest focused text edits. You stay in control: apply each edit, let it save, then choose whether to add it to project memory.'}</p>
            <div className="mt-4 space-y-2">
              {(mode === 'edit' ? EDIT_STARTERS : ['Make the summary more concise', 'Improve the tone for a client', 'Check this document for unclear wording']).map((prompt) => (
                <button key={prompt} type="button" disabled={readOnly || sending || Boolean(pendingMemory)} onClick={() => void sendMessage(prompt)} className="flex w-full items-center gap-2 rounded-xl border border-[var(--border-subtle)] p-2.5 text-left text-[11px] transition hover:bg-[var(--bg-elevated)] disabled:opacity-50"><MessageCircle className="size-3.5 shrink-0 text-[#2563eb]" />{prompt}</button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {turns.map((turn) => (
              <article key={turn.id} className="min-w-0">
                <p className={cn('mb-1.5 text-[10px] font-semibold uppercase tracking-wide', turn.role === 'user' ? 'text-[var(--text-muted)]' : 'text-[#2563eb]')}>{turn.role === 'user' ? 'You' : 'Assistant'}</p>
                <div className={cn('text-[12px] leading-[1.65]', turn.role === 'user' ? 'rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-[var(--text-primary)]' : 'text-[var(--text-primary)]')}>
                  {turn.role === 'assistant' ? <StreamingText text={turn.text} /> : turn.text}
                </div>
                {turn.result && (
                  <div className="mt-2 rounded-xl border border-[#2563eb]/20 bg-[#2563eb]/[0.035] p-2.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#2563eb]"><Wand2 className="size-3" /> {turn.result.changed ? `${turn.result.applied.length} change${turn.result.applied.length === 1 ? '' : 's'} applied` : 'Nothing changed'}</div>
                    {turn.result.skipped.length > 0 && <p className="mt-1 text-[10px] leading-4 text-[var(--text-muted)]">Skipped: {turn.result.skipped.join('; ')}</p>}
                    {turn.result.changed && turn.id === turns[turns.length - 1]?.id && (
                      <button type="button" disabled={!canUndo} onClick={() => dispatch({ type: 'undo' })} className="mt-2 inline-flex h-7 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-2.5 text-[10px] font-medium hover:bg-[var(--bg-elevated)] disabled:opacity-40"><Undo2 className="size-3" /> Undo</button>
                    )}
                  </div>
                )}
                {turn.edits?.map((edit) => {
                  const current = doc.pages.flatMap((page) => page.elements).find((element) => element.id === edit.elementId);
                  const locked = !current || current.type !== 'text' || current.locked;
                  const alreadyApplied = pendingMemory?.summary.includes(edit.replacement.slice(0, Math.min(20, edit.replacement.length))) && pendingMemory.baseRevision < save.revision;
                  return (
                    <div key={edit.elementId} className="mt-2 rounded-xl border border-[#2563eb]/20 bg-[#2563eb]/[0.035] p-2.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#2563eb]"><FileText className="size-3" /> Proposed PDF edit</div>
                      {edit.rationale && <p className="mt-1 text-[10px] text-[var(--text-muted)]">{edit.rationale}</p>}
                      <p className="mt-1.5 whitespace-pre-wrap text-[11px] leading-5">{edit.replacement}</p>
                      <button type="button" disabled={readOnly || locked || sending || Boolean(pendingMemory)} onClick={() => applyProposal(edit, turns[turns.indexOf(turn) - 1]?.text ?? turn.text)} className="mt-2 inline-flex h-7 items-center gap-1.5 rounded-lg bg-[#2563eb] px-2.5 text-[10px] font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-40">
                        <Check className="size-3" /> {locked ? 'Block unavailable' : alreadyApplied ? 'Applied' : 'Apply edit'}
                      </button>
                    </div>
                  );
                })}
                {!!turn.followUps?.length && turn.followUps.map((followUp) => <button key={followUp} type="button" disabled={sending || readOnly || Boolean(pendingMemory)} onClick={() => void sendMessage(followUp)} className="mr-1 mt-2 rounded-full border border-[var(--border-subtle)] px-2 py-1 text-left text-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] disabled:opacity-50">{followUp}</button>)}
              </article>
            ))}
            {sending && <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]"><LoaderCircle className="size-3.5 animate-spin" /> {mode === 'edit' ? 'Editing your PDF…' : 'Checking document and project context…'}</div>}
          </div>
        )}

        {pendingMemory && (
          <div className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">Edit applied</p>
            <p className="mt-1 text-[10px] leading-4 text-[var(--text-muted)]">{savedAfterApply ? 'This PDF revision is saved. Add a compact summary to this project’s AI memory?' : !appliedTextStillPresent ? 'This text has changed since you applied the suggestion. Save the current PDF text before adding it to memory.' : `Waiting for the editor to save this edit${save.status === 'error' ? ' · save failed, retry from the editor' : '…'}`}</p>
            <button type="button" onClick={() => void saveMemory()} disabled={!savedAfterApply || savingMemory || !orgId} className="mt-2 inline-flex h-7 items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 text-[10px] font-medium text-white hover:bg-emerald-700 disabled:opacity-40">{savingMemory ? <LoaderCircle className="size-3 animate-spin" /> : <Check className="size-3" />} Save this edit to project memory</button>
            <button type="button" onClick={() => setPendingMemory(null)} className="ml-2 mt-2 h-7 rounded-lg px-2 text-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]">Not now</button>
          </div>
        )}
        {memorySaved && <p className="mt-3 flex items-center gap-1.5 text-[10px] text-emerald-700 dark:text-emerald-400"><Check className="size-3.5" /> Saved to project memory for future work.</p>}
        {!!proposals.length && <span className="sr-only">{chatEdits.size} proposed text blocks are available above.</span>}
        {error && <p role="alert" className="mt-3 rounded-lg bg-red-500/10 p-2 text-[11px] text-red-700 dark:text-red-300">{error}</p>}
      </div>
      <footer className="shrink-0 border-t border-[var(--border-subtle)] p-2.5">
        {readOnly ? <p className="px-1 py-2 text-center text-[11px] text-[var(--text-muted)]">View only · editing is disabled</p> : <PromptInput onSubmit={sendMessage} disabled={sending || !orgId || (mode === 'ask' && Boolean(pendingMemory))} />}
        <p className="mt-1.5 text-center text-[9px] leading-4 text-[var(--text-muted)]">AI can make mistakes. Check the result; Undo is always available.</p>
      </footer>
    </section>
  );
}
