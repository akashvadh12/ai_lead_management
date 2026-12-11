import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:printing/printing.dart';

import '../../core/errors/app_exception.dart';

/// One block of a PDF. [text] is editable before export; lines starting with
/// "• " become a bulleted list.
class ExportSection {
  ExportSection({required this.id, required this.title, required this.text, this.enabled = true});

  final String id;
  final String title;
  String text;
  bool enabled;
}

const _esc = HtmlEscape();

/// Turns text into paragraphs and bullet lists.
String exportBlockHtml(String text) {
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

/// Noto Sans Devanagari (Latin + Devanagari subset, SIL OFL) embedded in the
/// PDF so Hindi is shaped and drawn correctly on every device, whatever fonts
/// the phone has.
class PdfFonts {
  const PdfFonts({required this.regularBase64, required this.boldBase64});

  final String regularBase64;
  final String boldBase64;

  static const family = 'BrieflyNoto';
  static const regularAsset = 'assets/fonts/NotoSansDevanagari-Regular.subset.ttf';
  static const boldAsset = 'assets/fonts/NotoSansDevanagari-Bold.subset.ttf';

  /// `@font-face` rules that carry the font inside the HTML (no network, no device fonts).
  String get css =>
      '''
@font-face { font-family: '$family'; font-weight: 400; src: url(data:font/ttf;base64,$regularBase64) format('truetype'); }
@font-face { font-family: '$family'; font-weight: 700; src: url(data:font/ttf;base64,$boldBase64) format('truetype'); }''';

  static PdfFonts? _cached;

  /// Loads the bundled font files once. Returns null when the assets are missing,
  /// in which case the PDF falls back to the device fonts.
  static Future<PdfFonts?> load() async {
    if (_cached != null) return _cached;
    try {
      final regular = (await rootBundle.load(regularAsset)).buffer.asUint8List();
      final bold = (await rootBundle.load(boldAsset)).buffer.asUint8List();
      final encoded = await compute(_encodeBoth, [regular, bold]);
      return _cached = PdfFonts(regularBase64: encoded[0], boldBase64: encoded[1]);
    } catch (_) {
      return null;
    }
  }
}

List<String> _encodeBoth(List<Uint8List> files) => [for (final f in files) base64Encode(f)];

/// A language-aware document for the platform PDF renderer.
///
/// [langTag] is the BCP-47 tag written to `<html lang>` (`en`, `hi`, `hi-Latn`).
String buildDocumentHtml({
  required String title,
  required String subtitle,
  required String brandName,
  required String footer,
  required String langTag,
  required List<ExportSection> sections,
  String? logoBase64Png,
  PdfFonts? fonts,
}) {
  final body = StringBuffer();
  for (final s in sections) {
    if (!s.enabled || s.text.trim().isEmpty) continue;
    final isTranscript = s.id == 'transcript';
    body.write(
      '<section class="${isTranscript ? 'transcript' : ''}"><h2>${_esc.convert(s.title)}</h2>${exportBlockHtml(s.text)}</section>',
    );
  }
  return '''<!DOCTYPE html>
<html lang="$langTag"><head><meta charset="utf-8">
<style>
${fonts?.css ?? ''}
@page { margin: 18mm 16mm; }
body { font-family: '${PdfFonts.family}', 'Noto Sans', 'Noto Sans Devanagari', 'Roboto', Arial, sans-serif; color: #1b1428; font-size: 11.5pt; line-height: 1.6; }
header { display: flex; align-items: center; gap: 14px; padding-bottom: 14px; border-bottom: 3px solid #6a2de0; margin-bottom: 18px; }
header img { width: 52px; height: 52px; }
.brand { color: #6a2de0; font-weight: 700; font-size: 10pt; letter-spacing: .04em; text-transform: uppercase; }
h1 { margin: 2px 0 2px; font-size: 21pt; line-height: 1.3; }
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
<div><div class="brand">${_esc.convert(brandName)}</div><h1>${_esc.convert(title)}</h1><div class="sub">${_esc.convert(subtitle)}</div></div>
</header>
$body
<footer>${_esc.convert(footer)}</footer>
</body></html>''';
}

/// A file-safe name that keeps letters of any script (so a Hindi title stays
/// Hindi) and falls back to [fallback] only when nothing is left, e.g.
/// `Kickoff_Co_client_English.pdf` or `अस्पताल_ऐप_team_Hindi.pdf`.
String pdfFileName(String title, String suffix, {String fallback = 'Document'}) {
  final cleaned = title
      .replaceAll(RegExp(r'[^\p{L}\p{M}\p{N}]+', unicode: true), '_')
      .replaceAll(RegExp(r'^_+|_+$'), '');
  final base = cleaned.runes.length > 80 ? String.fromCharCodes(cleaned.runes.take(80)) : cleaned;
  return '${base.isEmpty ? fallback : base}_$suffix.pdf';
}

String? _cachedLogoBase64;
String _encodeLogoBase64(Uint8List bytes) => base64Encode(bytes);

/// The app logo for the PDF header (cached), or null when it cannot be loaded.
Future<String?> loadPdfLogoBase64() async {
  if (_cachedLogoBase64 != null) return _cachedLogoBase64;
  try {
    final raw = (await rootBundle.load('assets/logo.png')).buffer.asUint8List();
    return _cachedLogoBase64 = await compute(_encodeLogoBase64, raw);
  } catch (_) {
    return null;
  }
}

/// Renders [html] with the platform renderer, which shapes Hindi (Devanagari)
/// correctly (the pure-Dart PDF writer cannot), then opens the share sheet.
Future<void> shareHtmlAsPdf({required String html, required String fileName}) async {
  if (!(await Printing.info()).canConvertHtml) {
    throw const AppException('This device cannot create PDFs from the app.');
  }
  // ignore: deprecated_member_use
  final bytes = await Printing.convertHtml(html: html);
  await Printing.sharePdf(bytes: bytes, filename: fileName);
}
