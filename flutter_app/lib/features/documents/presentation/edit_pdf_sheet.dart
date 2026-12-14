import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/network/api_client.dart';
import '../data/document_repository.dart';
import '../domain/pdf_versions.dart';
import '../domain/saved_document.dart';
import 'document_editor_screen.dart';
import 'document_viewer_screen.dart';

/// Opens the full PDF (every section, from the AI notes) for [language].
typedef OpenFullPdf = void Function(BuildContext context, DocLanguage language);

/// "PDF" button for meetings, projects and plans: asks which PDF to open — the full PDF,
/// the client version or the team version — like the web chooser.
class EditPdfButton extends StatelessWidget {
  const EditPdfButton({super.key, required this.orgId, required this.scope, required this.canEdit, this.canView = true, this.onFull});

  final String orgId;
  final DocumentScope scope;
  final bool canEdit;
  final bool canView;

  /// Shows "Full PDF" in the chooser when set.
  final OpenFullPdf? onFull;

  @override
  Widget build(BuildContext context) => IconButton(
        tooltip: onFull != null ? 'PDF' : (canEdit ? 'Edit PDF' : 'Saved PDF'),
        icon: Icon(onFull != null ? Icons.picture_as_pdf_outlined : Icons.edit_document),
        onPressed: orgId.isEmpty && onFull == null
            ? null
            : () => showEditPdfSheet(context, orgId: orgId, scope: scope, canEdit: canEdit, canView: canView, onFull: onFull),
      );
}

/// The PDF chooser: language, then Full PDF / Client version / Team version.
Future<void> showEditPdfSheet(
  BuildContext context, {
  required String orgId,
  required DocumentScope scope,
  required bool canEdit,
  bool canView = true,
  OpenFullPdf? onFull,
}) {
  final repo = DocumentRepository(context.read<ApiClient>());
  return showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    isScrollControlled: true,
    builder: (sheetContext) => _PdfVersionSheet(
      repo: repo,
      orgId: orgId,
      scope: scope,
      canEdit: canEdit,
      canView: canView || canEdit,
      onFull: onFull,
      hostContext: context,
    ),
  );
}

class _PdfVersionSheet extends StatefulWidget {
  const _PdfVersionSheet({
    required this.repo,
    required this.orgId,
    required this.scope,
    required this.canEdit,
    required this.canView,
    required this.onFull,
    required this.hostContext,
  });

  final DocumentRepository repo;
  final String orgId;
  final DocumentScope scope;
  final bool canEdit;
  final bool canView;
  final OpenFullPdf? onFull;
  final BuildContext hostContext;

  @override
  State<_PdfVersionSheet> createState() => _PdfVersionSheetState();
}

class _PdfVersionSheetState extends State<_PdfVersionSheet> {
  DocLanguage _language = DocLanguage.en;
  final Map<DocAudience, String?> _existing = {};
  final Map<String, String> _titles = {};
  bool _loading = false;
  String? _lookupError;
  int _lookup = 0;

  @override
  void initState() {
    super.initState();
    _refresh();
  }

  /// Which saved versions exist for the chosen language.
  Future<void> _refresh() async {
    final run = ++_lookup;
    setState(() {
      _existing.clear();
      _lookupError = null;
      _loading = widget.canView && widget.orgId.isNotEmpty;
    });
    if (!_loading) return;
    try {
      final found = await Future.wait([
        for (final a in DocAudience.values) widget.repo.find(widget.orgId, widget.scope, a, _language),
      ]);
      if (!mounted || run != _lookup) return;
      setState(() {
        for (var i = 0; i < DocAudience.values.length; i++) {
          final doc = found[i];
          _existing[DocAudience.values[i]] = doc?.id;
          if (doc != null) _titles[doc.id] = doc.title;
        }
        _loading = false;
      });
    } catch (e) {
      if (!mounted || run != _lookup) return;
      setState(() {
        _loading = false;
        _lookupError = 'Could not check the saved versions: $e';
      });
    }
  }

  void _openEditor(String nextPath) {
    final host = widget.hostContext;
    Navigator.of(context).pop();
    DocumentEditorScreen.open(host, repository: widget.repo, orgId: widget.orgId, nextPath: nextPath);
  }

  void _choose(PdfVersionOption option) {
    final host = widget.hostContext;
    switch (option.action) {
      case PdfVersionAction.print:
        Navigator.of(context).pop();
        widget.onFull?.call(host, _language);
      case PdfVersionAction.create:
        _openEditor(EditorLinks.openPath(orgId: widget.orgId, scope: widget.scope, audience: option.audience!, language: _language));
      case PdfVersionAction.open:
        final id = option.docId!;
        final hostNav = Navigator.of(host);
        Navigator.of(context).pop();
        hostNav.push(MaterialPageRoute<void>(
          builder: (_) => DocumentViewerScreen(
            repository: widget.repo,
            orgId: widget.orgId,
            docId: id,
            title: _titles[id] ?? option.label,
            onEdit: widget.canEdit
                ? () => DocumentEditorScreen.open(host, repository: widget.repo, orgId: widget.orgId, nextPath: EditorLinks.editorPath(widget.orgId, id))
                : null,
          ),
        ));
    }
  }

  IconData _icon(PdfVersionKey key) => switch (key) {
        PdfVersionKey.full => Icons.picture_as_pdf_outlined,
        PdfVersionKey.client => Icons.person_outline,
        PdfVersionKey.team => Icons.groups_outlined,
      };

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final options = pdfVersionOptions(
      hasFull: widget.onFull != null,
      canView: widget.canView,
      canEdit: widget.canEdit,
      existing: _existing,
      sourceUnavailableReason: widget.orgId.isEmpty ? 'No organisation selected.' : null,
    );
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text('Open PDF', style: theme.textTheme.titleMedium),
          const SizedBox(height: 4),
          Text('Pick the full PDF, or the saved client or team version.', style: theme.textTheme.bodySmall),
          const SizedBox(height: 14),
          Text('Language', style: theme.textTheme.labelLarge),
          const SizedBox(height: 6),
          SegmentedButton<DocLanguage>(
            segments: [for (final l in DocLanguage.values) ButtonSegment(value: l, label: Text(l.label))],
            selected: {_language},
            onSelectionChanged: (s) {
              _language = s.first;
              _refresh();
            },
          ),
          const SizedBox(height: 12),
          if (_lookupError != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text(_lookupError!, style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.error)),
            ),
          for (final o in options)
            Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                enabled: !o.disabled && !(_loading && o.key != PdfVersionKey.full),
                leading: Icon(_icon(o.key)),
                title: Text(o.label),
                subtitle: Text(o.disabled && o.reason != null ? o.reason! : o.hint),
                trailing: _loading && o.key != PdfVersionKey.full
                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                    : switch (o.action) {
                        PdfVersionAction.print => const Icon(Icons.chevron_right),
                        PdfVersionAction.open => o.disabled
                            ? null
                            : (widget.canEdit
                                ? IconButton(
                                    tooltip: 'Edit',
                                    icon: const Icon(Icons.edit_outlined),
                                    onPressed: () => _openEditor(EditorLinks.editorPath(widget.orgId, o.docId!)),
                                  )
                                : const Icon(Icons.visibility_outlined)),
                        PdfVersionAction.create => o.disabled ? null : const Text('Create & edit'),
                      },
                onTap: o.disabled ? null : () => _choose(o),
              ),
            ),
        ]),
      ),
    );
  }
}
