import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../app/app_config.dart';
import '../../../shared/pdf/export_sections_editor.dart';
import '../../../shared/pdf/pdf_document.dart';
import '../../../shared/pdf/pdf_labels.dart';
import '../../../shared/pdf/pdf_translator.dart';
import '../../../shared/pdf/pdf_viewer_screen.dart';
import '../../../core/errors/app_exception.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/scroll_padding.dart';
import '../../ai_analysis/data/ai_service.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../domain/meeting.dart';
import 'meeting_export.dart';

/// Choose the PDF version (client or team) and language, switch sections on
/// or off, edit their text, then export and share the PDF. Every section is
/// written in the chosen language: headings and labels from a fixed table, the
/// summary and insights translated by the server.
class MeetingExportScreen extends StatefulWidget {
  const MeetingExportScreen({super.key, required this.meeting, this.initialVersion = ExportVersion.client, this.initialLanguage});
  final Meeting meeting;

  /// Version selected when the screen opens (the PDF chooser's "Full PDF" opens the team version, which has every section).
  final ExportVersion initialVersion;
  final MeetingLanguage? initialLanguage;

  @override
  State<MeetingExportScreen> createState() => _MeetingExportScreenState();
}

class _MeetingExportScreenState extends State<MeetingExportScreen> {
  late final List<MeetingLanguage> _languages = exportLanguages(widget.meeting);
  late MeetingLanguage _language =
      widget.initialLanguage != null && _languages.contains(widget.initialLanguage) ? widget.initialLanguage! : MeetingLanguage.english;
  late ExportVersion _version = widget.initialVersion;
  List<ExportSection> _sections = [];
  final _controllers = <String, TextEditingController>{};
  PdfTranslator? _translator;
  int _buildSeq = 0;
  bool _exporting = false;
  bool _translating = false;

  /// Off until the person exporting turns it on; the transcript is not in the section list or the preview.
  bool _includeTranscript = false;

  @override
  void initState() {
    super.initState();
    _applySections(buildExportSections(widget.meeting, _version, _language));
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _translator ??= PdfTranslator(context.read<AiService>());
  }

  @override
  void dispose() {
    for (final c in _controllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  void _applySections(List<ExportSection> sections) {
    for (final c in _controllers.values) {
      c.dispose();
    }
    _controllers.clear();
    _sections = keepSectionOrder(_sections, sections);
    for (final s in _sections) {
      _controllers[s.id] = TextEditingController(text: s.text);
    }
  }

  /// Rebuilds every section for [language] and [version]. Other languages
  /// need their text translated first; if that fails the screen stays as it was.
  Future<void> _rebuild({MeetingLanguage? language, ExportVersion? version}) async {
    final lang = language ?? _language;
    final ver = version ?? _version;
    final seq = ++_buildSeq;
    var tr = identityTr;
    if (lang != MeetingLanguage.english) {
      setState(() => _translating = true);
      try {
        final collect = PdfTranslator.collector();
        buildExportSections(widget.meeting, ver, lang, tr: collect.tr);
        tr = await _translator!.translatorFor(lang, collect.texts);
      } catch (e) {
        if (!mounted || seq != _buildSeq) return;
        setState(() => _translating = false);
        showSnack(context, 'Could not translate to ${lang.label}: ${describeError(e)}', isError: true);
        return;
      }
      if (!mounted || seq != _buildSeq) return;
    }
    setState(() {
      _language = lang;
      _version = ver;
      _translating = false;
      _applySections(buildExportSections(widget.meeting, ver, lang, tr: tr));
    });
  }

  Future<void> _export() async {
    for (final s in _sections) {
      s.text = _controllers[s.id]!.text;
    }
    final sections = [
      ..._sections,
      if (_includeTranscript) ...buildExportSections(widget.meeting, _version, _language, includeTranscript: true).where((s) => s.id == 'transcript'),
    ];
    if (!sections.any((s) => s.enabled && s.text.trim().isNotEmpty)) {
      showSnack(context, 'Turn on at least one section.', isError: true);
      return;
    }
    setState(() => _exporting = true);
    try {
      final head = meetingPdfHeader(widget.meeting, _version, AppConfig.appName, _language);
      final bytes = await buildPdfBytes(
        title: head.title,
        subtitle: head.subtitle,
        brandName: AppConfig.appName,
        footer: head.footer,
        sections: sections,
        logoBase64Png: await loadPdfLogoBase64(),
      );
      if (!mounted) return;
      await PdfViewerScreen.open(
        context,
        bytes: bytes,
        fileName: exportFileName(widget.meeting, _version, _language),
        title: '${_version.label} · ${_language.label}',
      );
    } catch (e) {
      if (mounted) showSnack(context, 'Could not create the PDF: ${describeError(e)}', isError: true);
    } finally {
      if (mounted) setState(() => _exporting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Export PDF')),
      bottomNavigationBar: AppBottomActionBar(
        maxWidth: 720,
        child: AppButton.primary(
          label: _exporting ? 'Creating PDF…' : 'Create & preview PDF',
          icon: Icons.picture_as_pdf_outlined,
          loading: _exporting,
          onPressed: _translating ? null : _export,
        ),
      ),
      body: ContentWidth(
        child: ListView(
          padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 16, 16, 24)),
          children: [
            Text('Version', style: theme.textTheme.titleMedium),
            const SizedBox(height: 8),
            SegmentedButton<ExportVersion>(
              segments: [for (final v in ExportVersion.values) ButtonSegment(value: v, label: Text(v.label))],
              selected: {_version},
              onSelectionChanged: _translating ? null : (s) => _rebuild(version: s.first),
            ),
            const SizedBox(height: 6),
            Text(_version.description, style: theme.textTheme.bodySmall),
            if (meetingHasTranscript(widget.meeting)) ...[
              const SizedBox(height: 12),
              SwitchListTile(
                key: const ValueKey('include-transcripts'),
                contentPadding: EdgeInsets.zero,
                title: const Text('Include transcripts'),
                subtitle: const Text('Off by default. Adds the full transcript, in the PDF language, at the end of the PDF.'),
                value: _includeTranscript,
                onChanged: _translating || _exporting ? null : (v) => setState(() => _includeTranscript = v),
              ),
            ],
            const SizedBox(height: 24),
            Text('PDF language', style: theme.textTheme.titleMedium),
            const SizedBox(height: 8),
            SegmentedButton<MeetingLanguage>(
              segments: [for (final l in _languages) ButtonSegment(value: l, label: Text(l.label))],
              selected: {_language},
              onSelectionChanged: _translating ? null : (s) => _rebuild(language: s.first),
            ),
            const SizedBox(height: 6),
            Text(
              'Headings, summary, insights and the transcript follow this language (Hindi in Devanagari, Hinglish in Roman script). '
              'Switching reloads the text of every section, so edits are replaced.',
              style: theme.textTheme.bodySmall,
            ),
            if (_translating) ...[
              const SizedBox(height: 10),
              const LinearProgressIndicator(),
              const SizedBox(height: 4),
              Text('Translating the content…', style: theme.textTheme.bodySmall),
            ],
            const SizedBox(height: 24),
            Text('Sections', style: theme.textTheme.titleMedium),
            const SizedBox(height: 4),
            Text(
              'Drag a section to rearrange it, switch it off to leave it out, or open it to edit the text. The PDF follows this order.',
              style: theme.textTheme.bodySmall,
            ),
            const SizedBox(height: 8),
            ExportSectionsEditor(
              sections: _sections,
              controllers: _controllers,
              keyPrefix: '${_version.key}-${_language.key}',
              onChanged: () => setState(() {}),
              maxLinesFor: (s) => s.id == 'transcript' ? 14 : 10,
            ),
          ],
        ),
      ),
    );
  }
}
