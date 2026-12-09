export interface JobStatusRecord {
  id: string;
  status: string;
}

/**
 * Prevents duplicate audio transcription work if the same idempotency key already
 * finished or is currently executing. Failed jobs allow explicit retries.
 */
export function shouldSkipJobExecution(status: string): boolean {
  return status === "completed" || status === "processing";
}

export function stripMarkdownCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
  }
  return trimmed;
}
