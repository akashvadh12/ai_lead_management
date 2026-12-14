'use client';

import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';

import { AdminShell } from '@/components/layout/AdminShell';
import { buttonVariants } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';

export default function AdminConsoleLayout({ children }: { children: ReactNode }) {
  const { user, isSuperadmin, loading } = useAuth();
  const pathname = usePathname() || '/admin';
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, user, pathname, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-ground)] text-sm text-[var(--text-muted)]">
        Loading Superadmin console…
      </div>
    );
  }

  if (!isSuperadmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-ground)] px-4">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-[var(--text-primary)]">Superadmin Access Required</h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            Your account ({user.email}) does not have platform superadmin privileges. Contact a platform superadmin to grant access.
          </p>
          <div className="mt-5 flex justify-center">
            <Link href="/" className={buttonVariants({ size: 'sm' })}>
              Return to Workspace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <AdminShell>{children}</AdminShell>;
}
