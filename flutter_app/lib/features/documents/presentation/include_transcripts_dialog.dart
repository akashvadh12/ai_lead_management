import 'package:flutter/material.dart';

/// Asked before exporting a saved PDF that has a transcript. Transcripts are never in the preview; this
/// switch (off every time it opens) is the only way to put one in the PDF. Returns whether to include it,
/// or null when the person cancelled.
Future<bool?> askIncludeTranscripts(BuildContext context) =>
    showDialog<bool>(context: context, builder: (_) => const IncludeTranscriptsDialog());

class IncludeTranscriptsDialog extends StatefulWidget {
  const IncludeTranscriptsDialog({super.key});

  @override
  State<IncludeTranscriptsDialog> createState() => _IncludeTranscriptsDialogState();
}

class _IncludeTranscriptsDialogState extends State<IncludeTranscriptsDialog> {
  bool _include = false;

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Export PDF'),
      content: SwitchListTile(
        key: const ValueKey('include-transcripts'),
        contentPadding: EdgeInsets.zero,
        title: const Text('Include transcripts'),
        subtitle: const Text('Off by default. Turn on to add the full meeting transcript to this PDF.'),
        value: _include,
        onChanged: (v) => setState(() => _include = v),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Cancel')),
        FilledButton(key: const ValueKey('export-confirm'), onPressed: () => Navigator.of(context).pop(_include), child: const Text('Export PDF')),
      ],
    );
  }
}
