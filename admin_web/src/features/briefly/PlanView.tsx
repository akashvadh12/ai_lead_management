'use client';

import { CheckCircle2, Flag, Loader2, Printer, Send } from 'lucide-react';
import { useState } from 'react';

import { StatusDot, formatDate } from '@/components/briefly/ui';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { EditPdfButton } from '@/features/documents/EditPdfButton';
import { openPlanPdfDocument } from '@/features/documents/openers';
import { printPlanPdf } from '@/lib/pdf/actions';
import { DOC_LANGUAGES, normalizeDocLanguage, type DocLanguage } from '@/lib/pdf/labels';
import { planStats, type ProjectPlanRecord } from '@/lib/plans/types';
import { cn } from '@/lib/utils';

const PRIORITY: Record<string, string> = {
  high: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300',
  medium: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  low: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
};

function Chip({ value }: { value: string }) {
  return <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium capitalize', PRIORITY[value] ?? 'bg-[var(--bg-elevated)]')}>{value}</span>;
}

/** Structured plan viewer: header stats, timeline, phases with task tables, risks and open items. */
export function PlanView({
  plan,
  onMarkFinal,
  onSend,
  canEdit,
  projectName,
}: {
  projectName?: string;
  plan: ProjectPlanRecord;
  onMarkFinal?: () => void;
  onSend?: () => void;
  canEdit: boolean;
}) {
  const { toast } = useToast();
  const data = plan.plan;
  const [pdfLang, setPdfLang] = useState<DocLanguage>(normalizeDocLanguage(data?.language));
  const [pdfBusy, setPdfBusy] = useState(false);
  const s = planStats(data);

  async function exportPdf() {
    setPdfBusy(true);
    try {
      await printPlanPdf({ language: pdfLang, plan, projectName });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not prepare the PDF.', 'error');
    } finally {
      setPdfBusy(false);
    }
  }
  if (!data) return <div className="text-sm text-[var(--text-muted)]">This plan has no structured content.</div>;
  const phaseCount = Math.max(1, data.phases.length);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#2563eb] px-2.5 py-0.5 text-[11px] font-semibold text-white">v{plan.version}</span>
            <StatusDot status={plan.status} />
          </div>
          <h2 className="mt-2 text-[22px] font-semibold tracking-tight">{plan.title}</h2>
          <p className="mt-1 max-w-3xl text-[13px] text-[var(--text-muted)]">{data.summary}</p>
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">
            Generated {formatDate(plan.createdAt)} by {plan.createdByName || 'AI'} · {plan.model || plan.provider}
            {plan.lastSentAt ? ` · last sent ${formatDate(plan.lastSentAt)}` : ''}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            className="h-8 w-28 text-xs"
            aria-label="PDF language"
            title="PDF language"
            value={pdfLang}
            onChange={(e) => setPdfLang(e.target.value as DocLanguage)}
          >
            {DOC_LANGUAGES.map((l) => (
              <option key={l.key} value={l.key}>
                {l.label}
              </option>
            ))}
          </Select>
          <Button size="sm" variant="outline" onClick={() => void exportPdf()} disabled={pdfBusy} title="Print or save PDF in the selected language">
            {pdfBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />} PDF
          </Button>
          <EditPdfButton
            orgId={plan.organizationId}
            defaultLanguage={pdfLang}
            open={(audience, language) => openPlanPdfDocument({ orgId: plan.organizationId, plan, projectName, audience, language })}
          />
        </div>
        {canEdit && (
          <div className="flex gap-2">
            {plan.status === 'draft' && onMarkFinal && (
              <Button size="sm" variant="outline" onClick={onMarkFinal}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Mark final
              </Button>
            )}
            {onSend && (
              <Button size="sm" variant="solid" onClick={onSend}>
                <Send className="h-3.5 w-3.5" /> Send to members
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ['Phases', s.phases],
          ['Tasks', s.tasks],
          ['Milestones', s.milestones],
          ['Est. hours', s.estimateHours],
          ['Deliverables', s.deliverables],
          ['Risks', s.risks],
        ].map(([k, v], i) => (
          <div
            key={k}
            className={cn(
              'rounded-2xl border p-3',
              i === 3
                ? 'border-[#2563eb]/30 bg-[#eff6ff]/75 text-[var(--text-primary)] dark:border-[#3b82f6]/35 dark:bg-[#172554]/45'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]',
            )}
          >
            <div className={cn('text-[11px]', i === 3 ? 'font-medium text-[#1d4ed8] dark:text-[#93c5fd]' : 'text-[var(--text-muted)]')}>{k}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">{v}</div>
          </div>
        ))}
      </div>

      {/* Timeline */}
      <div>
        <div className="mb-2 flex items-center justify-between text-[12px] text-[var(--text-muted)]">
          <span className="font-semibold uppercase">Timeline</span>
          <span>
            {data.timeline.startDate ?? 'TBD'} → {data.timeline.endDate ?? 'TBD'}
            {data.timeline.totalDurationWeeks ? ` · ${data.timeline.totalDurationWeeks} weeks` : ''}
          </span>
        </div>
        <div className="flex h-9 gap-1 overflow-hidden rounded-full">
          {data.phases.map((p, i) => (
            <div
              key={p.name + i}
              title={p.name}
              style={{ flex: p.durationWeeks || 100 / phaseCount }}
              className={cn(
                'flex min-w-0 items-center justify-center truncate px-2 text-[11px] font-medium text-white',
                i % 2 === 0 ? 'bg-slate-800 dark:bg-slate-700' : 'bg-[#2563eb]',
              )}
            >
              {p.name}
            </div>
          ))}
        </div>
      </div>

      {data.objectives.length > 0 && (
        <div>
          <div className="mb-2 text-[12px] font-semibold text-[var(--text-muted)] uppercase">Objectives</div>
          <ul className="grid gap-1.5 text-[13px] md:grid-cols-2">
            {data.objectives.map((o, i) => (
              <li key={i} className="flex gap-2">
                <Flag className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563eb] dark:text-[#60a5fa]" /> {o}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(data.scope?.inScope?.length || data.scope?.outOfScope?.length) ? (
        <div className="grid gap-4 md:grid-cols-2">
          {!!data.scope?.inScope?.length && (
            <div>
              <div className="mb-2 text-[12px] font-semibold text-[var(--text-muted)] uppercase">In scope</div>
              <ul className="space-y-1 text-[13px]">{data.scope.inScope.map((x, i) => <li key={i}>• {x}</li>)}</ul>
            </div>
          )}
          {!!data.scope?.outOfScope?.length && (
            <div>
              <div className="mb-2 text-[12px] font-semibold text-[var(--text-muted)] uppercase">Out of scope</div>
              <ul className="space-y-1 text-[13px]">{data.scope.outOfScope.map((x, i) => <li key={i}>• {x}</li>)}</ul>
            </div>
          )}
        </div>
      ) : null}

      {data.phases.map((p, i) => (
        <div key={p.name + i} className="rounded-[20px] border border-[var(--border-subtle)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[15px] font-semibold">
              {i + 1}. {p.name}
            </div>
            <div className="text-[12px] text-[var(--text-muted)]">
              {[p.startDate, p.endDate].filter(Boolean).join(' → ')}
              {p.durationWeeks ? ` · ${p.durationWeeks}w` : ''}
            </div>
          </div>
          {p.description && <p className="mt-1 text-[13px] text-[var(--text-muted)]">{p.description}</p>}
          {p.tasks.length > 0 && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="text-[11px] text-[var(--text-muted)]">
                  <tr>
                    <th className="py-1.5 pr-3 font-normal">Task</th>
                    <th className="py-1.5 pr-3 font-normal">Owner</th>
                    <th className="py-1.5 pr-3 font-normal">Est.</th>
                    <th className="py-1.5 pr-3 font-normal">Due</th>
                    <th className="py-1.5 pr-3 font-normal">Priority</th>
                    <th className="py-1.5 font-normal">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {p.tasks.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2 pr-3">
                        <div className="font-medium">{t.title}</div>
                        {t.description && <div className="text-[12px] text-[var(--text-muted)]">{t.description}</div>}
                        {!!t.dependsOn?.length && (
                          <div className="text-[11px] text-[var(--text-muted)]">Depends on: {t.dependsOn.join(', ')}</div>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-[var(--text-muted)]">{t.owner || '—'}</td>
                      <td className="py-2 pr-3">{t.estimateHours ? `${t.estimateHours}h` : '—'}</td>
                      <td className="py-2 pr-3 text-[var(--text-muted)]">{t.dueDate || '—'}</td>
                      <td className="py-2 pr-3">
                        <Chip value={t.priority} />
                      </td>
                      <td className="py-2">
                        <StatusDot status={t.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {(p.milestones.length > 0 || p.deliverables.length > 0) && (
            <div className="mt-3 flex flex-wrap gap-2 text-[12px]">
              {p.milestones.map((m, j) => (
                <span key={'m' + j} className="rounded-full bg-[#2563eb] px-3 py-1 text-white">
                  ◆ {m.title}
                  {m.dueDate ? ` · ${m.dueDate}` : ''}
                </span>
              ))}
              {p.deliverables.map((d, j) => (
                <span key={'d' + j} className="rounded-full bg-[var(--bg-elevated)] px-3 py-1">
                  {d}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}

      <div className="grid gap-4 lg:grid-cols-2">
        {data.risks.length > 0 && (
          <div className="rounded-[20px] bg-[var(--bg-elevated)] p-4">
            <div className="mb-2 text-[12px] font-semibold text-[var(--text-muted)] uppercase">Risks</div>
            <ul className="space-y-2 text-[13px]">
              {data.risks.map((r, i) => (
                <li key={i}>
                  <div className="flex items-center gap-2">
                    <Chip value={r.impact} /> <span className="font-medium">{r.risk}</span>
                  </div>
                  {r.mitigation && <div className="mt-0.5 pl-1 text-[12px] text-[var(--text-muted)]">Mitigation: {r.mitigation}</div>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="space-y-4 rounded-[20px] bg-[var(--bg-elevated)] p-4 text-[13px]">
          {data.team.length > 0 && (
            <div>
              <div className="mb-1 text-[12px] font-semibold text-[var(--text-muted)] uppercase">Team</div>
              {data.team.map((t, i) => (
                <div key={i}>
                  <b>{t.role}</b>
                  {t.name ? ` — ${t.name}` : ''}
                  {t.allocation ? ` (${t.allocation})` : ''}
                </div>
              ))}
            </div>
          )}
          {!!data.dependencies?.length && (
            <div>
              <div className="mb-1 text-[12px] font-semibold text-[var(--text-muted)] uppercase">Dependencies</div>
              <ul className="list-disc pl-4">{data.dependencies.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </div>
          )}
          {data.assumptions.length > 0 && (
            <div>
              <div className="mb-1 text-[12px] font-semibold text-[var(--text-muted)] uppercase">Assumptions</div>
              <ul className="list-disc pl-4">{data.assumptions.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </div>
          )}
          {data.openQuestions.length > 0 && (
            <div>
              <div className="mb-1 text-[12px] font-semibold text-[var(--text-muted)] uppercase">Open questions</div>
              <ul className="list-disc pl-4">{data.openQuestions.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </div>
          )}
          {!!data.nextSteps?.length && (
            <div>
              <div className="mb-1 text-[12px] font-semibold text-[var(--text-muted)] uppercase">Next steps</div>
              <ul className="list-disc pl-4">{data.nextSteps.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
