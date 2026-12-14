import type { ProjectPlanData } from './types.ts';
import { planStats } from './types.ts';

/** Plain-text + HTML renderers for plans and analyses (pure; used for email and in-app messages). */

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderPlanText(plan: ProjectPlanData, opts: { projectName?: string; version?: number } = {}): string {
  const st = planStats(plan);
  const out: string[] = [];
  out.push(`${plan.title}${opts.version ? ` (v${opts.version})` : ''}`);
  if (opts.projectName) out.push(`Project: ${opts.projectName}`);
  out.push(`${st.phases} phases · ${st.tasks} tasks · ~${st.estimateHours}h estimated · ${st.risks} risks`);
  if (plan.timeline.startDate || plan.timeline.endDate) {
    out.push(`Timeline: ${plan.timeline.startDate ?? '?'} → ${plan.timeline.endDate ?? '?'}`);
  }
  if (plan.summary) out.push('', plan.summary);
  if (plan.objectives.length) out.push('', 'Objectives:', ...plan.objectives.map((o) => `- ${o}`));
  if (plan.scope?.inScope?.length) out.push('', 'In scope:', ...plan.scope.inScope.map((o) => `- ${o}`));
  if (plan.scope?.outOfScope?.length) out.push('', 'Out of scope:', ...plan.scope.outOfScope.map((o) => `- ${o}`));
  plan.phases.forEach((phase, i) => {
    out.push('', `Phase ${i + 1}: ${phase.name}${phase.startDate ? ` (${phase.startDate} → ${phase.endDate ?? '?'})` : ''}`);
    if (phase.description) out.push(phase.description);
    phase.milestones.forEach((m) => out.push(`  ◆ ${m.title}${m.dueDate ? ` — ${m.dueDate}` : ''}${m.description ? ` — ${m.description}` : ''}`));
    phase.tasks.forEach((t) => {
      out.push(
        `  • [${t.id}] ${t.title}${t.owner ? ` — ${t.owner}` : ''}${t.estimateHours ? `, ${t.estimateHours}h` : ''}${t.dueDate ? `, due ${t.dueDate}` : ''}${t.dependsOn?.length ? `, depends on ${t.dependsOn.join(', ')}` : ''}`,
      );
      if (t.description) out.push(`      ${t.description}`);
    });
    if (phase.deliverables.length) out.push(`  Deliverables: ${phase.deliverables.join('; ')}`);
  });
  if (plan.risks.length) {
    out.push('', 'Risks:');
    plan.risks.forEach((r) => out.push(`- [${r.impact}] ${r.risk}${r.mitigation ? ` → ${r.mitigation}` : ''}`));
  }
  if (plan.dependencies?.length) out.push('', 'Dependencies:', ...plan.dependencies.map((d) => `- ${d}`));
  if (plan.openQuestions.length) out.push('', 'Open questions:', ...plan.openQuestions.map((q) => `- ${q}`));
  if (plan.nextSteps?.length) out.push('', 'Next steps:', ...plan.nextSteps.map((q) => `- ${q}`));
  return out.join('\n');
}

export function renderPlanHtml(plan: ProjectPlanData, opts: { projectName?: string; version?: number; message?: string; senderName?: string } = {}): string {
  const st = planStats(plan);
  const td = 'padding:6px 8px;border-bottom:1px solid #eee;font-size:13px;vertical-align:top';
  const phases = plan.phases
    .map(
      (phase, i) => `
    <h3 style="margin:24px 0 6px;font-size:16px">Phase ${i + 1}: ${esc(phase.name)}
      <span style="color:#6b7280;font-weight:400;font-size:13px">${esc(phase.startDate ?? '')}${phase.endDate ? ` → ${esc(phase.endDate)}` : ''}</span></h3>
    ${phase.description ? `<p style="margin:0 0 8px;color:#374151">${esc(phase.description)}</p>` : ''}
    ${phase.milestones.length ? `<p style="margin:0 0 8px">${phase.milestones.map((m) => `◆ <b>${esc(m.title)}</b>${m.dueDate ? ` (${esc(m.dueDate)})` : ''}`).join('<br/>')}</p>` : ''}
    <table style="width:100%;border-collapse:collapse">
      <tr style="background:#f3f4f6"><th style="${td};text-align:left">Task</th><th style="${td};text-align:left">Owner</th><th style="${td};text-align:right">Est.</th><th style="${td};text-align:left">Due</th></tr>
      ${phase.tasks.map((t) => `<tr><td style="${td}">${esc(t.id)} · ${esc(t.title)}${t.description ? `<div style="color:#6b7280;font-size:12px">${esc(t.description)}</div>` : ''}${t.dependsOn?.length ? `<div style="color:#6b7280;font-size:12px">Depends on: ${esc(t.dependsOn.join(', '))}</div>` : ''}</td><td style="${td}">${esc(t.owner ?? '—')}</td><td style="${td};text-align:right">${t.estimateHours ?? '—'}h</td><td style="${td}">${esc(t.dueDate ?? '—')}</td></tr>`).join('')}
    </table>`,
    )
    .join('');
  return `<!doctype html><html><body style="font-family:Inter,Segoe UI,Arial,sans-serif;color:#111827;background:#eef0f3;padding:24px">
  <div style="max-width:760px;margin:0 auto;background:#fff;border-radius:20px;padding:28px">
    <div style="font-weight:700;font-size:13px;color:#3b82f6;letter-spacing:.04em">RESILIENCESOFT BRIEFLY AI · PROJECT PLAN</div>
    <h1 style="margin:6px 0 4px;font-size:24px">${esc(plan.title)}${opts.version ? ` <span style="color:#6b7280;font-size:16px">v${opts.version}</span>` : ''}</h1>
    ${opts.projectName ? `<div style="color:#6b7280">${esc(opts.projectName)}</div>` : ''}
    ${opts.message ? `<p style="background:#f3f4f6;border-radius:12px;padding:12px 14px">${esc(opts.message)}${opts.senderName ? `<br/><span style="color:#6b7280">— ${esc(opts.senderName)}</span>` : ''}</p>` : ''}
    <p style="color:#374151">${st.phases} phases · ${st.tasks} tasks · ~${st.estimateHours}h estimated · ${st.risks} risks</p>
    ${plan.summary ? `<p>${esc(plan.summary)}</p>` : ''}
    ${
      plan.scope?.inScope?.length || plan.scope?.outOfScope?.length
        ? `${plan.scope?.inScope?.length ? `<h3 style="margin:24px 0 6px">In scope</h3><ul>${plan.scope.inScope.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${plan.scope?.outOfScope?.length ? `<h3 style="margin:24px 0 6px">Out of scope</h3><ul>${plan.scope.outOfScope.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}`
        : ''
    }
    ${phases}
    ${plan.risks.length ? `<h3 style="margin:24px 0 6px">Risks</h3><ul>${plan.risks.map((r) => `<li><b>[${esc(r.impact)}]</b> ${esc(r.risk)}${r.mitigation ? ` — <i>${esc(r.mitigation)}</i>` : ''}</li>`).join('')}</ul>` : ''}
    ${plan.dependencies?.length ? `<h3 style="margin:24px 0 6px">Dependencies</h3><ul>${plan.dependencies.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>` : ""}
    ${plan.openQuestions.length ? `<h3 style="margin:24px 0 6px">Open questions</h3><ul>${plan.openQuestions.map((q) => `<li>${esc(q)}</li>`).join('')}</ul>` : ''}
    ${plan.nextSteps?.length ? `<h3 style="margin:24px 0 6px">Next steps</h3><ul>${plan.nextSteps.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>` : ""}
  </div></body></html>`;
}

/** Meeting analysis → text (used when sending an analysis to members). */
export function renderAnalysisText(analysis: Record<string, unknown>, opts: { meetingTitle?: string; projectName?: string } = {}): string {
  const list = (key: string, label: string) => {
    const v = analysis[key];
    if (!Array.isArray(v) || !v.length) return [];
    return [
      '',
      `${label}:`,
      ...v.map((x) =>
        typeof x === 'string'
          ? `- ${x}`
          : `- ${String((x as Record<string, unknown>).title ?? (x as Record<string, unknown>).task ?? JSON.stringify(x))}${(x as Record<string, unknown>).owner ? ` — ${String((x as Record<string, unknown>).owner)}` : ''}`,
      ),
    ];
  };
  return [
    `Meeting analysis: ${String(analysis.title ?? opts.meetingTitle ?? 'Meeting')}`,
    opts.projectName ? `Project: ${opts.projectName}` : '',
    '',
    String(analysis.summary ?? ''),
    ...list('keyPoints', 'Key points'),
    ...list('requirements', 'Requirements'),
    ...list('decisions', 'Decisions'),
    ...list('actionItems', 'Action items'),
    ...list('risks', 'Risks'),
    ...list('pendingQuestions', 'Open questions'),
  ]
    .filter((l, i, arr) => !(l === '' && arr[i - 1] === ''))
    .join('\n')
    .trim();
}

export function textToHtml(text: string, heading?: string): string {
  return `<!doctype html><html><body style="font-family:Inter,Segoe UI,Arial,sans-serif;background:#eef0f3;padding:24px">
  <div style="max-width:760px;margin:0 auto;background:#fff;border-radius:20px;padding:28px;white-space:pre-wrap;font-size:14px;color:#111827">${heading ? `<div style="font-weight:700;font-size:13px;color:#3b82f6;letter-spacing:.04em;margin-bottom:8px">${esc(heading)}</div>` : ''}${esc(text)}</div></body></html>`;
}
