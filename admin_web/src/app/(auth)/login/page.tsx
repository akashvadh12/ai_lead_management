'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { LoginPage } from '@/features/auth/LoginPage';
import { useAuth } from '@/features/auth/useAuth';

export default function LoginRoute() {
  const { user, isSuperadmin, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace(isSuperadmin ? '/superadmin' : '/');
    }
  }, [loading, user, isSuperadmin, router]);

  if (loading || user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-ground)] text-sm text-[var(--text-muted)]">
        Loading workspace…
      </div>
    );
  }

  return <LoginPage />;
}
