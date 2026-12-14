'use client';

import { Download, FileText, Printer } from 'lucide-react';
import { useRef } from 'react';

/** Read-only document for clients: the print-exact pages, Print and Download PDF. */
export function SharedDocumentView(props: { token: string; title?: string; html?: string; pageCount?: number; updatedAt?: string; error?: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  if (props.error || !props.html) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-slate-100 p-6">
        <div className="max-w-sm rounded-2xl bg-white p-8 text-center shadow-sm">
          <FileText className="mx-auto h-7 w-7 text-slate-400" />
          <h1 className="mt-3 text-base font-semibold text-slate-900">Link unavailable</h1>
          <p className="mt-2 text-sm text-slate-500">{props.error ?? 'This link is invalid or has expired.'}</p>
        </div>
      </main>
    );
  }
  const pages = props.pageCount ?? 1;
  return (
    <main className="flex min-h-[100dvh] flex-col bg-slate-100" data-testid="shared-pdf">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur">
        <FileText className="h-5 w-5 shrink-0 text-[#2563eb]" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold text-slate-900">{props.title}</h1>
          <p className="text-xs text-slate-500">
            {pages} page{pages === 1 ? '' : 's'} · read-only
          </p>
        </div>
        <button
          type="button"
          onClick={() => frame.current?.contentWindow?.print()}
          className="hidden h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-sm text-slate-700 hover:bg-slate-50 sm:inline-flex"
        >
          <Printer className="h-4 w-4" /> Print
        </button>
        <a href={`/api/public/pdf/${encodeURIComponent(props.token)}/pdf`} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-sm font-medium text-white hover:bg-[#1d4ed8]">
          <Download className="h-4 w-4" /> Download PDF
        </a>
      </header>
      <div className="flex-1 overflow-auto p-3 sm:p-6">
        <iframe
          ref={frame}
          title={props.title}
          srcDoc={props.html}
          sandbox="allow-same-origin allow-modals"
          className="mx-auto block w-full max-w-[820px] rounded bg-white shadow"
          style={{ height: `calc(${pages} * (297mm + 8mm))`, border: 0 }}
        />
      </div>
    </main>
  );
}
