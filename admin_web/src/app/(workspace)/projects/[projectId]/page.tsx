import type { Metadata } from 'next';
import { Suspense } from 'react';

import { ProjectDetailPage } from '@/features/briefly/ProjectDetailPage';

export const metadata: Metadata = {
  title: 'Project',
};

export default async function ProjectDetailRoute({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Loading project…</div>}>
      <ProjectDetailPage projectId={projectId} />
    </Suspense>
  );
}
