import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:printing/printing.dart';

import '../../core/errors/app_exception.dart';
import '../widgets/common.dart';

/// Full-screen, in-app viewer for a generated PDF with share, download and print actions.
class PdfViewerScreen extends StatelessWidget {
  const PdfViewerScreen({super.key, required this.bytes, required this.fileName, this.title = 'PDF preview', this.onEdit});

  final Uint8List bytes;
  final String fileName;
  final String title;

  /// Shows an Edit button that closes the preview and calls this.
  final VoidCallback? onEdit;

  /// Opens the viewer on top of the current screen.
  static Future<void> open(BuildContext context, {required Uint8List bytes, required String fileName, String? title, VoidCallback? onEdit}) =>
      Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => PdfViewerScreen(bytes: bytes, fileName: fileName, title: title ?? 'PDF preview', onEdit: onEdit),
        ),
      );

  static Future<void> share(BuildContext context, Uint8List bytes, String fileName) async {
    try {
      await Printing.sharePdf(bytes: bytes, filename: fileName);
    } catch (e) {
      if (context.mounted) showSnack(context, 'Could not share the PDF: ${describeError(e)}', isError: true);
    }
  }

  Future<void> _print(BuildContext context) async {
    try {
      await Printing.layoutPdf(onLayout: (_) async => bytes, name: fileName);
    } catch (e) {
      if (context.mounted) showSnack(context, 'Could not print the PDF: ${describeError(e)}', isError: true);
    }
  }

  static Future<void> download(BuildContext context, Uint8List bytes, String fileName) async {
    try {
      final saved = await FilePicker.saveFile(fileName: fileName, bytes: bytes, mimeType: 'application/pdf');
      if (saved != null && context.mounted) showSnack(context, 'Saved $fileName');
    } catch (e) {
      if (context.mounted) showSnack(context, 'Could not save the PDF: ${describeError(e)}', isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(title),
        actions: [
          if (onEdit != null)
            TextButton.icon(
              onPressed: () {
                Navigator.of(context).pop();
                onEdit!();
              },
              icon: const Icon(Icons.edit_outlined),
              label: const Text('Edit'),
            ),
          IconButton(tooltip: 'Print', icon: const Icon(Icons.print_outlined), onPressed: () => _print(context)),
          IconButton(tooltip: 'Download', icon: const Icon(Icons.download_outlined), onPressed: () => download(context, bytes, fileName)),
          IconButton(tooltip: 'Share', icon: const Icon(Icons.share_outlined), onPressed: () => share(context, bytes, fileName)),
        ],
      ),
      body: PdfPreview(
        build: (_) async => bytes,
        pdfFileName: fileName,
        useActions: false,
        canChangePageFormat: false,
        canChangeOrientation: false,
        canDebug: false,
        allowPrinting: false,
        allowSharing: false,
        maxPageWidth: 720,
        loadingWidget: const Center(child: CircularProgressIndicator()),
        onError: (context, error) => Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Text('Could not show the PDF: ${describeError(error)}', textAlign: TextAlign.center),
          ),
        ),
      ),
    );
  }
}
