import type { MeetingAnalysisData } from '@/lib/ai/types';

/** The parts of the analysis the app shows that are not lists of requirements, actions or decisions. */
export function AnalysisDetailSections({ analysis: a }: { analysis: MeetingAnalysisData }) {
  const budget = a.budget?.discussed
    ? [a.budget.amount != null ? `${a.budget.currency || 'INR'} ${a.budget.amount.toLocaleString('en-IN')}` : '', a.budget.notes]
        .filter(Boolean)
        .join(' — ')
    : '';
  const sections: Array<[string, string[]]> = [
    ['Project Overview', [a.projectOverview ?? '']],
    ['Client Objectives', a.clientObjectives ?? []],
    [
      'Budget & Timeline',
      [
        budget && `Budget: ${budget}`,
        a.timeline?.deadline && `Deadline: ${a.timeline.deadline}`,
        a.timeline?.notes && `Timeline: ${a.timeline.notes}`,
      ].map((x) => x || ''),
    ],
    ['Deliverables', a.deliverables ?? []],
    ['Technology Stack', a.technologyStack ?? []],
    ['Integrations', a.integrations ?? []],
    ['Design Preferences', a.designPreferences ?? []],
    ['Risks', a.risks ?? []],
    ['Dependencies', a.dependencies ?? []],
    ['Scope Changes', a.scopeChanges ?? []],
  ];

  return (
    <>
      {sections.map(([title, raw]) => {
        const items = raw.filter(Boolean);
        if (!items.length) return null;
        return (
          <div key={title} className="rounded-xl border border-[var(--border-subtle)] p-4">
            <div className="mb-2 text-xs font-bold uppercase text-[var(--text-muted)]">{title}</div>
            <ul className={`space-y-1 text-[var(--text-primary)] ${items.length > 1 ? 'list-disc pl-5' : ''}`}>
              {items.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}
