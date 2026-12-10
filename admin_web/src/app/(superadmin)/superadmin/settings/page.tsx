import type { Metadata } from 'next';

import { AiSettingsPage } from '@/features/ai/AiSettingsPage';

export const metadata: Metadata = {
  title: 'AI Settings (Platform)',
};

export default function SuperadminSettingsRoute() {
  return <AiSettingsPage />;
}
