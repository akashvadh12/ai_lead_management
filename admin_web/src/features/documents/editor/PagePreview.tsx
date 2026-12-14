'use client';

import { memo, useMemo } from 'react';

import { MM_PX, pageElementsHtml } from '@/lib/pdfdoc/editor/view';
import type { DocPage, DocTheme } from '@/lib/pdfdoc/types';

/** A page drawn exactly like the print, scaled to [width] CSS pixels (thumbnails and history). */
export const PagePreview = memo(function PagePreview({
  page,
  theme,
  width,
  resolveAsset,
  pageNumber,
}: {
  page: DocPage;
  theme: DocTheme;
  width: number;
  resolveAsset?: (assetId: string) => string | undefined;
  pageNumber?: { page: number; pages: number };
}) {
  const scale = width / (page.w * MM_PX);
  const pn = pageNumber?.page;
  const pc = pageNumber?.pages;
  const html = useMemo(() => pageElementsHtml(page, theme, { resolveAsset, pageNumber: pn && pc ? { page: pn, pages: pc } : undefined }), [page, theme, resolveAsset, pn, pc]);
  return (
    <div className="overflow-hidden bg-white" style={{ width, height: page.h * MM_PX * scale }} aria-hidden="true">
      <div
        className="pdoc pointer-events-none select-none"
        style={{ width: `${page.w}mm`, height: `${page.h}mm`, transform: `scale(${scale})`, transformOrigin: '0 0', background: page.background ?? '#fff' }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
});
