'use client';

import { Suspense } from 'react';

import { AccessControlPage } from '@/features/superadmin/AccessControlPage';

export default function AdminAccessRoute() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-[var(--text-muted)]">Loading access control…</div>
      }
    >
      <AccessControlPage />
    </Suspense>
  );
}
