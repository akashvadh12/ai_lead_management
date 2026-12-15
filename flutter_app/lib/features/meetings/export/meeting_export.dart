import '../../../core/utils/formatters.dart';
import '../../../shared/pdf/pdf_document.dart';
import '../../../shared/pdf/pdf_labels.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../../ai_analysis/domain/meeting_analysis.dart';
import '../../ai_analysis/domain/transcript.dart';
import '../domain/meeting.dart';

export '../../../shared/pdf/pdf_document.dart' show ExportSection, pdfFileName;

/// Who the PDF is for.
enum ExportVersion {
  client('client', 'Client', 'Summary, decisions, agreed requirements and next steps. No internal notes.'),
  team('team', 'Team', 'Everything for developers and employees, including risks and tech.');

  const ExportVersion(this.key, this.label, this.description);
  final String key;
  final String label;
  final String description;
}

String _bullets(Iterable<String> items) =>
    items.where((s) => s.trim().isNotEmpty).map((s) => '• ${s.trim()}').join('\n');

/// The language a stored transcript says it is in (`hi`, `Hindi`, `hinglish` …).
MeetingLanguage _languageOf(Transcript t) {
  final l = t.language.trim().toLowerCase();
  if (l.contains('hinglish')) return MeetingLanguage.hinglish;
  if (l == 'hi' || l.startsWith('hi-') || l.contains('hindi') || l.contains('devanagari')) return MeetingLanguage.hindi;
  return MeetingLanguage.english;
}

/// The transcript for the PDF language, or the meeting's own transcript when
/// that language has not been generated (its real language is reported so the
/// heading never claims the wrong one).
({String text, MeetingLanguage language}) _transcriptFor(Meeting m, MeetingLanguage wanted) {
  final exact = m.transcripts[wanted];
  if (exact != null && !exact.isEmpty) return (text: exact.fullText, language: wanted);
  final fallback = m.transcript ?? (m.transcripts.isEmpty ? null : m.transcripts.values.first);
  if (fallback == null || fallback.isEmpty) return (text: '', language: wanted);
  return (text: fallback.toPromptText(), language: _languageOf(fallback));
}

/// Languages the PDF can be written in. Any of them can be chosen: the
/// insights are translated on demand, the transcript uses the matching saved
/// transcript when there is one.
List<MeetingLanguage> exportLanguages(Meeting m) => transcriptLanguages;

/// Does [m] have a transcript that could be added to the PDF?
bool meetingHasTranscript(Meeting m) => _transcriptFor(m, MeetingLanguage.english).text.trim().isNotEmpty;

/// Sections for [version], written in [language]. Headings, labels and
/// priority / status words come from [PdfLabels]; free text goes through [tr]
/// (the translation step) and is left as-is when [tr] is [identityTr]. Empty
/// sections are left out. The transcript is never part of the list unless
/// [includeTranscript] is true (the person exporting asked for it).
List<ExportSection> buildExportSections(
  Meeting m,
  ExportVersion version,
  MeetingLanguage language, {
  PdfTr tr = identityTr,
  bool includeTranscript = false,
}) {
  final labels = PdfLabels.of(language);
  final a = m.analysis ?? const MeetingAnalysis();
  final team = version == ExportVersion.team;
  List<String> list(String key, Iterable<String> items) => [for (final (i, s) in items.indexed) tr('$key.$i', s)];

  final reqs = <String>[];
  for (final (i, r) in a.requirements.indexed) {
    if (!team && !r.confirmed) continue;
    final title = tr('req.$i.t', r.title);
    final desc = r.description.isEmpty ? '' : ' — ${tr('req.$i.d', r.description)}';
    final meta = team
        ? ' (${r.confirmed ? labels.confirmed : labels.suggested}, ${labels.enumValue(r.priority).toLowerCase()} ${labels.priority})'
        : '';
    reqs.add('$title$desc$meta');
  }
  final actions = [
    for (final (i, x) in a.actionItems.indexed)
      '${tr('act.$i', x.task)}${x.owner.isEmpty ? '' : ' — ${x.owner}'}${x.dueDate.isEmpty ? '' : ' (${labels.due} ${x.dueDate})'}',
  ];
  final timeline = [
    if (a.timeline.deadline.isNotEmpty) '${labels.deadline}: ${tr('timeline.deadline', a.timeline.deadline)}',
    if (a.timeline.notes.isNotEmpty) tr('timeline.notes', a.timeline.notes),
    if (team && a.budget.discussed)
      '${labels.budget}: ${[if (a.budget.amount != null) '${a.budget.currency} ${a.budget.amount}'.trim(), if (a.budget.notes.isNotEmpty) tr('budget.notes', a.budget.notes)].join(' — ')}',
  ];
  final transcript = _transcriptFor(m, language);
  final candidates = <(String, String, String, bool)>[
    ('summary', labels.summary, a.summary.trim().isEmpty ? '' : tr('summary', a.summary.trim()), true),
    if (team) ('keyPoints', labels.keyPoints, _bullets(list('kp', a.keyPoints)), true),
    if (team) ('objectives', labels.objectives, _bullets(list('obj', a.clientObjectives)), true),
    ('decisions', labels.decisions, _bullets(list('dec', a.decisions)), true),
    ('requirements', team ? labels.requirements : labels.agreedRequirements, _bullets(reqs), true),
    if (team) ('tech', labels.tech, _bullets(list('tech', a.technologyStack)), true),
    if (team) ('integrations', labels.integrations, _bullets(list('int', a.integrations)), true),
    if (team) ('design', labels.design, _bullets(list('des', a.designPreferences)), true),
    ('deliverables', labels.deliverables, _bullets(list('del', a.deliverables)), true),
    ('timeline', team ? labels.timelineBudget : labels.timeline, _bullets(timeline), true),
    ('actions', labels.actions, _bullets(actions), true),
    ('questions', team ? labels.openQuestions : labels.nextSteps, _bullets(list('q', a.pendingQuestions)), true),
    if (team) ('risks', labels.risks, _bullets(list('risk', a.risks)), true),
    if (team) ('dependencies', labels.dependencies, _bullets(list('dep', a.dependencies)), true),
    if (team) ('scope', labels.scopeChanges, _bullets(list('scope', a.scopeChanges)), true),
    if (includeTranscript) ('transcript', '${labels.transcript} (${labels.languageName(transcript.language)})', transcript.text, true),
  ];
  return [
    for (final c in candidates)
      if (c.$3.trim().isNotEmpty) ExportSection(id: c.$1, title: c.$2, text: c.$3, enabled: c.$4),
  ];
}

/// Title, subtitle and footer of the meeting PDF, written in [language].
({String title, String subtitle, String footer}) meetingPdfHeader(
  Meeting meeting,
  ExportVersion version,
  String brandName,
  MeetingLanguage language,
) {
  final labels = PdfLabels.of(language);
  final subtitle = [
    Formatters.date(meeting.createdAt),
    if (meeting.link.projectName.isNotEmpty) meeting.link.projectName,
    if (meeting.link.leadName.isNotEmpty) meeting.link.leadName,
  ].join(' · ');
  return (
    title: meeting.title,
    subtitle: subtitle,
    footer: '${version == ExportVersion.client ? labels.preparedForClient : labels.internalTeam} · $brandName',
  );
}

/// The document handed to the platform PDF renderer, written in [language].
/// Only enabled sections with text are included.
String buildExportHtml({
  required Meeting meeting,
  required ExportVersion version,
  required List<ExportSection> sections,
  required String brandName,
  MeetingLanguage language = MeetingLanguage.english,
  String? logoBase64Png,
  PdfFonts? fonts,
}) {
  final head = meetingPdfHeader(meeting, version, brandName, language);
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

/// A safe file name such as `Kickoff_client_English.pdf` or `अस्पताल_ऐप_client_Hindi.pdf`.
String exportFileName(Meeting m, ExportVersion version, MeetingLanguage language) =>
    pdfFileName(m.title, '${version.key}_${language.label}', fallback: 'Meeting');
