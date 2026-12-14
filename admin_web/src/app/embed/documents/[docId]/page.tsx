import { EmbeddedDocumentEditor } from '@/features/documents/embed/EmbeddedPages';

export default async function EmbeddedDocumentRoute({ params }: { params: Promise<{ docId: string }> }) {
  const { docId } = await params;
  return <EmbeddedDocumentEditor docId={docId} />;
}
