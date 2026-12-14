'use client';

import { use, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Send, Sparkles } from 'lucide-react';

interface PublicQaQuestion {
  id: string;
  question: string;
  reason: string;
  category: string;
  answer: string;
  remarks: string;
}

interface PublicQaPayload {
  meetingTitle: string;
  summary: string;
  questions: PublicQaQuestion[];
  clientExtraRemarks: string;
}

export default function PublicClientQaPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<PublicQaPayload | null>(null);
  const [answers, setAnswers] = useState<Record<string, { answer: string; remarks: string }>>({});
  const [extraRemarks, setExtraRemarks] = useState('');
  const [clientName, setClientName] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/public/qa/${encodeURIComponent(token)}`, {
          cache: 'no-store',
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message || 'Unable to load Q&A form.');
        const data = (json.data ?? json) as PublicQaPayload;
        if (cancelled) return;
        setPayload(data);
        setExtraRemarks(data.clientExtraRemarks ?? '');
        const map: Record<string, { answer: string; remarks: string }> = {};
        for (const q of data.questions) {
          map[q.id] = { answer: q.answer ?? '', remarks: q.remarks ?? '' };
        }
        setAnswers(map);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Unable to load Q&A form.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!payload) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/public/qa/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName,
          clientExtraRemarks: extraRemarks,
          answers: payload.questions.map((q) => ({
            id: q.id,
            answer: answers[q.id]?.answer ?? '',
            remarks: answers[q.id]?.remarks ?? '',
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || 'Could not submit your answers.');
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit your answers.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf9fc] p-6">
        <div className="inline-flex items-center gap-2 text-sm text-[#3f4756]">
          <Loader2 className="h-4 w-4 animate-spin text-[#6a2de0]" />
          Loading follow-up questions...
        </div>
      </div>
    );
  }

  if (error && !payload) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf9fc] p-6">
        <div className="max-w-md rounded-2xl border border-[#e5e2ee] bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-[#18181b]">Link unavailable</h1>
          <p className="mt-2 text-sm text-[#3f4756]">{error}</p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf9fc] p-6">
        <div className="max-w-md rounded-2xl border border-[#e5e2ee] bg-white p-8 text-center shadow-sm">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
          <h1 className="mt-3 text-xl font-semibold text-[#18181b]">Thank you!</h1>
          <p className="mt-2 text-sm text-[#3f4756]">
            Your answers and extra remarks have been saved directly to the project brief and will
            be included in the updated document.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf9fc] px-4 py-10 text-[#18181b]">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-2xl border border-[#e5e2ee] bg-white p-6 shadow-sm">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#6a2de0]/10 px-3 py-1 text-xs font-medium text-[#6a2de0]">
            <Sparkles className="h-3.5 w-3.5" />
            Project Follow-Up Q&amp;A
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">{payload?.meetingTitle}</h1>
          {payload?.summary ? (
            <p className="mt-2 text-sm leading-relaxed text-[#3f4756]">{payload.summary}</p>
          ) : null}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-2xl border border-[#e5e2ee] bg-white p-5 shadow-sm">
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#3f4756]">
              Your Name (Optional)
            </label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g. Priya Sharma"
              className="mt-1.5 w-full rounded-lg border border-[#d9d6e5] px-3 py-2 text-sm focus:border-[#6a2de0] focus:outline-none"
            />
          </div>

          {payload?.questions.map((q, idx) => (
            <div
              key={q.id}
              className="space-y-2.5 rounded-2xl border border-[#e5e2ee] bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-semibold text-[#18181b]">
                  {idx + 1}. {q.question}
                </div>
                {q.category ? (
                  <span className="shrink-0 rounded-full bg-[#f3f0fa] px-2.5 py-0.5 text-[11px] font-medium text-[#6a2de0]">
                    {q.category}
                  </span>
                ) : null}
              </div>
              {q.reason ? <p className="text-xs text-[#3f4756]">{q.reason}</p> : null}
              <textarea
                rows={3}
                value={answers[q.id]?.answer ?? ''}
                onChange={(e) =>
                  setAnswers((prev) => ({
                    ...prev,
                    [q.id]: { answer: e.target.value, remarks: prev[q.id]?.remarks ?? '' },
                  }))
                }
                placeholder="Type your answer here..."
                className="w-full rounded-lg border border-[#d9d6e5] px-3 py-2 text-sm focus:border-[#6a2de0] focus:outline-none"
              />
            </div>
          ))}

          <div className="rounded-2xl border border-[#e5e2ee] bg-white p-5 shadow-sm">
            <label className="block text-sm font-semibold text-[#18181b]">
              Extra Remarks / Additional Improvements
            </label>
            <p className="mt-0.5 text-xs text-[#3f4756]">
              Anything else you want us to note or include in the updated project PDF?
            </p>
            <textarea
              rows={3}
              value={extraRemarks}
              onChange={(e) => setExtraRemarks(e.target.value)}
              placeholder="Share any additional notes, priorities, or ideas..."
              className="mt-2 w-full rounded-lg border border-[#d9d6e5] px-3 py-2 text-sm focus:border-[#6a2de0] focus:outline-none"
            />
          </div>

          {error ? (
            <div className="rounded-lg border border-[#d42a4f]/30 bg-[#d42a4f]/10 px-4 py-2.5 text-sm text-[#d42a4f]">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#6a2de0] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5923c2] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {submitting ? 'Submitting...' : 'Submit Answers & Remarks'}
          </button>
        </form>
      </div>
    </div>
  );
}
