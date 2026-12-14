export async function register() {
  // Server only: keep queued long-meeting / plan jobs moving even when nobody is polling.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startJobResumeTimer } = await import('./server/services/job-resume.ts');
    startJobResumeTimer();
  }
}
