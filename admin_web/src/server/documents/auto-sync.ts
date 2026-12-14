import 'server-only';

/**
 * Background AI sync of saved documents when a meeting's analysis is saved. Runs after the
 * response (Next `after`), or detached outside a request (resumed jobs); every failure is
 * logged and swallowed so meeting processing can never fail because of documents.
 */

import { after } from 'next/server';

export function scheduleMeetingDocumentSync(organizationId: string, meetingId: string, uid?: string | null): void {
  const task = async () => {
    try {
      const { onMeetingAnalyzed } = await import('../services/pdf_document.service.ts');
      await onMeetingAnalyzed(organizationId, meetingId, uid);
    } catch (err) {
      console.warn(`[documents] background AI sync for meeting ${meetingId} failed:`, err);
    }
  };
  try {
    after(task);
  } catch {
    void task();
  }
}

/** The meeting an analysis belongs to (activity entries for analyses carry the analysis id). */
export async function meetingOfAnalysis(organizationId: string, analysisId: string): Promise<string | null> {
  const { gqlRead } = await import('../firebase/admin.ts');
  const res = await gqlRead<{ aiAnalysis: { organizationId: string; meetingId: string | null } | null }>(
    `query ServerDocAnalysisMeeting($id: UUID!) { aiAnalysis(id: $id) { organizationId meetingId } }`,
    { id: analysisId },
  );
  const a = res.aiAnalysis;
  return a && a.organizationId === organizationId ? a.meetingId : null;
}
