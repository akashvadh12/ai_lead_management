import type { Metadata } from 'next';

import { PlatformRecordingsPage } from '@/features/superadmin/PlatformRecordingsPage';

export const metadata: Metadata = {
  title: 'Platform Recordings',
};

export default function SuperadminRecordingsRoute() {
  return <PlatformRecordingsPage />;
}
