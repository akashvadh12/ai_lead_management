import 'package:flutter/foundation.dart';
import 'package:pdf/pdf.dart';
import 'package:printing/printing.dart';

import '../domain/saved_document.dart';

/// Whether this platform can turn the editor's HTML into a PDF (Android, iOS, macOS and web).
bool get canConvertHtml =>
    kIsWeb || defaultTargetPlatform == TargetPlatform.android || defaultTargetPlatform == TargetPlatform.iOS || defaultTargetPlatform == TargetPlatform.macOS;

/// Renders the saved document's print-exact HTML into A4 PDF bytes with the platform's engine.
Future<Uint8List> pdfFromPrintable(PrintableDocument doc) async {
  if (!canConvertHtml) throw UnsupportedError('PDF rendering is not available on this device. Open the PDF on the web app instead.');
  // convertHtml is deprecated upstream but remains the only HTML→PDF path in `printing`; the editor's
  // HTML is print-exact, so the platform engine reproduces it page for page.
  // ignore: deprecated_member_use
  return Printing.convertHtml(format: PdfPageFormat.a4, html: doc.html);
}
