import '../../../core/utils/formatters.dart';
import '../../../shared/pdf/pdf_document.dart';
import '../../../shared/pdf/pdf_labels.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../domain/project_plan.dart';

export '../../../shared/pdf/pdf_document.dart' show ExportSection;

String _bullets(Iterable<String> items) =>
    items.where((s) => s.trim().isNotEmpty).map((s) => '• ${s.trim()}').join('\n');

/// The language a plan was generated in.
MeetingLanguage planLanguage(ProjectPlan plan) => switch (plan.language) {
  'hi' => MeetingLanguage.hindi,
  'hinglish' => MeetingLanguage.hinglish,
  _ => MeetingLanguage.english,
};

/// Languages a plan PDF can be written in.
const planExportLanguages = [MeetingLanguage.english, MeetingLanguage.hindi, MeetingLanguage.hinglish];

/// Sections of the plan PDF in [language]. Headings, dates and priority /
/// status words come from [PdfLabels]; free text goes through [tr], which
/// leaves it unchanged for [identityTr]. Empty sections are left out. Keep in
/// sync with `admin_web/src/lib/pdf/plan.ts`.
List<ExportSection> buildPlanExportSections(ProjectPlan plan, MeetingLanguage language, {PdfTr tr = identityTr}) {
  final labels = PdfLabels.of(language);
  final overview = <String>[if (plan.summary.trim().isNotEmpty) tr('summary', plan.summary.trim())];
  final dates = [
    if (plan.startDate.isNotEmpty) '${labels.startDate}: ${plan.startDate}',
    if (plan.endDate.isNotEmpty) '${labels.endDate}: ${plan.endDate}',
    if ((plan.totalWeeks ?? 0) > 0) '${labels.duration}: ${plan.totalWeeks} ${labels.weeks}',
  ];
  if (dates.isNotEmpty) overview.add(dates.join(' · '));
  if (plan.timelineNotes.trim().isNotEmpty) overview.add(tr('timeline.notes', plan.timelineNotes.trim()));

  final sections = <ExportSection>[
    ExportSection(id: 'summary', title: labels.summary, text: overview.join('\n')),
    ExportSection(
      id: 'objectives',
      title: labels.objectives,
      text: _bullets([for (final (i, o) in plan.objectives.indexed) tr('obj.$i', o)]),
    ),
  ];

  if (plan.inScope.isNotEmpty || plan.outOfScope.isNotEmpty) {
    final lines = <String>[];
    if (plan.inScope.isNotEmpty) {
      lines
        ..add('${labels.inScope}:')
        ..add(_bullets([for (final (i, x) in plan.inScope.indexed) tr('scope.in.$i', x)]));
    }
    if (plan.outOfScope.isNotEmpty) {
      lines
        ..add('${labels.outOfScope}:')
        ..add(_bullets([for (final (i, x) in plan.outOfScope.indexed) tr('scope.out.$i', x)]));
    }
    sections.add(ExportSection(id: 'scope', title: labels.scope, text: lines.join('\n')));
  }

  for (final (pi, phase) in plan.phases.indexed) {
    final lines = <String>[];
    if (phase.description.trim().isNotEmpty) lines.add(tr('ph.$pi.d', phase.description.trim()));
    final when = [
      if (phase.startDate.isNotEmpty) '${labels.startDate}: ${phase.startDate}',
      if (phase.endDate.isNotEmpty) '${labels.endDate}: ${phase.endDate}',
      if ((phase.durationWeeks ?? 0) > 0) '${phase.durationWeeks} ${labels.weeks}',
    ];
    if (when.isNotEmpty) lines.add(when.join(' · '));
    if (phase.milestoneItems.isNotEmpty) {
      lines.add('${labels.milestones}:');
      for (final (mi, m) in phase.milestoneItems.indexed) {
        final md = m.description.trim().isEmpty ? '' : ' — ${tr('ph.$pi.m.$mi.d', m.description.trim())}';
        lines.add('• ${tr('ph.$pi.m.$mi', m.title)}${m.dueDate.isEmpty ? '' : ' (${m.dueDate})'}$md');
      }
    }
    if (phase.tasks.isNotEmpty) {
      lines.add('${labels.tasks}:');
      for (final (ti, t) in phase.tasks.indexed) {
        final meta = [
          if (t.owner.isNotEmpty) '${labels.owner}: ${t.owner}',
          if (t.dueDate.isNotEmpty) '${labels.dueDate}: ${t.dueDate}',
          if (t.estimateHours != null) '${t.estimateHours} ${labels.hours}',
          if (t.priority.isNotEmpty) '${labels.enumValue(t.priority)} ${labels.priority}',
          if (t.status.isNotEmpty) labels.enumValue(t.status),
          if (t.dependsOn.isNotEmpty) '${labels.dependencies}: ${t.dependsOn.join(', ')}',
        ];
        final desc = t.description.trim().isEmpty ? '' : ' — ${tr('ph.$pi.t.$ti.d', t.description.trim())}';
        lines.add(
          '• ${t.id.isEmpty ? '' : '${t.id} '}${tr('ph.$pi.t.$ti', t.title)}$desc${meta.isEmpty ? '' : ' [${meta.join(' · ')}]'}',
        );
      }
    }
    if (phase.deliverables.isNotEmpty) {
      lines.add('${labels.deliverables}:');
      for (final (di, d) in phase.deliverables.indexed) {
        lines.add('• ${tr('ph.$pi.dl.$di', d)}');
      }
    }
    sections.add(
      ExportSection(id: 'phase-$pi', title: '${pi + 1}. ${tr('ph.$pi.n', phase.name)}', text: lines.join('\n')),
    );
  }

  sections.addAll([
    ExportSection(
      id: 'deliverables',
      title: labels.deliverables,
      text: _bullets([
        for (final (i, d) in plan.deliverables.indexed)
          '${tr('dl.$i.t', d.title)}${d.description.trim().isEmpty ? '' : ' — ${tr('dl.$i.d', d.description.trim())}'}${d.dueDate.isEmpty ? '' : ' (${d.dueDate})'}',
      ]),
    ),
    ExportSection(
      id: 'team',
      title: labels.team,
      text: _bullets([
        for (final (i, t) in plan.team.indexed)
          '${tr('team.$i', t.role)}${t.name.isEmpty ? '' : ' — ${t.name}'}${t.allocation.isEmpty ? '' : ' (${t.allocation})'}',
      ]),
    ),
    ExportSection(
      id: 'risks',
      title: labels.risks,
      text: _bullets([
        for (final (i, r) in plan.risks.indexed)
          () {
            final meta = [
              if (r.impact.isNotEmpty) '${labels.impact}: ${labels.enumValue(r.impact)}',
              if (r.likelihood.isNotEmpty) '${labels.likelihood}: ${labels.enumValue(r.likelihood)}',
            ];
            final mit = r.mitigation.trim().isEmpty
                ? ''
                : ' — ${labels.mitigation}: ${tr('risk.$i.m', r.mitigation.trim())}';
            final own = r.owner.trim().isEmpty ? '' : ' (${labels.owner}: ${r.owner.trim()})';
            return '${tr('risk.$i.r', r.risk)}${meta.isEmpty ? '' : ' [${meta.join(' · ')}]'}$mit$own';
          }(),
      ]),
    ),
    ExportSection(
      id: 'dependencies',
      title: labels.dependencies,
      text: _bullets([for (final (i, x) in plan.dependencies.indexed) tr('dep.$i', x)]),
    ),
    ExportSection(
      id: 'assumptions',
      title: labels.assumptions,
      text: _bullets([for (final (i, x) in plan.assumptions.indexed) tr('as.$i', x)]),
    ),
    ExportSection(
      id: 'questions',
      title: labels.openQuestions,
      text: _bullets([for (final (i, x) in plan.openQuestions.indexed) tr('oq.$i', x)]),
    ),
    ExportSection(
      id: 'nextSteps',
      title: labels.nextSteps,
      text: _bullets([for (final (i, x) in plan.nextSteps.indexed) tr('ns.$i', x)]),
    ),
  ]);
  return [
    for (final s in sections)
      if (s.text.trim().isNotEmpty) s,
  ];
}

/// Title, subtitle and footer of the plan PDF, written in [language].
({String title, String subtitle, String footer}) planPdfHeader(ProjectPlan plan, String brandName, MeetingLanguage language) {
  final labels = PdfLabels.of(language);
  final subtitle = [
    '${labels.version} ${plan.version}',
    if (plan.projectName.isNotEmpty) plan.projectName,
    if (plan.createdAt != null) Formatters.date(plan.createdAt!),
    labels.enumValue(plan.status),
  ].join(' · ');
  return (title: plan.title.isEmpty ? labels.plan : plan.title, subtitle: subtitle, footer: '${labels.plan} · $brandName');
}

/// The plan document for the platform PDF renderer, written in [language].
String buildPlanExportHtml({
  required ProjectPlan plan,
  required List<ExportSection> sections,
  required String brandName,
  required MeetingLanguage language,
  String? logoBase64Png,
  PdfFonts? fonts,
}) {
  final head = planPdfHeader(plan, brandName, language);
  return buildDocumentHtml(
    title: head.title,
    subtitle: head.subtitle,
    brandName: brandName,
    footer: head.footer,
    langTag: pdfLangTag(language),
    sections: sections,
    logoBase64Png: logoBase64Png,
    fonts: fonts,
  );
}

/// A safe file name such as `Plan_Hospital_App_v2_Hindi.pdf`; Hindi titles keep their letters.
String planExportFileName(ProjectPlan plan, MeetingLanguage language) => pdfFileName(
  plan.title.isNotEmpty ? plan.title : plan.projectName,
  'v${plan.version}_${language.label}',
  fallback: 'Plan',
);
