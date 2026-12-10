export default function WorkspaceLoading() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading workspace page">
      <div className="space-y-2">
        <div className="h-8 w-48 rounded-lg bg-[var(--bg-muted)]" />
        <div className="h-4 w-80 max-w-full rounded-lg bg-[var(--bg-muted)]" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="h-28 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5">
            <div className="h-3.5 w-24 rounded bg-[var(--bg-muted)]" />
            <div className="mt-4 h-7 w-16 rounded bg-[var(--bg-muted)]" />
          </div>
        ))}
      </div>
      <div className="h-72 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]" />
    </div>
  );
}
