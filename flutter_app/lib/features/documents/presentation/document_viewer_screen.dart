import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:pdf/pdf.dart';
import 'package:printing/printing.dart';

import '../data/document_repository.dart';
import '../domain/saved_document.dart';
import 'pdf_from_html.dart';
import 'share_document_sheet.dart';

/// Quick viewer for a saved, edited PDF: renders it and offers share, print and Edit.
class DocumentViewerScreen extends StatefulWidget {
  const DocumentViewerScreen({super.key, required this.repository, required this.orgId, required this.docId, this.title = 'PDF', this.onEdit});

  final DocumentRepository repository;
  final String orgId;
  final String docId;
  final String title;
  final VoidCallback? onEdit;

  @override
  State<DocumentViewerScreen> createState() => _DocumentViewerScreenState();
}

class _DocumentViewerScreenState extends State<DocumentViewerScreen> {
  late Future<({Uint8List bytes, PrintableDocument doc})> _future = _load();

  /// Off until switched on here: the preview, and what is shared or printed from it, has no transcript.
  bool _includeTranscripts = false;

  /// The document has a transcript to offer (kept while the preview reloads).
  bool _hasTranscript = false;

  Future<({Uint8List bytes, PrintableDocument doc})> _load() async {
    final doc = await widget.repository.printable(widget.orgId, widget.docId, includeTranscripts: _includeTranscripts);
    if (mounted && doc.hasTranscript != _hasTranscript) setState(() => _hasTranscript = doc.hasTranscript);
    return (bytes: await pdfFromPrintable(doc), doc: doc);
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<({Uint8List bytes, PrintableDocument doc})>(
      future: _future,
      builder: (context, snap) {
        final data = snap.data;
        return Scaffold(
          appBar: AppBar(
            title: Text(data?.doc.title ?? widget.title, overflow: TextOverflow.ellipsis),
            actions: [
              IconButton(
                tooltip: 'Share link or email',
                icon: const Icon(Icons.share_outlined),
                onPressed: () => showShareDocumentSheet(
                  context,
                  repository: widget.repository,
                  orgId: widget.orgId,
                  docId: widget.docId,
                  title: data?.doc.title ?? widget.title,
                  hasTranscript: _hasTranscript,
                ),
              ),
              if (widget.onEdit != null)
                TextButton.icon(
                  onPressed: () {
                    Navigator.of(context).pop();
                    widget.onEdit!();
                  },
                  icon: const Icon(Icons.edit_outlined),
                  label: const Text('Edit'),
                ),
            ],
          ),
          body: Column(children: [
            if (_hasTranscript)
              SwitchListTile(
                key: const ValueKey('include-transcripts'),
                dense: true,
                title: const Text('Include transcripts'),
                subtitle: const Text('Off by default. Applies to the PDF you share or print from here.'),
                value: _includeTranscripts,
                onChanged: snap.connectionState == ConnectionState.waiting
                    ? null
                    : (v) => setState(() {
                          _includeTranscripts = v;
                          _future = _load();
                        }),
              ),
            Expanded(child: _content(snap, data)),
          ]),
        );
      },
    );
  }

  Widget _content(AsyncSnapshot<({Uint8List bytes, PrintableDocument doc})> snap, ({Uint8List bytes, PrintableDocument doc})? data) {
    return snap.hasError
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(mainAxisSize: MainAxisSize.min, children: [
                      const Icon(Icons.error_outline, size: 32),
                      const SizedBox(height: 12),
                      Text('Could not open the PDF.\n${snap.error}', textAlign: TextAlign.center),
                      const SizedBox(height: 12),
                      OutlinedButton(onPressed: () => setState(() => _future = _load()), child: const Text('Try again')),
                    ]),
                  ),
                )
              : data == null
                  ? const Center(child: CircularProgressIndicator())
                  : PdfPreview(
                      build: (_) async => data.bytes,
                      initialPageFormat: PdfPageFormat.a4,
                      pdfFileName: data.doc.fileName,
                      canChangePageFormat: false,
                      canChangeOrientation: false,
                      canDebug: false,
                      allowPrinting: true,
                      allowSharing: true,
                    );
  }
}
