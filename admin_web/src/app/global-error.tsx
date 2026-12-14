'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-zinc-50 p-6 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs font-semibold tracking-wider text-red-600 uppercase">Application Error</p>
          <h1 className="mt-2 text-xl font-semibold">Resiliencesoft Briefly AI encountered a problem</h1>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            {error.message || 'An unexpected error occurred while rendering this page.'}
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 inline-flex h-9 cursor-pointer items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
          >
            Reload application
          </button>
        </div>
      </body>
    </html>
  );
}
