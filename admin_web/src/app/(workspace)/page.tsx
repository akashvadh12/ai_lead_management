import type { Metadata } from 'next';

import { DashboardPage } from '@/features/dashboard/DashboardPage';

export const metadata: Metadata = {
  title: 'Overview',
};

export default function WorkspaceHomePage() {
  return <DashboardPage />;
}
