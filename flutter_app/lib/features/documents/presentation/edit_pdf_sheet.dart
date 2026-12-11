import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/network/api_client.dart';
import '../data/document_repository.dart';
import '../domain/saved_document.dart';
import 'document_editor_screen.dart';
import 'document_viewer_screen.dart';

/// "Edit PDF" button for meetings, projects and plans.
class EditPdfButton extends StatelessWidget {
  const EditPdfButton({super.key, required this.orgId, required this.scope, required this.canEdit});

  final String orgId;
  final DocumentScope scope;
  final bool canEdit;

  @override
  Widget build(BuildContext context) => IconButton(
        tooltip: canEdit ? 'Edit PDF' : 'Saved PDF',
        icon: const Icon(Icons.edit_document),
        onPressed: orgId.isEmpty ? null : () => showEditPdfSheet(context, orgId: orgId, scope: scope, canEdit: canEdit),
      );
}

/// Choose the version (client / team, English / Hindi), then view the saved PDF or open the editor.
Future<void> showEditPdfSheet(BuildContext context, {required String orgId, required DocumentScope scope, required bool canEdit}) {
  final repo = DocumentRepository(context.read<ApiClient>());
  return showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    isScrollControlled: true,
    builder: (sheetContext) => _EditPdfSheet(repo: repo, orgId: orgId, scope: scope, canEdit: canEdit, hostContext: context),
  );
}

class _EditPdfSheet extends StatefulWidget {
  const _EditPdfSheet({required this.repo, required this.orgId, required this.scope, required this.canEdit, required this.hostContext});

  final DocumentRepository repo;
  final String orgId;
  final DocumentScope scope;
  final bool canEdit;
  final BuildContext hostContext;

  @override
  State<_EditPdfSheet> createState() => _EditPdfSheetState();
}

class _EditPdfSheetState extends State<_EditPdfSheet> {
  DocAudience _audience = DocAudience.client;
  DocLanguage _language = DocLanguage.en;
  bool _busy = false;

  void _edit() {
    final host = widget.hostContext;
    Navigator.of(context).pop();
    DocumentEditorScreen.open(
      host,
      repository: widget.repo,
      orgId: widget.orgId,
      nextPath: EditorLinks.openPath(orgId: widget.orgId, scope: widget.scope, audience: _audience, language: _language),
    );
  }

  Future<void> _view() async {
    setState(() => _busy = true);
    final messenger = ScaffoldMessenger.of(context);
    final host = widget.hostContext;
    final hostNav = Navigator.of(host);
    try {
      final found = await widget.repo.find(widget.orgId, widget.scope, _audience, _language);
      if (!mounted) return;
      if (found == null) {
        setState(() => _busy = false);
        messenger.showSnackBar(SnackBar(content: Text(widget.canEdit ? 'No saved PDF for this version yet. Tap Edit to create it.' : 'No saved PDF for this version yet.')));
        return;
      }
      Navigator.of(context).pop();
      await hostNav.push(MaterialPageRoute<void>(
        builder: (_) => DocumentViewerScreen(
          repository: widget.repo,
          orgId: widget.orgId,
          docId: found.id,
          title: found.title,
          onEdit: widget.canEdit
              ? () => DocumentEditorScreen.open(host, repository: widget.repo, orgId: widget.orgId, nextPath: EditorLinks.editorPath(widget.orgId, found.id))
              : null,
        ),
      ));
    } catch (e) {
      if (mounted) setState(() => _busy = false);
      messenger.showSnackBar(SnackBar(content: Text('Could not load the PDF: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text('PDF document', style: theme.textTheme.titleMedium),
          const SizedBox(height: 4),
          Text('Saved edits are kept per version.', style: theme.textTheme.bodySmall),
          const SizedBox(height: 16),
          Text('For', style: theme.textTheme.labelLarge),
          const SizedBox(height: 6),
          SegmentedButton<DocAudience>(
            segments: [for (final a in DocAudience.values) ButtonSegment(value: a, label: Text(a.label))],
            selected: {_audience},
            onSelectionChanged: _busy ? null : (s) => setState(() => _audience = s.first),
          ),
          const SizedBox(height: 14),
          Text('Language', style: theme.textTheme.labelLarge),
          const SizedBox(height: 6),
          SegmentedButton<DocLanguage>(
            segments: [for (final l in DocLanguage.values) ButtonSegment(value: l, label: Text(l.label))],
            selected: {_language},
            onSelectionChanged: _busy ? null : (s) => setState(() => _language = s.first),
          ),
          const SizedBox(height: 20),
          Row(children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _busy ? null : _view,
                icon: _busy ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.visibility_outlined),
                label: const Text('View saved'),
              ),
            ),
            if (widget.canEdit) ...[
              const SizedBox(width: 12),
              Expanded(child: FilledButton.icon(onPressed: _busy ? null : _edit, icon: const Icon(Icons.edit_outlined), label: const Text('Edit'))),
            ],
          ]),
        ]),
      ),
    );
  }
}
