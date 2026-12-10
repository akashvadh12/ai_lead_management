import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-ground)] p-6">
      <div className="surface-card w-full max-w-md rounded-2xl p-8 text-center shadow-lg">
        <p className="text-xs font-semibold tracking-wider text-brand uppercase">404</p>
        <h1 className="mt-2 text-2xl font-semibold text-[var(--text-primary)]">Page not found</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          The page or record you requested does not exist or may have been moved.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex h-9 items-center justify-center rounded-xl bg-[#2563eb] px-4 text-sm font-medium text-white hover:bg-[#1d4ed8]"
          >
            Back to overview
          </Link>
          <Link
            href="/projects"
            className="inline-flex h-9 items-center justify-center rounded-xl border border-[var(--border-strong)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            View projects
          </Link>
        </div>
      </div>
    </div>
  );
}
