import type { Metadata } from 'next';

import { LegalDocumentView } from '@/components/legal/LegalDocumentView';
import { TERMS_AND_CONDITIONS } from '@/lib/legal/policies';

export const metadata: Metadata = {
  title: 'Terms & Conditions',
  description: TERMS_AND_CONDITIONS.subtitle,
};

export default function TermsAndConditionsPage() {
  return <LegalDocumentView document={TERMS_AND_CONDITIONS} />;
}
