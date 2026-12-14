'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';

import { LoginPage } from '@/features/auth/LoginPage';
import { useAuth } from '@/features/auth/useAuth';

function sanitizeNext(raw: string | null): string | null {
  if (!raw) return null;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/login')) return null;
  return raw;
}

function LoginRouteInner() {
  const { user, isSuperadmin, loading, sessionError } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNext(searchParams.get('next'));

  useEffect(() => {
    if (!loading && user && !sessionError) {
      router.replace(nextPath ?? (isSuperadmin ? '/admin' : '/'));
    }
  }, [loading, user, sessionError, isSuperadmin, nextPath, router]);

  if (loading || (user && !sessionError)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-ground)] text-sm text-[var(--text-muted)]">
        Loading workspace…
      </div>
    );
  }

  return <LoginPage />;
}

export default function LoginRoute() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-ground)] text-sm text-[var(--text-muted)]">
          Loading…
        </div>
      }
    >
      <LoginRouteInner />
    </Suspense>
  );
}
