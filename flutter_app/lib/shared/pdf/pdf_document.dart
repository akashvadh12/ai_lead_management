import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';

import '../../core/errors/app_exception.dart';
import 'pdf_raster.dart';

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

final _devanagari = RegExp(r'[\u0900-\u097F]');

/// Whether [texts] contain Devanagari, i.e. whether the bundled font is needed.
bool containsDevanagari(Iterable<String> texts) => texts.any(_devanagari.hasMatch);

/// The texts of a document that decide whether the Devanagari font is needed.
Iterable<String> _documentTexts(Iterable<String> heading, Iterable<ExportSection> sections) => [
  ...heading,
  for (final s in sections)
    if (s.enabled) ...[s.title, s.text],
];

/// Loads the Devanagari font only when [texts] need it. Embedding it adds about
/// 470 KB to the HTML, which slows the phone's PDF renderer for no benefit in
/// English or Hinglish documents.
Future<PdfFonts?> loadFontsFor(Iterable<String> texts) => containsDevanagari(texts) ? PdfFonts.load() : Future.value();

/// Fonts to embed for a document made of [heading] strings and [sections].
Future<PdfFonts?> loadFontsForDocument(Iterable<String> heading, Iterable<ExportSection> sections) =>
    loadFontsFor(_documentTexts(heading, sections));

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
  final needsFont = fonts != null && containsDevanagari(_documentTexts([title, subtitle, brandName, footer], sections));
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
${needsFont ? fonts.css : ''}
@page { margin: 18mm 16mm; }
body { font-family: ${needsFont ? "'${PdfFonts.family}', " : ''}'Noto Sans', 'Noto Sans Devanagari', 'Roboto', Arial, sans-serif; color: #1b1428; font-size: 11.5pt; line-height: 1.6; }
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

/// The app logo for the PDF header, or null when it cannot be loaded. It is a
/// 144 px copy (about 20 KB); the full 1024 px launcher logo is 550 KB and
/// would make every PDF's HTML three times larger.
Future<String?> loadPdfLogoBase64() async {
  if (_cachedLogoBase64 != null) return _cachedLogoBase64;
  try {
    final raw = (await rootBundle.load('assets/pdf_logo.png')).buffer.asUint8List();
    return _cachedLogoBase64 = base64Encode(raw);
  } catch (_) {
    return null;
  }
}

/// How long the phone's PDF renderer may take before the export gives up.
const pdfRenderTimeout = Duration(seconds: 40);

Set<int>? _coveredRunes;

/// Whether the bundled font has a glyph for every character in [texts] (spaces
/// and control characters aside), so the plain Dart PDF writer can draw them.
Future<bool> _fontCovers(Iterable<String> texts) async {
  try {
    _coveredRunes ??= TtfParser(await rootBundle.load(PdfFonts.regularAsset)).charToGlyphIndexMap.keys.toSet();
    final covered = _coveredRunes!;
    for (final t in texts) {
      for (final r in t.runes) {
        if (r > 0x20 && r != 0xA0 && !covered.contains(r)) return false;
      }
    }
    return true;
  } catch (_) {
    return false;
  }
}

/// Builds the PDF bytes for [sections] without any WebView, so it takes a
/// fraction of a second instead of many seconds.
///
/// Latin text (English, Hinglish) is written as a real, selectable Dart PDF.
/// Devanagari (Hindi) needs correct shaping, which the Dart writer lacks, so it
/// is painted with Flutter's own text engine instead (see `pdf_raster.dart`).
Future<Uint8List> buildPdfBytes({
  required String title,
  required String subtitle,
  required String brandName,
  required String footer,
  required List<ExportSection> sections,
  String? logoBase64Png,
}) async {
  final texts = _documentTexts([title, subtitle, brandName, footer], sections);
  final logo = logoBase64Png == null ? null : base64Decode(logoBase64Png);
  if (!containsDevanagari(texts) && await _fontCovers(texts)) {
    return buildFallbackPdf(title: title, subtitle: subtitle, brandName: brandName, footer: footer, sections: sections, logoPng: logo);
  }
  return buildRasterPdf(title: title, subtitle: subtitle, brandName: brandName, footer: footer, sections: sections, logoPng: logo);
}

/// A plain Dart PDF of [sections] with the bundled font. It does not shape
/// Devanagari (conjuncts and vowel signs come out wrong), so use it only for
/// Latin text.
Future<Uint8List> buildFallbackPdf({
  required String title,
  required String footer,
  required List<ExportSection> sections,
  String subtitle = '',
  String brandName = '',
  Uint8List? logoPng,
}) async {
  final regular = pw.Font.ttf(await rootBundle.load(PdfFonts.regularAsset));
  final bold = pw.Font.ttf(await rootBundle.load(PdfFonts.boldAsset));
  final accent = PdfColor.fromHex('#6a2de0');
  final doc = pw.Document(
    title: title,
    theme: pw.ThemeData.withFont(base: regular, bold: bold),
  );
  final logo = logoPng == null ? null : pw.MemoryImage(logoPng);
  doc.addPage(
    pw.MultiPage(
      pageFormat: PdfPageFormat.a4,
      margin: const pw.EdgeInsets.fromLTRB(44, 44, 44, 52),
      footer: (c) => pw.Text(
        '$footer  ·  ${c.pageNumber}/${c.pagesCount}',
        style: const pw.TextStyle(fontSize: 8, color: PdfColors.grey600),
      ),
      build: (c) => [
        pw.Row(
          crossAxisAlignment: pw.CrossAxisAlignment.center,
          children: [
            if (logo != null) ...[pw.Image(logo, width: 40, height: 40), pw.SizedBox(width: 12)],
            pw.Expanded(
              child: pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.start,
                children: [
                  if (brandName.isNotEmpty)
                    pw.Text(brandName.toUpperCase(), style: pw.TextStyle(font: bold, fontSize: 9, color: accent)),
                  pw.Text(title, style: pw.TextStyle(font: bold, fontSize: 19)),
                  if (subtitle.trim().isNotEmpty)
                    pw.Text(subtitle, style: const pw.TextStyle(fontSize: 9.5, color: PdfColors.grey700)),
                ],
              ),
            ),
          ],
        ),
        pw.SizedBox(height: 6),
        pw.Divider(color: accent, thickness: 2),
        for (final s in sections)
          if (s.enabled && s.text.trim().isNotEmpty) ...[
            pw.SizedBox(height: 12),
            pw.Text(
              s.title,
              style: pw.TextStyle(font: bold, fontSize: 13, color: accent),
            ),
            pw.SizedBox(height: 4),
            for (final raw in s.text.split('\n'))
              if (raw.trim().isNotEmpty)
                raw.trimLeft().startsWith('• ') || raw.trimLeft().startsWith('- ')
                    ? pw.Bullet(text: raw.trimLeft().substring(2).trim(), style: const pw.TextStyle(fontSize: 10.5))
                    : pw.Paragraph(
                        text: raw.trim(),
                        style: const pw.TextStyle(fontSize: 10.5),
                        margin: const pw.EdgeInsets.only(bottom: 3),
                      ),
          ],
      ],
    ),
  );
  return doc.save();
}

/// Renders [html] with the platform renderer, which shapes Hindi (Devanagari)
/// correctly (the pure-Dart PDF writer cannot), then opens the share sheet.
///
/// The renderer is a hidden WebView and can stall on some devices, so it is
/// given [pdfRenderTimeout]. When it fails or times out, [fallback] (a plain
/// Dart PDF, Latin text only) is used if given; otherwise an [AppException]
/// explains what happened. Either way this future always completes.
Future<void> shareHtmlAsPdf({
  required String html,
  required String fileName,
  Future<Uint8List> Function()? fallback,
  Duration timeout = pdfRenderTimeout,
}) async {
  Uint8List? bytes;
  Object? failure;
  try {
    // `printing` omits `canConvertHtml` from `Printing.info()` on Android and
    // iOS even though both implement `convertHtml`, so call it directly.
    // ignore: deprecated_member_use
    bytes = await Printing.convertHtml(html: html).timeout(timeout);
  } on MissingPluginException {
    throw const AppException('This device cannot create PDFs from the app.');
  } on UnimplementedError {
    throw const AppException('This device cannot create PDFs from the app.');
  } catch (e) {
    failure = e;
  }
  if (bytes == null && fallback != null) {
    try {
      bytes = await fallback().timeout(const Duration(seconds: 30));
    } catch (_) {
      // Report the renderer's failure below.
    }
  }
  if (bytes == null) {
    throw AppException(
      failure is TimeoutException
          ? 'Creating the PDF took longer than ${timeout.inSeconds} seconds. Update "Android System WebView" and try again, or export in English.'
          : 'The PDF engine failed: ${failure ?? 'unknown error'}',
    );
  }
  await Printing.sharePdf(bytes: bytes, filename: fileName);
}
