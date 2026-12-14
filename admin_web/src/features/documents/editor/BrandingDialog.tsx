'use client';

import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { DOC_FONTS, fontStack, MAX_LOGO_DATA_URL, type OrgBranding } from '@/lib/pdfdoc/branding';
import type { DocumentLibrary } from '@/lib/pdfdoc/editor/library';

const selectCls = 'h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-sm';

/** Reads an image and scales it down to at most [max] px so the data URL stays small. */
async function logoDataUrl(file: File, max = 600): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Could not read this image.'));
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    let data = canvas.toDataURL('image/png');
    if (data.length > MAX_LOGO_DATA_URL) data = canvas.toDataURL('image/jpeg', 0.85);
    if (data.length > MAX_LOGO_DATA_URL) throw new Error('The logo is too large. Use a smaller image.');
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Mount only while open (state starts from [current]).
 * Organisation branding: logo, brand colours, font and name. Apply it to this document (one
 * undoable step) and, with organization.manage, save it for the whole organisation so new
 * documents start with it.
 */
export function BrandingDialog({
  open,
  onClose,
  library,
  current,
  readOnly,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  library: DocumentLibrary;
  /** The document's current look (used until the organisation branding loads). */
  current: OrgBranding;
  readOnly: boolean;
  onApply: (b: OrgBranding) => void;
}) {
  const [b, setB] = useState<OrgBranding>(current);
  const [saved, setSaved] = useState(false);
  const [canManage, setCanManage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    library
      .getBranding()
      .then((s) => {
        if (cancelled) return;
        setB((d) => (s.saved ? { ...d, ...s.branding } : { ...d, orgName: d.orgName || s.branding.orgName, logo: d.logo ?? s.branding.logo }));
        setSaved(s.saved);
        setCanManage(!!s.canManage);
      })
      .catch((err: unknown) => !cancelled && setError(err instanceof Error ? err.message : 'Could not load the branding.'));
    return () => {
      cancelled = true;
    };
  }, [library]);

  const logoSrc = b.logo?.kind === 'url' ? b.logo.url : b.logo?.kind === 'data' ? b.logo.dataUrl : null;

  async function save(apply: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await library.saveBranding(b);
      setSaved(res.saved);
      if (apply) onApply(res.branding);
      setNotice(apply ? 'Saved for the organisation and applied to this document.' : 'Saved for the organisation. New documents will use it.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the branding.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Organisation branding"
      subtitle={saved ? 'Saved for your organisation' : 'Not saved yet: suggested from your organisation profile'}
      maxWidth="max-w-xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {canManage && !readOnly && (
            <Button variant="outline" disabled={busy} onClick={() => void save(false)}>
              Save for organisation
            </Button>
          )}
          {!readOnly && (
            <Button
              variant="default"
              disabled={busy}
              data-testid="branding-apply"
              onClick={() => {
                onApply(b);
                onClose();
              }}
            >
              Apply to this document
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4 text-[13px]" data-testid="branding-dialog">
        {error && <div className="rounded-lg bg-red-500/10 px-3 py-2 text-[12px] text-red-600">{error}</div>}
        {notice && <div className="rounded-lg bg-emerald-500/10 px-3 py-2 text-[12px] text-emerald-700">{notice}</div>}
        <label className="block space-y-1">
          <span className="text-[12px] font-medium">Organisation name</span>
          <Input value={b.orgName ?? ''} maxLength={120} onChange={(e) => setB({ ...b, orgName: e.target.value })} placeholder="Shown on covers, headers and footers" />
        </label>
        <div className="space-y-1">
          <span className="text-[12px] font-medium">Logo</span>
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-36 items-center justify-center rounded-lg border border-dashed border-[var(--border-strong)] bg-white">
              {logoSrc ? <img src={logoSrc} alt="Logo" className="max-h-12 max-w-32 object-contain" /> : <span className="text-[11px] text-[var(--text-muted)]">No logo</span>}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-[12px] hover:bg-[var(--bg-elevated)]">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />} Upload
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                data-testid="branding-logo-input"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    setB({ ...b, logo: { kind: 'data', dataUrl: await logoDataUrl(file) } });
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Could not read this image.');
                  }
                }}
              />
            </label>
            {b.logo && (
              <button type="button" className="inline-flex items-center gap-1 text-[12px] text-red-600" onClick={() => setB({ ...b, logo: undefined })}>
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-[12px] font-medium">Primary colour</span>
            <div className="flex items-center gap-2">
              <input type="color" aria-label="Primary colour" value={b.primary} onChange={(e) => setB({ ...b, primary: e.target.value })} className="h-9 w-12 cursor-pointer rounded border border-[var(--border-subtle)]" />
              <code className="text-[11px]">{b.primary}</code>
            </div>
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium">Accent colour</span>
            <div className="flex items-center gap-2">
              <input type="color" aria-label="Accent colour" value={b.accent ?? b.primary} onChange={(e) => setB({ ...b, accent: e.target.value })} className="h-9 w-12 cursor-pointer rounded border border-[var(--border-subtle)]" />
              <code className="text-[11px]">{b.accent ?? 'same as primary'}</code>
            </div>
          </label>
        </div>
        <label className="block space-y-1">
          <span className="text-[12px] font-medium">Font</span>
          <select aria-label="Font" className={selectCls} value={b.fontFamily} onChange={(e) => setB({ ...b, fontFamily: e.target.value as OrgBranding['fontFamily'] })}>
            {DOC_FONTS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
          <span className="block text-[11px] text-[var(--text-muted)]">Hindi text always uses Noto Sans Devanagari, whatever font you pick.</span>
        </label>
        {canManage && (
          <label className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] p-3 text-[12px]">
            <input
              type="checkbox"
              className="mt-0.5"
              aria-label="Require approval before client PDFs are sent"
              checked={b.requireClientApproval === true}
              disabled={readOnly}
              onChange={(e) => setB({ ...b, requireClientApproval: e.target.checked })}
            />
            <span>
              <span className="block font-medium">Approve client PDFs before sending</span>
              <span className="block text-[11px] text-[var(--text-muted)]">
                Client documents can only be shared or emailed after an admin approves them. Any edit needs a new approval. Click “Save for organisation” to apply.
              </span>
            </span>
          </label>
        )}
        <div className="rounded-xl border border-[var(--border-subtle)] p-3" style={{ fontFamily: fontStack(b.fontFamily) }}>
          <div className="mb-1 text-[10px] font-bold tracking-wider uppercase" style={{ color: b.primary }}>
            {b.orgName || 'Your organisation'}
          </div>
          <div className="text-[16px] font-bold text-[#1b1428]">Project report · परियोजना रिपोर्ट</div>
          <div className="mt-1 h-1 w-16 rounded" style={{ background: b.accent ?? b.primary }} />
          <div className="mt-2 text-[12px] font-bold" style={{ color: b.primary }}>
            Decisions
          </div>
        </div>
      </div>
    </Modal>
  );
}
