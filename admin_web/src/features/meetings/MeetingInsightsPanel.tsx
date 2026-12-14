'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Lightbulb,
  Link2,
  Loader2,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AiStageStepper } from '@/components/ai/AiStageStepper';
import { apiPatch, apiPost } from '@/lib/api/client';
import type {
  MeetingAnalysisData,
  MeetingFollowUpQuestion,
  MeetingGapItem,
  MeetingImprovementItem,
  MeetingInsightsData,
} from '@/lib/ai/types';

function emptyInsights(): MeetingInsightsData {
  return {
    gaps: [],
    improvements: [],
    followUpQuestions: [],
    clientExtraRemarks: '',
    pdfOptions: {
      includeGaps: true,
      includeImprovements: true,
      includeUnansweredQuestions: true,
      includeAnsweredQa: true,
    },
  };
}

function hydrateInsights(raw: MeetingAnalysisData['insights'] | undefined): MeetingInsightsData {
  if (!raw) return emptyInsights();
  return {
    gaps: Array.isArray(raw.gaps) ? raw.gaps : [],
    improvements: Array.isArray(raw.improvements) ? raw.improvements : [],
    followUpQuestions: Array.isArray(raw.followUpQuestions) ? raw.followUpQuestions : [],
    clientExtraRemarks: raw.clientExtraRemarks ?? '',
    pdfOptions: {
      includeGaps: raw.pdfOptions?.includeGaps !== false,
      includeImprovements: raw.pdfOptions?.includeImprovements !== false,
      includeUnansweredQuestions: raw.pdfOptions?.includeUnansweredQuestions !== false,
      includeAnsweredQa: raw.pdfOptions?.includeAnsweredQa !== false,
    },
    qaShareToken: raw.qaShareToken,
    generatedAt: raw.generatedAt,
  };
}

export function MeetingInsightsPanel({
  orgId,
  meetingId,
  analysis,
  onUpdated,
}: {
  orgId: string;
  meetingId: string;
  analysis: MeetingAnalysisData | null | undefined;
  onUpdated?: () => void;
}) {
  const [data, setData] = useState<MeetingInsightsData>(() => hydrateInsights(analysis?.insights));
  const [tab, setTab] = useState<'qa' | 'gaps' | 'improvements'>('qa');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copiedMode, setCopiedMode] = useState<'questions' | 'link' | null>(null);
  const [newQuestion, setNewQuestion] = useState('');
  const [error, setError] = useState<string | null>(null);

  // A background refresh must not throw away edits that are not saved yet.
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);
  useEffect(() => {
    if (dirtyRef.current) return;
    setData(hydrateInsights(analysis?.insights));
  }, [analysis?.insights]);

  if (!analysis) return null;

  const hasContent =
    data.gaps.length > 0 ||
    data.improvements.length > 0 ||
    data.followUpQuestions.length > 0 ||
    Boolean(data.clientExtraRemarks?.trim());

  const answeredCount = data.followUpQuestions.filter((q) => Boolean(q.answer?.trim())).length;

  function patchData(updater: (prev: MeetingInsightsData) => MeetingInsightsData) {
    setData((prev) => updater(prev));
    setDirty(true);
    setError(null);
  }

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    try {
      const res = await apiPost<{ insights: MeetingInsightsData }>(
        `/organizations/${orgId}/meetings/${meetingId}/insights/generate`,
        {},
      );
      setData(hydrateInsights(res.insights));
      setDirty(false);
      onUpdated?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate gaps and improvements.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const res = await apiPatch<{ insights: MeetingInsightsData }>(
        `/organizations/${orgId}/meetings/${meetingId}/insights`,
        {
          gaps: data.gaps,
          improvements: data.improvements,
          followUpQuestions: data.followUpQuestions,
          clientExtraRemarks: data.clientExtraRemarks ?? '',
          pdfOptions: data.pdfOptions,
        },
      );
      setData(hydrateInsights(res.insights));
      setDirty(false);
      onUpdated?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  }

  async function handleShareLink() {
    setSharing(true);
    setError(null);
    try {
      const res = await apiPost<{ token: string; path: string }>(
        `/organizations/${orgId}/meetings/${meetingId}/qa-link`,
        {},
      );
      const url = `${window.location.origin}${res.path}`;
      await navigator.clipboard.writeText(url);
      setCopiedMode('link');
      window.setTimeout(() => setCopiedMode(null), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create share link.');
    } finally {
      setSharing(false);
    }
  }

  async function handleCopyQuestions() {
    const open = data.followUpQuestions.filter((q) => !q.answer?.trim());
    const list = open.length ? open : data.followUpQuestions;
    if (!list.length) return;
    const text = [
      `Hi! Following up on "${analysis?.title || 'our meeting'}", could you please clarify a few quick questions so we can finalize the plan?`,
      '',
      ...list.map((q, i) => `${i + 1}. ${q.question}`),
    ].join('\n');
    await navigator.clipboard.writeText(text);
    setCopiedMode('questions');
    window.setTimeout(() => setCopiedMode(null), 2500);
  }

  function addCustomQuestion() {
    const q = newQuestion.trim();
    if (!q) return;
    const item: MeetingFollowUpQuestion = {
      id: `qa_${Date.now().toString(36)}`,
      question: q,
      category: 'Scope',
      answer: '',
      remarks: '',
      includeInPdf: true,
    };
    patchData((prev) => ({
      ...prev,
      followUpQuestions: [...prev.followUpQuestions, item],
    }));
    setNewQuestion('');
  }

  return (
    <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--accent-primary,#6366f1)]" />
          <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
            Gaps, Improvements &amp; Client Q&amp;A
          </h3>
          {answeredCount > 0 ? (
            <Badge tone="success">{answeredCount} answered</Badge>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {data.followUpQuestions.length > 0 ? (
            <>
              <Button size="sm" variant="outline" onClick={handleCopyQuestions}>
                {copiedMode === 'questions' ? (
                  <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                )}
                {copiedMode === 'questions' ? 'Copied' : 'Copy Questions'}
              </Button>
              <Button size="sm" variant="outline" onClick={handleShareLink} disabled={sharing}>
                {sharing ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : copiedMode === 'link' ? (
                  <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Link2 className="mr-1.5 h-3.5 w-3.5" />
                )}
                {copiedMode === 'link' ? 'Link Copied!' : 'Share Client Q&A Link'}
              </Button>
            </>
          ) : null}
          <Button size="sm" variant="outline" onClick={handleGenerate} disabled={generating}>
            {generating ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            )}
            {hasContent ? 'Refresh AI' : 'Find Gaps & Ideas'}
          </Button>
          {dirty ? (
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="mr-1.5 h-3.5 w-3.5" />
              )}
              Save
            </Button>
          ) : null}
        </div>
      </div>

      {generating ? (
        <AiStageStepper
          stage={{
            pipeline: 'meeting',
            entityId: meetingId,
            active: true,
            currentStage: 'discover_gaps',
            headline: 'Scanning transcript & requirements for gaps and improvements',
            detail: 'Drafting client-ready follow-up questions',
            nextUp: 'Update meeting & PDF options',
            stages: [
              { id: 'read', label: 'Read', status: 'done' },
              { id: 'discover_gaps', label: 'Gaps & Ideas', status: 'running' },
              { id: 'save', label: 'Save', status: 'pending' },
            ],
            startedAt: '',
            updatedAt: '',
          }}
        />
      ) : null}

      {error ? (
        <div className="rounded-lg border border-[#d42a4f]/30 bg-[#d42a4f]/10 px-3 py-2 text-[12px] text-[#d42a4f]">
          {error}
        </div>
      ) : null}

      {!hasContent ? (
        <div className="rounded-lg border border-dashed border-[var(--border-subtle)] px-4 py-5 text-center text-[12px] text-[var(--text-muted)]">
          Click <strong>Find Gaps &amp; Ideas</strong> to scan this transcript for missing scope,
          proactive improvements, and client follow-up questions.
        </div>
      ) : (
        <>
          {/* PDF inclusion toggles */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface,transparent)] px-3 py-2 text-[11px]">
            <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
              <FileText className="h-3.5 w-3.5 opacity-70" />
              Include in PDF:
            </span>
            {(
              [
                ['includeAnsweredQa', 'Client Q&A & Remarks'],
                ['includeUnansweredQuestions', 'Open Questions'],
                ['includeImprovements', 'Improvements'],
                ['includeGaps', 'Gaps (Team PDF)'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--text-muted)]">
                <input
                  type="checkbox"
                  checked={data.pdfOptions[key]}
                  onChange={(e) =>
                    patchData((prev) => ({
                      ...prev,
                      pdfOptions: { ...prev.pdfOptions, [key]: e.target.checked },
                    }))
                  }
                  className="h-3.5 w-3.5 rounded accent-[var(--accent-primary,#6366f1)]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          {/* Compact tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-2">
            {(
              [
                ['qa', `Follow-Up Q&A (${data.followUpQuestions.length})`, MessageSquarePlus],
                ['gaps', `Gaps (${data.gaps.length})`, AlertTriangle],
                ['improvements', `Improvements (${data.improvements.length})`, Lightbulb],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors ${
                  tab === id
                    ? 'bg-[var(--accent-primary,#6366f1)]/12 text-[var(--accent-primary,#6366f1)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Tab content */}
          {tab === 'qa' ? (
            <div className="space-y-3">
              {data.followUpQuestions.map((q) => (
                <div
                  key={q.id}
                  className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface,transparent)] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[12.5px] font-medium text-[var(--text-primary)]">
                          {q.question}
                        </span>
                        {q.category ? <Badge tone="neutral">{q.category}</Badge> : null}
                        {q.answeredBy ? (
                          <Badge tone="success">
                            Answered by {q.answeredBy === 'client' ? 'Client' : 'Team'}
                          </Badge>
                        ) : null}
                      </div>
                      {q.reason ? (
                        <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{q.reason}</div>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      title="Remove question"
                      onClick={() =>
                        patchData((prev) => ({
                          ...prev,
                          followUpQuestions: prev.followUpQuestions.filter((x) => x.id !== q.id),
                        }))
                      }
                      className="text-[var(--text-muted)] hover:text-[#d42a4f]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <textarea
                      rows={2}
                      placeholder="Client's answer..."
                      value={q.answer ?? ''}
                      onChange={(e) =>
                        patchData((prev) => ({
                          ...prev,
                          followUpQuestions: prev.followUpQuestions.map((x) =>
                            x.id === q.id ? { ...x, answer: e.target.value } : x,
                          ),
                        }))
                      }
                      className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary,#6366f1)]"
                    />
                    <textarea
                      rows={2}
                      placeholder="Extra remarks / notes for PDF..."
                      value={q.remarks ?? ''}
                      onChange={(e) =>
                        patchData((prev) => ({
                          ...prev,
                          followUpQuestions: prev.followUpQuestions.map((x) =>
                            x.id === q.id ? { ...x, remarks: e.target.value } : x,
                          ),
                        }))
                      }
                      className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary,#6366f1)]"
                    />
                  </div>
                </div>
              ))}

              {/* Add custom question */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newQuestion}
                  onChange={(e) => setNewQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomQuestion();
                    }
                  }}
                  placeholder="Add another question to ask the client..."
                  className="flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary,#6366f1)]"
                />
                <Button size="sm" variant="outline" onClick={addCustomQuestion}>
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add
                </Button>
              </div>

              {/* Extra remarks for PDF */}
              <div className="space-y-1">
                <label className="text-[11.5px] font-medium text-[var(--text-primary)]">
                  Client Extra Remarks / Additional Notes (included in PDF)
                </label>
                <textarea
                  rows={2}
                  value={data.clientExtraRemarks ?? ''}
                  onChange={(e) =>
                    patchData((prev) => ({ ...prev, clientExtraRemarks: e.target.value }))
                  }
                  placeholder="Any extra remarks, clarifications, or improvements requested by the client..."
                  className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary,#6366f1)]"
                />
              </div>
            </div>
          ) : null}

          {tab === 'gaps' ? (
            <div className="space-y-2">
              {data.gaps.map((g: MeetingGapItem) => (
                <div
                  key={g.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface,transparent)] p-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[12.5px] font-medium text-[var(--text-primary)]">
                        {g.title}
                      </span>
                      <Badge
                        tone={
                          g.severity === 'high'
                            ? 'danger'
                            : g.severity === 'medium'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {g.severity}
                      </Badge>
                    </div>
                    {g.detail ? (
                      <div className="mt-1 text-[12px] text-[var(--text-muted)]">{g.detail}</div>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    title="Remove gap"
                    onClick={() =>
                      patchData((prev) => ({
                        ...prev,
                        gaps: prev.gaps.filter((x) => x.id !== g.id),
                      }))
                    }
                    className="text-[var(--text-muted)] hover:text-[#d42a4f]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {tab === 'improvements' ? (
            <div className="space-y-2">
              {data.improvements.map((imp: MeetingImprovementItem) => (
                <div
                  key={imp.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface,transparent)] p-3"
                >
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-medium text-[var(--text-primary)]">
                      {imp.title}
                    </div>
                    {imp.detail ? (
                      <div className="mt-1 text-[12px] text-[var(--text-muted)]">{imp.detail}</div>
                    ) : null}
                    {imp.impact ? (
                      <div className="mt-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        Impact: {imp.impact}
                      </div>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    title="Remove improvement"
                    onClick={() =>
                      patchData((prev) => ({
                        ...prev,
                        improvements: prev.improvements.filter((x) => x.id !== imp.id),
                      }))
                    }
                    className="text-[var(--text-muted)] hover:text-[#d42a4f]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
