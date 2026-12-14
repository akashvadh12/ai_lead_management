/** Builds the sections of a project plan PDF in a chosen language (pure). */

import type { ProjectPlanData } from '../plans/types.ts';
import type { PdfSection } from './document.ts';
import { enumLabel, type PdfLabels } from './labels.ts';
import type { Tr } from './translate.ts';

function bullets(items: string[]): string {
  return items.filter((s) => s.trim()).map((s) => `• ${s.trim()}`).join('\n');
}

/** Sections of the plan. Free text passes through `tr`; headings and enum values come from `labels`. */
export function buildPlanPdfSections(plan: ProjectPlanData, labels: PdfLabels, tr: Tr): PdfSection[] {
  const tl = plan.timeline ?? {};
  const overview: string[] = [];
  if (plan.summary?.trim()) overview.push(tr('summary', plan.summary.trim()));
  const dates = [
    tl.startDate ? `${labels.startDate}: ${tl.startDate}` : '',
    tl.endDate ? `${labels.endDate}: ${tl.endDate}` : '',
    tl.totalDurationWeeks ? `${labels.duration}: ${tl.totalDurationWeeks} ${labels.weeks}` : '',
  ].filter(Boolean);
  if (dates.length) overview.push(dates.join(' · '));
  if (tl.notes?.trim()) overview.push(tr('timeline.notes', tl.notes.trim()));

  const sections: PdfSection[] = [
    { id: 'summary', title: labels.summary, text: overview.join('\n') },
    { id: 'objectives', title: labels.objectives, text: bullets((plan.objectives ?? []).map((o, i) => tr(`obj.${i}`, o))) },
  ];

  const scope = plan.scope;
  if (scope && (scope.inScope?.length || scope.outOfScope?.length)) {
    const lines: string[] = [];
    if (scope.inScope?.length) {
      lines.push(`${labels.inScope}:`, bullets(scope.inScope.map((x, i) => tr(`scope.in.${i}`, x))));
    }
    if (scope.outOfScope?.length) {
      lines.push(`${labels.outOfScope}:`, bullets(scope.outOfScope.map((x, i) => tr(`scope.out.${i}`, x))));
    }
    sections.push({ id: 'scope', title: labels.scope, text: lines.join('\n') });
  }

  (plan.phases ?? []).forEach((phase, pi) => {
    const lines: string[] = [];
    if (phase.description?.trim()) lines.push(tr(`ph.${pi}.d`, phase.description.trim()));
    const when = [
      phase.startDate ? `${labels.startDate}: ${phase.startDate}` : '',
      phase.endDate ? `${labels.endDate}: ${phase.endDate}` : '',
      phase.durationWeeks ? `${phase.durationWeeks} ${labels.weeks}` : '',
    ].filter(Boolean);
    if (when.length) lines.push(when.join(' · '));
    if (phase.milestones?.length) {
      lines.push(`${labels.milestones}:`);
      phase.milestones.forEach((m, mi) => {
        const md = m.description?.trim() ? ` — ${tr(`ph.${pi}.m.${mi}.d`, m.description.trim())}` : '';
        lines.push(`• ${tr(`ph.${pi}.m.${mi}`, m.title)}${m.dueDate ? ` (${m.dueDate})` : ''}${md}`);
      });
    }
    if (phase.tasks?.length) {
      lines.push(`${labels.tasks}:`);
      phase.tasks.forEach((t, ti) => {
        const meta = [
          t.owner ? `${labels.owner}: ${t.owner}` : '',
          t.dueDate ? `${labels.dueDate}: ${t.dueDate}` : '',
          t.estimateHours != null ? `${t.estimateHours} ${labels.hours}` : '',
          t.priority ? `${enumLabel(t.priority, labels)} ${labels.priority}` : '',
          t.status ? enumLabel(t.status, labels) : '',
          t.dependsOn?.length ? `${labels.dependencies}: ${t.dependsOn.join(', ')}` : '',
        ].filter(Boolean);
        const desc = t.description?.trim() ? ` — ${tr(`ph.${pi}.t.${ti}.d`, t.description.trim())}` : '';
        lines.push(`• ${t.id ? `${t.id} ` : ''}${tr(`ph.${pi}.t.${ti}`, t.title)}${desc}${meta.length ? ` [${meta.join(' · ')}]` : ''}`);
      });
    }
    if (phase.deliverables?.length) {
      lines.push(`${labels.deliverables}:`);
      phase.deliverables.forEach((d, di) => lines.push(`• ${tr(`ph.${pi}.dl.${di}`, d)}`));
    }
    sections.push({
      id: `phase-${pi}`,
      title: `${pi + 1}. ${tr(`ph.${pi}.n`, phase.name)}`,
      text: lines.join('\n'),
    });
  });

  sections.push(
    {
      id: 'deliverables',
      title: labels.deliverables,
      text: bullets(
        (plan.deliverables ?? []).map((d, i) => {
          const title = tr(`dl.${i}.t`, d.title);
          const desc = d.description?.trim() ? ` — ${tr(`dl.${i}.d`, d.description.trim())}` : '';
          return `${title}${desc}${d.dueDate ? ` (${d.dueDate})` : ''}`;
        }),
      ),
    },
    {
      id: 'team',
      title: labels.team,
      text: bullets(
        (plan.team ?? []).map((t, i) => {
          const role = tr(`team.${i}`, t.role);
          return `${role}${t.name ? ` — ${t.name}` : ''}${t.allocation ? ` (${t.allocation})` : ''}`;
        }),
      ),
    },
    {
      id: 'risks',
      title: labels.risks,
      text: bullets(
        (plan.risks ?? []).map((r, i) => {
          const meta = [
            r.impact ? `${labels.impact}: ${enumLabel(r.impact, labels)}` : '',
            r.likelihood ? `${labels.likelihood}: ${enumLabel(r.likelihood, labels)}` : '',
          ].filter(Boolean);
          const mit = r.mitigation?.trim() ? ` — ${labels.mitigation}: ${tr(`risk.${i}.m`, r.mitigation.trim())}` : '';
          const own = r.owner?.trim() ? ` (${labels.owner}: ${r.owner.trim()})` : '';
          return `${tr(`risk.${i}.r`, r.risk)}${meta.length ? ` [${meta.join(' · ')}]` : ''}${mit}${own}`;
        }),
      ),
    },
    {
      id: 'dependencies',
      title: labels.dependencies,
      text: bullets((plan.dependencies ?? []).map((x, i) => tr(`dep.${i}`, x))),
    },
    { id: 'assumptions', title: labels.assumptions, text: bullets((plan.assumptions ?? []).map((x, i) => tr(`as.${i}`, x))) },
    { id: 'questions', title: labels.openQuestions, text: bullets((plan.openQuestions ?? []).map((x, i) => tr(`oq.${i}`, x))) },
    { id: 'nextSteps', title: labels.nextSteps, text: bullets((plan.nextSteps ?? []).map((x, i) => tr(`ns.${i}`, x))) },
  );
  return sections.filter((s) => s.text.trim());
}
