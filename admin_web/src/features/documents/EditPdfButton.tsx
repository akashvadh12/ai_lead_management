'use client';

import { ChevronDown, Loader2, PenLine, UserRound, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { useOrg } from '@/features/organizations/useOrg';
import type { DocAudience } from '@/lib/pdfdoc/types';

const OPTIONS: Array<{ audience: DocAudience; label: string; hint: string; icon: typeof Users }> = [
  { audience: 'client', label: 'Client version', hint: 'Only what is meant for the client', icon: UserRound },
  { audience: 'team', label: 'Team member version', hint: 'Everything, incl. risks, budget and transcript', icon: Users },
];

/**
 * "Edit PDF" with a Client / Team member choice. [open] returns the saved document id (it is
 * created from today's PDF content the first time) and the editor opens on it.
 */
export function EditPdfButton({
  orgId,
  open,
  disabled,
  disabledReason,
}: {
  orgId: string;
  open: (audience: DocAudience) => Promise<string>;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const { can } = useOrg();
  const router = useRouter();
  const { toast } = useToast();
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState<DocAudience | null>(null);

  if (!can('documents.edit')) return null;

  async function choose(audience: DocAudience) {
    setMenu(false);
    setBusy(audience);
    try {
      const id = await open(audience);
      router.push(`/documents/${encodeURIComponent(id)}?org=${encodeURIComponent(orgId)}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not open the PDF editor.', 'error');
      setBusy(null);
    }
  }

  return (
    <div className="relative">
      <Button
        size="sm"
        variant="outline"
        onClick={() => setMenu((v) => !v)}
        disabled={disabled || busy !== null}
        title={disabled ? disabledReason : 'Edit the PDF before printing or sending (saved for next time)'}
        aria-haspopup="menu"
        aria-expanded={menu}
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PenLine className="h-3.5 w-3.5" />}
        {busy ? 'Opening…' : 'Edit PDF'}
        <ChevronDown className="h-3 w-3 opacity-60" />
      </Button>
      {menu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} aria-hidden="true" />
          <div role="menu" className="absolute top-full right-0 z-50 mt-1 w-64 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1 shadow-xl">
            {OPTIONS.map((o) => (
              <button
                key={o.audience}
                type="button"
                role="menuitem"
                onClick={() => void choose(o.audience)}
                className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-[var(--bg-elevated)]"
              >
                <o.icon className="mt-0.5 h-4 w-4 text-[#2563eb]" />
                <span>
                  <span className="block text-[13px] font-medium text-[var(--text-primary)]">{o.label}</span>
                  <span className="block text-[11px] text-[var(--text-muted)]">{o.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
