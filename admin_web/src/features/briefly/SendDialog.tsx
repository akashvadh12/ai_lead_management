'use client';

import { Send } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { brieflyApi, type DeliveryResult, type SendInput } from '@/lib/briefly/api';

/** Pick project members and send a plan or analysis (in-app inbox + email when configured). */
export function SendDialog({
  open,
  onClose,
  orgId,
  title,
  defaultUids,
  onSend,
}: {
  open: boolean;
  onClose: () => void;
  orgId: string;
  title: string;
  defaultUids: string[];
  onSend: (input: SendInput) => Promise<DeliveryResult>;
}) {
  const { toast } = useToast();
  const [members, setMembers] = useState<Array<{ userUid: string; name: string; email: string; role: string; status: string }>>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    brieflyApi
      .members(orgId)
      .then((r) => {
        const active = (r.members ?? []).filter((m) => m.status === 'active');
        setMembers(active);
        const defaults = defaultUids.filter((u) => active.some((m) => m.userUid === u));
        setPicked(defaults.length ? defaults : active.map((m) => m.userUid));
      })
      .catch(() => setMembers([]));
  }, [open, orgId, defaultUids]);

  async function submit() {
    setSending(true);
    try {
      const res = await onSend({ recipientUids: picked, message });
      const emailed = res.recipients.filter((r) => r.email === 'sent').length;
      toast(
        `Sent to ${res.recipients.length} member(s)${res.emailProvider === 'none' ? ' (in-app inbox)' : `, ${emailed} by email`}`,
        'success',
      );
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Send failed', 'error');
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle="Members receive it in their Briefly inbox, and by email when an email provider is configured."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={sending || picked.length === 0}>
            <Send className="h-3.5 w-3.5" /> {sending ? 'Sending…' : `Send to ${picked.length}`}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="max-h-64 space-y-1 overflow-y-auto">
          {members.map((m) => (
            <label key={m.userUid} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-[var(--bg-elevated)]">
              <input
                type="checkbox"
                className="h-4 w-4 accent-black"
                checked={picked.includes(m.userUid)}
                onChange={(e) =>
                  setPicked((p) => (e.target.checked ? [...p, m.userUid] : p.filter((x) => x !== m.userUid)))
                }
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{m.name}</span>
                <span className="block truncate text-xs text-[var(--text-muted)]">{m.email}</span>
              </span>
              <span className="text-xs text-[var(--text-muted)] capitalize">{m.role}</span>
            </label>
          ))}
          {!members.length && <div className="py-4 text-center text-sm text-[var(--text-muted)]">Loading members…</div>}
        </div>
        <Textarea placeholder="Optional message" value={message} onChange={(e) => setMessage(e.target.value)} />
      </div>
    </Modal>
  );
}
