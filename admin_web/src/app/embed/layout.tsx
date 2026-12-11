import type { Metadata, Viewport } from 'next';
import { Suspense, type ReactNode } from 'react';

import { EmbedShell } from '@/features/documents/embed/EmbedShell';

export const metadata: Metadata = {
  title: 'Edit PDF',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

/** Pages shown inside the mobile app (WebView) or a frame: no workspace sidebar or header. */
export default function EmbedLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Opening the PDF editor…</div>}>
      <EmbedShell>{children}</EmbedShell>
    </Suspense>
  );
}
