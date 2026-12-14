'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { buildSignatureBlock, FOOTER_GROUP, HEADER_GROUP, isCoverPage, signaturePlacement, withCoverPage, withHeaderFooter, withoutHeaderFooter } from '@/lib/pdfdoc/blocks';
import type { EditorAction } from '@/lib/pdfdoc/editor/state';
import { newId } from '@/lib/pdfdoc/editor/state';
import type { PageDoc } from '@/lib/pdfdoc/types';

export type InsertBlockKind = 'cover' | 'headerFooter' | 'signature';

const TITLES: Record<InsertBlockKind, string> = { cover: 'Insert cover page', headerFooter: 'Header & footer', signature: 'Insert signature block' };

const today = () => new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Small form for the ready-made blocks; dispatches one undoable editor action. Mount with key={kind}. */
export function InsertBlockDialog({
  kind,
  onClose,
  doc,
  pageIndex,
  orgName,
  dispatch,
}: {
  kind: InsertBlockKind | null;
  onClose: () => void;
  doc: PageDoc;
  pageIndex: number;
  orgName?: string;
  dispatch: (a: EditorAction) => void;
}) {
  const [f, setF] = useState<Record<string, string | boolean>>((): Record<string, string | boolean> =>
    kind === 'cover'
      ? { title: doc.title, subtitle: '', orgName: orgName ?? '', client: '', date: today() }
      : kind === 'headerFooter'
        ? { headerText: orgName ?? '', showLogo: !!doc.theme.logo, footerText: orgName ?? '', pageNumbers: true, skipCover: true }
        : { label: '', name: '', title: '', date: today() },
  );
  const hasCover = !!doc.pages[0] && isCoverPage(doc.pages[0]);
  const hasChrome = doc.pages.some((p) => p.elements.some((el) => el.group === HEADER_GROUP || el.group === FOOTER_GROUP));


  const s = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : '');
  const b = (k: string) => f[k] === true;
  const text = (k: string, label: string, placeholder?: string) => (
    <label className="block space-y-1" key={k}>
      <span className="text-[12px] font-medium">{label}</span>
      <Input aria-label={label} value={s(k)} placeholder={placeholder} maxLength={200} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );
  const check = (k: string, label: string) => (
    <label className="flex items-center gap-2 text-[12px]" key={k}>
      <input type="checkbox" checked={b(k)} onChange={(e) => setF({ ...f, [k]: e.target.checked })} /> {label}
    </label>
  );

  function submit() {
    if (kind === 'cover') {
      const next = withCoverPage(doc, { title: s('title'), subtitle: s('subtitle'), orgName: s('orgName'), client: s('client'), date: s('date') }, newId);
      dispatch({ type: 'applyDoc', doc: next, pageIndex: 0 });
    } else if (kind === 'headerFooter') {
      const next = withHeaderFooter(doc, { headerText: s('headerText'), showLogo: b('showLogo'), footerText: s('footerText'), pageNumbers: b('pageNumbers'), skipCover: b('skipCover') }, newId);
      dispatch({ type: 'applyDoc', doc: next, pageIndex });
    } else if (kind === 'signature') {
      const page = doc.pages[pageIndex] ?? doc.pages[doc.pages.length - 1]!;
      const els = buildSignatureBlock(doc, signaturePlacement(doc, page), { label: s('label'), name: s('name'), title: s('title'), date: s('date') }, newId);
      dispatch({ type: 'addElements', elements: els });
    }
    onClose();
  }

  return (
    <Modal
      open={!!kind}
      onClose={onClose}
      title={kind ? TITLES[kind] : ''}
      subtitle={kind === 'cover' && hasCover ? 'This replaces the current cover page.' : kind === 'signature' ? `Added to page ${pageIndex + 1}; drag it where you need it.` : undefined}
      maxWidth="max-w-md"
      footer={
        <>
          {kind === 'headerFooter' && hasChrome && (
            <Button
              variant="ghost"
              className="mr-auto text-red-600"
              onClick={() => {
                dispatch({ type: 'applyDoc', doc: withoutHeaderFooter(doc), pageIndex });
                onClose();
              }}
            >
              Remove from all pages
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="default" onClick={submit} data-testid="insert-block-submit">
            {kind === 'headerFooter' ? 'Apply to all pages' : 'Insert'}
          </Button>
        </>
      }
    >
      <div className="space-y-3" data-testid="insert-block-dialog">
        {kind === 'cover' && [text('title', 'Title'), text('subtitle', 'Subtitle', 'Optional'), text('orgName', 'Organisation'), text('client', 'Prepared for', 'Client name (optional)'), text('date', 'Date')]}
        {kind === 'headerFooter' && [
          text('headerText', 'Header text', 'Leave empty for no header text'),
          check('showLogo', doc.theme.logo ? 'Logo in the header' : 'Logo in the header (set a logo in Branding first)'),
          text('footerText', 'Footer text', 'Leave empty for no footer text'),
          check('pageNumbers', 'Page numbers (“Page 1 of 3”)'),
          check('skipCover', 'Not on the cover page'),
        ]}
        {kind === 'signature' && [text('label', 'Caption', 'Signature'), text('name', 'Name'), text('title', 'Title / role'), text('date', 'Date')]}
      </div>
    </Modal>
  );
}
