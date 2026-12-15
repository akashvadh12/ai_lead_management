'use client';

import { BadgeCheck, Check, Clock, Copy, Link2, Loader2, Mail, Send, ShieldAlert, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { apiDelete, apiGet, apiPost } from '@/lib/api/client';
import { shareOrCopyLink } from '@/lib/pdfdoc/editor/embed';
import { cn } from '@/lib/utils';

export type ApprovalStatus = 'not_required' | 'draft' | 'pending_approval' | 'approved';

export interface ShareLinkView {
  id: string;
  tokenPrefix: string;
  label: string | null;
  recipientEmail: string | null;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  status: 'active' | 'expired' | 'revoked';
  viewCount: number;
  firstViewedAt: string | null;
  lastViewedAt: string | null;
}

export interface SharingState {
  approval: { required: boolean; status: ApprovalStatus; stale: boolean; approvedAt: string | null; canSend: boolean };
  links: ShareLinkView[];
  canShare: boolean;
  canApprove: boolean;
  canRequestApproval: boolean;
  emailConfigured: boolean;
}

const base = (orgId: string, docId: string) => `/organizations/${encodeURIComponent(orgId)}/documents/${encodeURIComponent(docId)}`;
const fmt = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Sharing / approval state of a document; reloads when [revision] changes (edits clear approval). */
export function useDocumentSharing(target: { orgId: string; docId: string } | undefined, revision: number) {
  const [state, setState] = useState<SharingState | null>(null);
  const [key, setKey] = useState(0);
  const refresh = useCallback(() => setKey((k) => k + 1), []);
  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    apiGet<SharingState>(`${base(target.orgId, target.docId)}/share-links`, { fresh: true })
      .then((s) => !cancelled && setState(s))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [target, revision, key]);
  const act = useCallback(
    async (action: 'request' | 'approve' | 'reset') => {
      if (!target) return;
      await apiPost(`${base(target.orgId, target.docId)}/approval`, { action });
      refresh();
    },
    [target, refresh],
  );
  return { state, refresh, act };
}

const APPROVAL_LABEL: Record<ApprovalStatus, string> = { not_required: '', draft: 'Needs approval', pending_approval: 'Approval requested', approved: 'Approved' };

/** Header badge plus the Request approval / Approve action for client documents. */
export function ApprovalControls({ sharing, saving, compact }: { sharing: ReturnType<typeof useDocumentSharing>; saving: boolean; compact?: boolean }) {
  const s = sharing.state;
  const [busy, setBusy] = useState(false);
  if (!s?.approval.required) return null;
  const { status, stale } = s.approval;
  const run = async (action: 'request' | 'approve') => {
    setBusy(true);
    try {
      await sharing.act(action);
    } finally {
      setBusy(false);
    }
  };
  const tone = status === 'approved' ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400' : status === 'pending_approval' ? 'bg-amber-500/12 text-amber-700 dark:text-amber-400' : 'bg-slate-500/12 text-[var(--text-muted)]';
  return (
    <span className="inline-flex shrink-0 items-center gap-1" data-testid="approval-controls">
      <span className={cn('inline-flex h-6 items-center gap-1 rounded-full px-2 text-[11px] font-medium', tone)} title={stale ? 'Edited after approval: approve again before sending.' : undefined}>
        {status === 'approved' ? <BadgeCheck className="h-3.5 w-3.5" /> : status === 'pending_approval' ? <Clock className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
        {!compact && (stale && status !== 'approved' ? 'Edited · re-approve' : APPROVAL_LABEL[status])}
      </span>
      {status !== 'approved' && s.canApprove && (
        <Button size="sm" variant="outline" disabled={busy || saving} onClick={() => void run('approve')} title="Approve this revision for sending to the client">
          Approve
        </Button>
      )}
      {status === 'draft' && !s.canApprove && s.canRequestApproval && (
        <Button size="sm" variant="outline" disabled={busy || saving} onClick={() => void run('request')}>
          Request approval
        </Button>
      )}
    </span>
  );
}

function viewedText(l: ShareLinkView) {
  if (!l.viewCount) return 'Not viewed yet';
  return `Viewed ${l.viewCount} time${l.viewCount === 1 ? '' : 's'}${l.lastViewedAt ? ` · last ${fmt(l.lastViewedAt)}` : ''}`;
}

/** Share dialog: read-only links (expiry, copy, viewed status, revoke) and Send by email. */
export function ShareDialog({
  open,
  onClose,
  target,
  title,
  sharing,
  flush,
  hasTranscript = false,
}: {
  open: boolean;
  onClose: () => void;
  target: { orgId: string; docId: string };
  title: string;
  sharing: ReturnType<typeof useDocumentSharing>;
  /** Saves pending edits first so the link / email shows the latest version. */
  flush: () => Promise<unknown>;
  /** The document has a transcript: offer to attach it to the emailed PDF (links never show it). */
  hasTranscript?: boolean;
}) {
  const [tab, setTab] = useState<'link' | 'email'>('link');
  const [expiry, setExpiry] = useState<'7' | '14' | '30' | 'never'>('14');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState(title);
  const [message, setMessage] = useState('');
  const [withLink, setWithLink] = useState(true);
  const [withTranscripts, setWithTranscripts] = useState(false);
  const { state, refresh } = sharing;
  const blocked = !!state && !state.approval.canSend;

  useEffect(() => {
    if (open) refresh();
  }, [open, refresh]);

  const fail = (err: unknown) => setError(err instanceof Error ? err.message : 'Something went wrong.');

  async function createLink() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await flush();
      const res = await apiPost<{ link: ShareLinkView; url: string }>(`${base(target.orgId, target.docId)}/share-links`, { expiresInDays: expiry === 'never' ? null : Number(expiry) });
      setCreated({ id: res.link.id, url: res.url });
      setCopied(false);
      // In the mobile app the link goes to the app (clipboard + share sheet); if copying is blocked the URL stays visible.
      setCopied(await shareOrCopyLink(window as never, res.url, title));
      refresh();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    setError(null);
    try {
      await apiDelete(`${base(target.orgId, target.docId)}/share-links/${encodeURIComponent(id)}`);
      if (created?.id === id) setCreated(null);
      refresh();
    } catch (err) {
      fail(err);
    }
  }

  async function send() {
    const recipients = to.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
    if (!recipients.length) return setError('Add at least one email address.');
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await flush();
      const res = await apiPost<{ to: string[]; shareUrl: string | null }>(`${base(target.orgId, target.docId)}/email`, {
        to: recipients,
        subject,
        message,
        includeShareLink: withLink,
        includeTranscripts: hasTranscript && withTranscripts,
        shareExpiresInDays: expiry === 'never' ? null : Number(expiry),
      });
      setNotice(`Sent to ${res.to.join(', ')}${res.shareUrl ? ' with a read-only link' : ''}.`);
      setTo('');
      refresh();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  const links = state?.links ?? [];
  return (
    <Modal open={open} onClose={onClose} title="Share PDF" subtitle={title} maxWidth="max-w-xl">
      <div className="space-y-4" data-testid="share-dialog">
        <div role="tablist" className="inline-flex rounded-xl border border-[var(--border-subtle)] p-0.5 text-[13px]">
          {(
            [
              ['link', 'Read-only link', <Link2 key="l" className="h-4 w-4" />],
              ['email', 'Send by email', <Mail key="m" className="h-4 w-4" />],
            ] as const
          ).map(([k, label, icon]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg px-3', tab === k ? 'bg-[#2563eb] text-white' : 'hover:bg-[var(--bg-elevated)]')}>
              {icon} {label}
            </button>
          ))}
        </div>

        {!state ? (
          <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </div>
        ) : !state.canShare ? (
          <p className="text-sm text-[var(--text-muted)]">Your role cannot share or email documents.</p>
        ) : (
          <>
            {blocked && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-[12px] text-amber-800 dark:text-amber-300" data-testid="share-approval-required">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  This client document must be approved before it can be shared or emailed{state.approval.stale ? ' (it was edited after the last approval)' : ''}. Use “{state.canApprove ? 'Approve' : 'Request approval'}” in the editor header.
                </span>
              </div>
            )}
            <label className="flex items-center gap-2 text-[13px]">
              <span className="font-medium">Link expires</span>
              <select aria-label="Link expiry" className="h-8 rounded-lg border border-[var(--border-strong)] bg-transparent px-2 text-[13px]" value={expiry} onChange={(e) => setExpiry(e.target.value as typeof expiry)}>
                <option value="7">in 7 days</option>
                <option value="14">in 14 days</option>
                <option value="30">in 30 days</option>
                <option value="never">never</option>
              </select>
            </label>

            {tab === 'link' ? (
              <div className="space-y-3">
                <Button variant="default" disabled={busy || blocked} onClick={() => void createLink()} data-testid="share-create-link">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />} Create link
                </Button>
                {created && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#2563eb]/30 bg-[#2563eb]/5 p-2">
                    <input readOnly aria-label="Share link" value={created.url} className="min-w-0 flex-1 bg-transparent px-1 text-[12px] outline-none" onFocus={(e) => e.currentTarget.select()} />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void shareOrCopyLink(window as never, created.url, title).then(setCopied);
                      }}
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? 'Copied' : 'Copy'}
                    </Button>
                  </div>
                )}
                {created && <p className="text-[11px] text-[var(--text-muted)]">Copy the link now: for security it is shown only once.</p>}
                <ul className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)]" aria-label="Share links">
                  {links.length === 0 && <li className="p-3 text-[12px] text-[var(--text-muted)]">No links yet.</li>}
                  {links.map((l) => (
                    <li key={l.id} className="flex items-center gap-2 p-2.5 text-[12px]" data-testid="share-link-row">
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">
                          …/share/{l.tokenPrefix}…{l.recipientEmail ? ` · ${l.recipientEmail}` : ''}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {l.status === 'revoked' ? 'Revoked' : l.status === 'expired' ? 'Expired' : l.expiresAt ? `Expires ${fmtDay(l.expiresAt)}` : 'Never expires'} · {viewedText(l)}
                        </div>
                      </div>
                      {l.status === 'active' && (
                        <button type="button" onClick={() => void revoke(l.id)} className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-red-600 hover:bg-red-500/10" aria-label="Revoke link">
                          <Trash2 className="h-3.5 w-3.5" /> Revoke
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="space-y-3">
                {!state.emailConfigured && <p className="text-[12px] text-amber-700 dark:text-amber-400">Email is not set up on this server (RESEND_API_KEY and EMAIL_FROM).</p>}
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium">To</span>
                  <Input aria-label="Recipients" placeholder="client@example.com, another@example.com" value={to} onChange={(e) => setTo(e.target.value)} />
                </label>
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium">Subject</span>
                  <Input aria-label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
                </label>
                <label className="block space-y-1">
                  <span className="text-[12px] font-medium">Message (optional)</span>
                  <textarea aria-label="Message" rows={4} className="w-full rounded-xl border border-[var(--border-strong)] bg-transparent p-2 text-[13px]" value={message} onChange={(e) => setMessage(e.target.value)} />
                </label>
                <label className="flex items-center gap-2 text-[12px]">
                  <input type="checkbox" checked={withLink} onChange={(e) => setWithLink(e.target.checked)} /> Also include a read-only link
                </label>
                {hasTranscript && (
                  <label className="flex items-center gap-2 text-[12px]">
                    <input type="checkbox" checked={withTranscripts} onChange={(e) => setWithTranscripts(e.target.checked)} data-testid="share-include-transcripts" /> Include transcripts in the PDF
                  </label>
                )}
                <Button variant="default" disabled={busy || blocked || !state.emailConfigured || !subject.trim()} onClick={() => void send()} data-testid="share-send-email">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send PDF
                </Button>
                <p className="text-[11px] text-[var(--text-muted)]">The PDF is generated on the server and attached as “{title || 'document'}.pdf”.</p>
              </div>
            )}
          </>
        )}
        {error && <p className="text-[12px] text-red-600">{error}</p>}
        {notice && <p className="text-[12px] text-emerald-700 dark:text-emerald-400">{notice}</p>}
      </div>
    </Modal>
  );
}
