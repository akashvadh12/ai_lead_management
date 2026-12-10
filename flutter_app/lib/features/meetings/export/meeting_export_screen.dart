import 'dart:convert';
import '../../../shared/widgets/scroll_padding.dart';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:printing/printing.dart';

import '../../../app/app_config.dart';
import '../../../core/errors/app_exception.dart';
import '../../../shared/widgets/common.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../domain/meeting.dart';
import 'meeting_export.dart';

/// Choose the PDF version (client or team) and language, switch sections on
/// or off, edit their text, then export and share the PDF.
class MeetingExportScreen extends StatefulWidget {
  const MeetingExportScreen({super.key, required this.meeting});
  final Meeting meeting;

  @override
  State<MeetingExportScreen> createState() => _MeetingExportScreenState();
}

String? _cachedLogoBase64;
String _encodeLogoBase64(Uint8List bytes) => base64Encode(bytes);

class _MeetingExportScreenState extends State<MeetingExportScreen> {
  late final List<MeetingLanguage> _languages = exportLanguages(widget.meeting);
  late MeetingLanguage _language = _languages.contains(MeetingLanguage.english) ? MeetingLanguage.english : _languages.first;
  ExportVersion _version = ExportVersion.client;
  late List<ExportSection> _sections;
  final _controllers = <String, TextEditingController>{};
  bool _exporting = false;

  @override
  void initState() {
    super.initState();
    _rebuild();
  }

  @override
  void dispose() {
    for (final c in _controllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  void _rebuild() {
    for (final c in _controllers.values) {
      c.dispose();
    }
    _controllers.clear();
    _sections = buildExportSections(widget.meeting, _version, _language);
    for (final s in _sections) {
      _controllers[s.id] = TextEditingController(text: s.text);
    }
  }

  /// A new language only swaps the transcript block; other edits are kept.
  void _changeLanguage(MeetingLanguage language) {
    _language = language;
    final fresh = buildExportSections(widget.meeting, _version, language);
    final i = _sections.indexWhere((s) => s.id == 'transcript');
    final f = fresh.where((s) => s.id == 'transcript');
    if (i >= 0 && f.isNotEmpty) {
      _controllers['transcript']!.text = f.first.text;
      _sections[i] = ExportSection(id: 'transcript', title: f.first.title, text: f.first.text, enabled: _sections[i].enabled);
    }
  }

  Future<void> _export() async {
    for (final s in _sections) {
      s.text = _controllers[s.id]!.text;
    }
    if (!_sections.any((s) => s.enabled && s.text.trim().isNotEmpty)) {
      showSnack(context, 'Turn on at least one section.', isError: true);
      return;
    }
    setState(() => _exporting = true);
    try {
      String? logo = _cachedLogoBase64;
      if (logo == null) {
        try {
          final raw = (await rootBundle.load('assets/logo.png')).buffer.asUint8List();
          logo = _cachedLogoBase64 = await compute(_encodeLogoBase64, raw);
        } catch (_) {}
      }
      final html = buildExportHtml(
        meeting: widget.meeting,
        version: _version,
        sections: _sections,
        brandName: AppConfig.appName,
        logoBase64Png: logo,
      );
      // The platform renderer is used on purpose: it shapes Hindi (Devanagari)
      // correctly, which the pure-Dart PDF writer cannot.
      if (!(await Printing.info()).canConvertHtml) {
        throw const AppException('This device cannot create PDFs from the app.');
      }
      // ignore: deprecated_member_use
      final bytes = await Printing.convertHtml(html: html);
      await Printing.sharePdf(bytes: bytes, filename: exportFileName(widget.meeting, _version, _language));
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
          label: 'Export & share PDF',
          icon: Icons.picture_as_pdf_outlined,
          loading: _exporting,
          onPressed: _export,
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
              onSelectionChanged: (s) => setState(() {
                _version = s.first;
                _rebuild();
              }),
            ),
            const SizedBox(height: 6),
            Text(_version.description, style: theme.textTheme.bodySmall),
            const SizedBox(height: 24),
            Text('Transcript language', style: theme.textTheme.titleMedium),
            const SizedBox(height: 8),
            SegmentedButton<MeetingLanguage>(
              segments: [for (final l in _languages) ButtonSegment(value: l, label: Text(l.label))],
              selected: {_language},
              onSelectionChanged: (s) => setState(() => _changeLanguage(s.first)),
            ),
            const SizedBox(height: 6),
            Text('The summary and insights are written in English. This picks the transcript language.',
                style: theme.textTheme.bodySmall),
            const SizedBox(height: 24),
            Text('Sections', style: theme.textTheme.titleMedium),
            const SizedBox(height: 4),
            Text('Switch a section off to leave it out, or open it to edit the text.', style: theme.textTheme.bodySmall),
            const SizedBox(height: 8),
            for (final s in _sections)
              Card(
                margin: const EdgeInsets.only(bottom: 8),
                clipBehavior: Clip.antiAlias,
                child: ExpansionTile(
                  key: ValueKey('${_version.key}-${s.id}'),
                  shape: const Border(),
                  collapsedShape: const Border(),
                  title: Text(s.title, style: theme.textTheme.titleSmall),
                  subtitle: Text(
                    s.enabled ? 'Included' : 'Left out',
                    style: theme.textTheme.bodySmall?.copyWith(color: s.enabled ? theme.colorScheme.primary : null),
                  ),
                  trailing: Switch(value: s.enabled, onChanged: (v) => setState(() => s.enabled = v)),
                  childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                  children: [
                    TextField(
                      controller: _controllers[s.id],
                      minLines: 3,
                      maxLines: s.id == 'transcript' ? 14 : 10,
                      decoration: const InputDecoration(hintText: 'Section text', alignLabelWithHint: true),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}
