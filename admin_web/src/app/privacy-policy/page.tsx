import type { Metadata } from 'next';

import { LegalDocumentView } from '@/components/legal/LegalDocumentView';
import { PRIVACY_POLICY } from '@/lib/legal/policies';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: PRIVACY_POLICY.subtitle,
};

export default function PrivacyPolicyPage() {
  return <LegalDocumentView document={PRIVACY_POLICY} />;
}
