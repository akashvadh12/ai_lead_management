import type { Metadata } from 'next';
import { Suspense } from 'react';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { DocumentEditorPage } from '@/features/documents/DocumentEditorPage';

export const metadata: Metadata = {
  title: 'Edit PDF',
};

export default async function DocumentEditorRoute({ params }: { params: Promise<{ docId: string }> }) {
  const { docId } = await params;
  return (
    <RequirePermission permission="documents.view" title="Documents access restricted">
      <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Opening the PDF editor…</div>}>
        <DocumentEditorPage docId={docId} />
      </Suspense>
    </RequirePermission>
  );
}
