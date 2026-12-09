import 'dart:convert';

import '../../../core/utils/formatters.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../../ai_analysis/domain/meeting_analysis.dart';
import '../domain/meeting.dart';

/// Who the PDF is for.
enum ExportVersion {
  client('client', 'Client', 'Summary, decisions, agreed requirements and next steps. No internal notes.'),
  team('team', 'Team', 'Everything for developers and employees, including risks, tech and the full transcript.');

  const ExportVersion(this.key, this.label, this.description);
  final String key;
  final String label;
  final String description;
}

/// One block of the PDF. [text] is editable before export; lines starting
/// with "• " become a bulleted list.
class ExportSection {
  ExportSection({required this.id, required this.title, required this.text, this.enabled = true});

  final String id;
  final String title;
  String text;
  bool enabled;
}

String _bullets(Iterable<String> items) =>
    items.where((s) => s.trim().isNotEmpty).map((s) => '• ${s.trim()}').join('\n');

String _transcriptText(Meeting m, MeetingLanguage language) {
  final t = m.transcriptIn(language);
  if (t == null || t.isEmpty) return '';
  return m.transcripts.containsKey(language) ? t.fullText : t.toPromptText();
}

/// Languages this meeting has a transcript for (in display order).
List<MeetingLanguage> exportLanguages(Meeting m) => [
      for (final l in transcriptLanguages)
        if (m.transcripts.containsKey(l)) l,
      if (m.transcripts.isEmpty && m.transcript != null) MeetingLanguage.english,
    ];

/// Sections for [version]. Empty sections are left out. The insights are
/// written in English; [language] picks which transcript is included.
List<ExportSection> buildExportSections(Meeting m, ExportVersion version, MeetingLanguage language) {
  final a = m.analysis ?? const MeetingAnalysis();
  final team = version == ExportVersion.team;
  final reqs = [
    for (final r in a.requirements)
      if (team || r.confirmed)
        team
            ? '${r.title}${r.description.isEmpty ? '' : ' — ${r.description}'} (${r.confirmed ? 'confirmed' : 'suggested'}, ${r.priority} priority)'
            : '${r.title}${r.description.isEmpty ? '' : ' — ${r.description}'}',
  ];
  final actions = [
    for (final x in a.actionItems)
      '${x.task}${x.owner.isEmpty ? '' : ' — ${x.owner}'}${x.dueDate.isEmpty ? '' : ' (due ${x.dueDate})'}',
  ];
  final timeline = [
    if (a.timeline.deadline.isNotEmpty) 'Deadline: ${a.timeline.deadline}',
    if (a.timeline.notes.isNotEmpty) a.timeline.notes,
    if (team && a.budget.discussed)
      'Budget: ${[
        if (a.budget.amount != null) '${a.budget.currency} ${a.budget.amount}'.trim(),
        if (a.budget.notes.isNotEmpty) a.budget.notes,
      ].join(' — ')}',
  ];
  final candidates = <(String, String, String, bool)>[
    ('summary', 'Summary', a.summary, true),
    if (team) ('keyPoints', 'Key points', _bullets(a.keyPoints), true),
    if (team) ('objectives', 'Client objectives', _bullets(a.clientObjectives), true),
    ('decisions', 'Decisions', _bullets(a.decisions), true),
    ('requirements', team ? 'Requirements' : 'Agreed requirements', _bullets(reqs), true),
    if (team) ('tech', 'Technology stack', _bullets(a.technologyStack), true),
    if (team) ('integrations', 'Integrations', _bullets(a.integrations), true),
    if (team) ('design', 'Design preferences', _bullets(a.designPreferences), true),
    ('deliverables', 'Deliverables', _bullets(a.deliverables), true),
    ('timeline', team ? 'Timeline and budget' : 'Timeline', _bullets(timeline), true),
    ('actions', 'Action items', _bullets(actions), true),
    ('questions', team ? 'Open questions' : 'Next steps to confirm', _bullets(a.pendingQuestions), true),
    if (team) ('risks', 'Risks', _bullets(a.risks), true),
    if (team) ('dependencies', 'Dependencies', _bullets(a.dependencies), true),
    if (team) ('scope', 'Scope changes', _bullets(a.scopeChanges), true),
    ('transcript', 'Transcript (${language.label})', _transcriptText(m, language), team),
  ];
  return [
    for (final c in candidates)
      if (c.$3.trim().isNotEmpty) ExportSection(id: c.$1, title: c.$2, text: c.$3, enabled: c.$4),
  ];
}

const _esc = HtmlEscape();

/// Turns text into paragraphs and bullet lists.
String _blockHtml(String text) {
  final out = StringBuffer();
  var inList = false;
  for (final raw in text.split('\n')) {
    final line = raw.trimRight();
    if (line.trim().isEmpty) {
      if (inList) {
        out.write('</ul>');
        inList = false;
      }
      continue;
    }
    final bullet = line.trimLeft().startsWith('• ') || line.trimLeft().startsWith('- ');
    if (bullet) {
      if (!inList) {
        out.write('<ul>');
        inList = true;
      }
      out.write('<li>${_esc.convert(line.trimLeft().substring(2).trim())}</li>');
    } else {
      if (inList) {
        out.write('</ul>');
        inList = false;
      }
      out.write('<p>${_esc.convert(line)}</p>');
    }
  }
  if (inList) out.write('</ul>');
  return out.toString();
}

/// The document handed to the platform PDF renderer. Only enabled sections
/// with text are included. The system renderer shapes Hindi (Devanagari)
/// correctly, which the pure-Dart PDF writer cannot.
String buildExportHtml({
  required Meeting meeting,
  required ExportVersion version,
  required List<ExportSection> sections,
  required String brandName,
  String? logoBase64Png,
}) {
  final subtitle = [
    Formatters.date(meeting.createdAt),
    if (meeting.link.projectName.isNotEmpty) meeting.link.projectName,
    if (meeting.link.leadName.isNotEmpty) meeting.link.leadName,
  ].join(' · ');
  final body = StringBuffer();
  for (final s in sections) {
    if (!s.enabled || s.text.trim().isEmpty) continue;
    final isTranscript = s.id == 'transcript';
    body.write('<section class="${isTranscript ? 'transcript' : ''}"><h2>${_esc.convert(s.title)}</h2>${_blockHtml(s.text)}</section>');
  }
  return '''<!DOCTYPE html>
<html><head><meta charset="utf-8">
<style>
@page { margin: 18mm 16mm; }
body { font-family: 'Noto Sans', 'Noto Sans Devanagari', 'Roboto', Arial, sans-serif; color: #1b1428; font-size: 11.5pt; line-height: 1.5; }
header { display: flex; align-items: center; gap: 14px; padding-bottom: 14px; border-bottom: 3px solid #6a2de0; margin-bottom: 18px; }
header img { width: 52px; height: 52px; }
.brand { color: #6a2de0; font-weight: 700; font-size: 10pt; letter-spacing: .04em; text-transform: uppercase; }
h1 { margin: 2px 0 2px; font-size: 21pt; line-height: 1.2; }
.sub { color: #5f5a72; font-size: 10pt; }
h2 { color: #6a2de0; font-size: 13pt; margin: 20px 0 6px; padding-bottom: 3px; border-bottom: 1px solid #e7e4ef; }
p { margin: 4px 0; }
ul { margin: 4px 0 4px 18px; padding: 0; }
li { margin: 3px 0; }
section { page-break-inside: auto; }
.transcript p { font-size: 10.5pt; white-space: pre-wrap; }
footer { margin-top: 28px; color: #9a96ad; font-size: 9pt; border-top: 1px solid #e7e4ef; padding-top: 8px; }
</style></head><body>
<header>
${logoBase64Png == null ? '' : '<img src="data:image/png;base64,$logoBase64Png">'}
<div><div class="brand">${_esc.convert(brandName)}</div><h1>${_esc.convert(meeting.title)}</h1><div class="sub">${_esc.convert(subtitle)}</div></div>
</header>
$body
<footer>${version == ExportVersion.client ? 'Prepared for the client' : 'Internal — for the project team'} · ${_esc.convert(brandName)}</footer>
</body></html>''';
}

/// A safe file name such as `Kickoff_client_English.pdf`.
String exportFileName(Meeting m, ExportVersion version, MeetingLanguage language) {
  final base = m.title.replaceAll(RegExp(r'[^A-Za-z0-9]+'), '_').replaceAll(RegExp(r'^_+|_+$'), '');
  return '${base.isEmpty ? 'Meeting' : base}_${version.key}_${language.label}.pdf';
}
