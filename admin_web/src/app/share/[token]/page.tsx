import type { Metadata } from 'next';
import { headers } from 'next/headers';

import { SharedDocumentView } from '@/features/documents/share/SharedDocumentView';
import { getSharedDocument } from '@/server/services/pdf_document.service';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Shared PDF', robots: { index: false, follow: false } };

async function originOf(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host')?.split(',')[0]?.trim() || h.get('host') || 'localhost:3000';
  const proto = h.get('x-forwarded-proto')?.split(',')[0]?.trim() || (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  return `${proto}://${host}`;
}

/** Public, read-only view of a shared PDF (no sign-in). */
export default async function SharedDocumentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let doc: Awaited<ReturnType<typeof getSharedDocument>> | null = null;
  let error = 'This link is invalid or has expired.';
  try {
    doc = await getSharedDocument(token, await originOf(), { countView: true });
  } catch (err) {
    if (err instanceof Error && 'status' in err) error = err.message;
  }
  if (!doc) return <SharedDocumentView token={token} error={error} />;
  return <SharedDocumentView token={token} title={doc.title} html={doc.html} pageCount={doc.pageCount} updatedAt={doc.updatedAt} />;
}
