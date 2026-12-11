import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../app/app_config.dart';
import '../../../core/errors/app_exception.dart';
import '../../../shared/pdf/pdf_document.dart';
import '../../../shared/pdf/pdf_labels.dart';
import '../../../shared/pdf/pdf_translator.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/scroll_padding.dart';
import '../../ai_analysis/data/ai_service.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../domain/project_plan.dart';
import 'plan_export.dart';

/// Export a project plan as a PDF in English, Hindi (Devanagari) or Hinglish.
/// Headings and labels come from a fixed table; when the chosen language is not
/// the one the plan was written in, the plan text is translated by the server.
class PlanExportScreen extends StatefulWidget {
  const PlanExportScreen({super.key, required this.plan});
  final ProjectPlan plan;

  @override
  State<PlanExportScreen> createState() => _PlanExportScreenState();
}

class _PlanExportScreenState extends State<PlanExportScreen> {
  late MeetingLanguage _language = planLanguage(widget.plan);
  List<ExportSection> _sections = [];
  final _controllers = <String, TextEditingController>{};
  PdfTranslator? _translator;
  int _buildSeq = 0;
  bool _exporting = false;
  bool _translating = false;

  @override
  void initState() {
    super.initState();
    _applySections(buildPlanExportSections(widget.plan, _language));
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
    _sections = sections;
    for (final s in _sections) {
      _controllers[s.id] = TextEditingController(text: s.text);
    }
  }

  Future<void> _switchLanguage(MeetingLanguage lang) async {
    final seq = ++_buildSeq;
    var tr = identityTr;
    if (lang != planLanguage(widget.plan)) {
      setState(() => _translating = true);
      try {
        final collect = PdfTranslator.collector();
        buildPlanExportSections(widget.plan, lang, tr: collect.tr);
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
      _translating = false;
      _applySections(buildPlanExportSections(widget.plan, lang, tr: tr));
    });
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
      final heading = [widget.plan.title, widget.plan.projectName, AppConfig.appName];
      final fonts = await loadFontsForDocument(heading, _sections);
      final html = buildPlanExportHtml(
        plan: widget.plan,
        sections: _sections,
        brandName: AppConfig.appName,
        language: _language,
        logoBase64Png: await loadPdfLogoBase64(),
        fonts: fonts,
      );
      await shareHtmlAsPdf(
        html: html,
        fileName: planExportFileName(widget.plan, _language),
        // The plain Dart PDF cannot shape Devanagari, so Hindi has no fallback.
        fallback: fonts != null
            ? null
            : () => buildFallbackPdf(title: widget.plan.title, footer: AppConfig.appName, sections: _sections),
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
      appBar: AppBar(title: Text('Export plan v${widget.plan.version}')),
      bottomNavigationBar: AppBottomActionBar(
        maxWidth: 720,
        child: AppButton.primary(
          label: 'Export & share PDF',
          icon: Icons.picture_as_pdf_outlined,
          loading: _exporting,
          onPressed: _translating ? null : _export,
        ),
      ),
      body: ContentWidth(
        child: ListView(
          padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 16, 16, 24)),
          children: [
            Text('PDF language', style: theme.textTheme.titleMedium),
            const SizedBox(height: 8),
            SegmentedButton<MeetingLanguage>(
              segments: [for (final l in planExportLanguages) ButtonSegment(value: l, label: Text(l.label))],
              selected: {_language},
              onSelectionChanged: _translating ? null : (s) => _switchLanguage(s.first),
            ),
            const SizedBox(height: 6),
            Text(
              'The whole plan is written in this language (Hindi in Devanagari, Hinglish in Roman script). '
              'Switching reloads the text of every section, so edits are replaced.',
              style: theme.textTheme.bodySmall,
            ),
            if (_translating) ...[
              const SizedBox(height: 10),
              const LinearProgressIndicator(),
              const SizedBox(height: 4),
              Text('Translating the plan…', style: theme.textTheme.bodySmall),
            ],
            const SizedBox(height: 24),
            Text('Sections', style: theme.textTheme.titleMedium),
            const SizedBox(height: 4),
            Text(
              'Switch a section off to leave it out, or open it to edit the text.',
              style: theme.textTheme.bodySmall,
            ),
            const SizedBox(height: 8),
            for (final s in _sections)
              Card(
                margin: const EdgeInsets.only(bottom: 8),
                clipBehavior: Clip.antiAlias,
                child: ExpansionTile(
                  key: ValueKey('${_language.key}-${s.id}'),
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
                      maxLines: 12,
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
