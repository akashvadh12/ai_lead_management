import type { ReactNode } from 'react';

import { AdminShell } from '@/components/layout/AdminShell';

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
