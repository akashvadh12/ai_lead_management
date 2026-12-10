'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';

import { AdminShell } from '@/components/layout/AdminShell';
import { useAuth } from '@/features/auth/useAuth';

export default function SuperadminLayout({ children }: { children: ReactNode }) {
  const { user, isSuperadmin, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user && !isSuperadmin) {
      router.replace('/');
    }
  }, [loading, user, isSuperadmin, router]);

  if (!loading && user && !isSuperadmin) {
    return null;
  }

  return <AdminShell>{children}</AdminShell>;
}
