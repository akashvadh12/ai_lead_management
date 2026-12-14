import 'server-only';
/**
 * Keeps queued AI jobs moving without anyone polling: every minute, lists saved job states in
 * Storage and resumes the active ones that lost their process (server restart). Started once
 * from instrumentation.ts.
 */
import { getDefaultBucket } from '../firebase/admin.ts';
import { resumeStalledMeetingJobs } from './meeting_chunked.service.ts';
import { resumeStalledPlanJobs } from './plan_progressive.service.ts';

const SCAN_EVERY_MS = 60_000;
const MAX_AGE_MS = 8 * 60 * 60 * 1000; // queued jobs give up after ~6 h

export async function scanAndResumeJobs(): Promise<{ meetings: number; plans: number }> {
  const [files] = await getDefaultBucket().getFiles({ prefix: 'processing-jobs/' });
  const meetings: Array<{ organizationId: string; meetingId: string }> = [];
  const plans: Array<{ organizationId: string; planId: string }> = [];
  for (const f of files) {
    if (!f.name.endsWith('/state.json')) continue;
    const updated = Date.parse(String(f.metadata?.updated ?? '')) || 0;
    if (Date.now() - updated > MAX_AGE_MS) continue;
    const p = f.name.split('/'); // processing-jobs/{org}/{meeting}/state.json | .../{org}/plans/{plan}/state.json
    if (p.length === 4) meetings.push({ organizationId: p[1]!, meetingId: p[2]! });
    else if (p.length === 5 && p[2] === 'plans') plans.push({ organizationId: p[1]!, planId: p[3]! });
  }
  return { meetings: await resumeStalledMeetingJobs(meetings), plans: await resumeStalledPlanJobs(plans) };
}

const g = globalThis as unknown as { __brieflyJobResumeTimer?: ReturnType<typeof setInterval> };

export function startJobResumeTimer(): void {
  if (g.__brieflyJobResumeTimer) return;
  const tick = () => void scanAndResumeJobs().catch(() => undefined);
  g.__brieflyJobResumeTimer = setInterval(tick, SCAN_EVERY_MS);
  g.__brieflyJobResumeTimer.unref?.();
  setTimeout(tick, 15_000).unref?.();
}
