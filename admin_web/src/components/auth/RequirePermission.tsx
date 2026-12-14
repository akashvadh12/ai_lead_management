'use client';

import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { useOrg } from '@/features/organizations/useOrg';
import type { AppPermission } from '@/lib/permissions';

export function RequirePermission({
  permission,
  title = 'Access restricted',
  children,
}: {
  permission: AppPermission;
  title?: string;
  children: ReactNode;
}) {
  const { can, loading, activeOrgId } = useOrg();

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-[var(--text-muted)]">
        Checking permissions…
      </div>
    );
  }

  if (activeOrgId && !can(permission)) {
    return (
      <div className="mx-auto my-12 max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">{title}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Your current role does not include permission to view this section. Ask an organization owner or admin to
          update your role if you need access.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex h-9 items-center justify-center rounded-xl bg-[#2563eb] px-4 text-sm font-medium text-white hover:bg-[#1d4ed8]"
        >
          Back to overview
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
