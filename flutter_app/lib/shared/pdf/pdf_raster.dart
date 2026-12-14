import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/painting.dart';
import 'package:flutter/services.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;

import 'pdf_document.dart';

/// Hindi PDFs without a WebView.
///
/// The pure-Dart `pdf` package cannot shape Devanagari (conjuncts and vowel
/// signs come out wrong) and the platform HTML renderer needs a hidden WebView
/// that takes many seconds to start. Flutter's own text engine shapes Devanagari
/// correctly and is already running, so the pages are laid out and painted with
/// it and each page is placed in the PDF as an image. That takes well under a
/// second per page; the only trade-off is that the text is not selectable.

const _regularFamily = 'BrieflyPdfRegular';
const _boldFamily = 'BrieflyPdfBold';
Future<void>? _fontsReady;

/// Registers the bundled Noto Sans Devanagari with Flutter's text engine, once.
Future<void> _ensureFonts() => _fontsReady ??= () async {
  try {
    final regular = FontLoader(_regularFamily)..addFont(rootBundle.load(PdfFonts.regularAsset));
    final bold = FontLoader(_boldFamily)..addFont(rootBundle.load(PdfFonts.boldAsset));
    await Future.wait([regular.load(), bold.load()]);
  } catch (_) {
    // Fall back to the device's own fonts.
  }
}();

const _pageW = 595.28; // A4 in PDF points
const _pageH = 841.89;
const _marginX = 44.0;
const _marginTop = 44.0;
const _marginBottom = 56.0;
const _contentW = _pageW - 2 * _marginX;
const _accent = Color(0xFF6A2DE0);
const _ink = Color(0xFF1B1428);
const _muted = Color(0xFF5F5A72);
const _hairline = Color(0xFFE7E4EF);
const _scale = 2.0;

class _Item {
  _Item.text(this.tp, {this.dx = 0, this.before = 0, this.bullet = false, this.keepWithNext = false})
    : height = tp!.height,
      ruleColor = null,
      ruleThickness = 0;
  _Item.rule(Color color, double thickness, {this.before = 0})
    : tp = null,
      dx = 0,
      bullet = false,
      keepWithNext = false,
      height = thickness,
      ruleColor = color,
      ruleThickness = thickness;

  final TextPainter? tp;
  final double dx;
  final double before;
  final bool bullet;
  final bool keepWithNext;
  final double height;
  final Color? ruleColor;
  final double ruleThickness;

  void draw(Canvas canvas, double y) {
    final t = tp;
    if (t == null) {
      canvas.drawRect(Rect.fromLTWH(_marginX, y, _contentW, ruleThickness), Paint()..color = ruleColor!);
      return;
    }
    if (bullet) {
      canvas.drawCircle(Offset(_marginX + dx - 9, y + t.height / 2), 2, Paint()..color = _accent);
    }
    t.paint(canvas, Offset(_marginX + dx, y));
  }
}

TextStyle _style(double size, Color color, {bool bold = false, double height = 1.55}) => TextStyle(
  fontFamily: bold ? _boldFamily : _regularFamily,
  fontSize: size,
  color: color,
  height: height,
  fontFamilyFallback: const ['Noto Sans Devanagari', 'Roboto', 'sans-serif'],
);

/// Splits [text] into one painter per wrapped line so a paragraph can break across pages.
List<TextPainter> _wrap(String text, TextStyle style, double width) {
  final whole = TextPainter(text: TextSpan(text: text, style: style), textDirection: TextDirection.ltr)..layout(maxWidth: width);
  final metrics = whole.computeLineMetrics();
  final lines = <TextPainter>[];
  if (metrics.length <= 1) {
    whole.dispose();
    return [TextPainter(text: TextSpan(text: text, style: style), textDirection: TextDirection.ltr)..layout()];
  }
  var start = 0;
  for (final m in metrics) {
    final y = m.baseline + (m.descent - m.ascent) / 2;
    final range = whole.getLineBoundary(whole.getPositionForOffset(Offset(m.left + 1, y)));
    final end = range.end.clamp(start, text.length);
    final piece = text.substring(start, end).trimRight();
    start = end;
    if (piece.trim().isEmpty) continue;
    lines.add(TextPainter(text: TextSpan(text: piece, style: style), textDirection: TextDirection.ltr)..layout());
  }
  whole.dispose();
  return lines;
}

void _addParagraph(
  List<_Item> items,
  String text,
  TextStyle style, {
  double dx = 0,
  double before = 0,
  bool bullet = false,
  bool keepWithNext = false,
  double? width,
}) {
  final lines = _wrap(text, style, (width ?? _contentW) - dx);
  for (var i = 0; i < lines.length; i++) {
    items.add(
      _Item.text(
        lines[i],
        dx: dx,
        before: i == 0 ? before : 0,
        bullet: bullet && i == 0,
        keepWithNext: keepWithNext && i == lines.length - 1,
      ),
    );
  }
}

/// Paints [sections] into A4 pages with Flutter's text engine and wraps them in a PDF.
Future<Uint8List> buildRasterPdf({
  required String title,
  required String subtitle,
  required String brandName,
  required String footer,
  required List<ExportSection> sections,
  Uint8List? logoPng,
}) async {
  await _ensureFonts();
  ui.Image? logo;
  if (logoPng != null) {
    try {
      final codec = await ui.instantiateImageCodec(logoPng, targetWidth: 120);
      logo = (await codec.getNextFrame()).image;
      codec.dispose();
    } catch (_) {
      logo = null;
    }
  }

  final items = <_Item>[];
  final headDx = logo == null ? 0.0 : 54.0;
  _addParagraph(items, brandName.toUpperCase(), _style(9.5, _accent, bold: true), dx: headDx);
  _addParagraph(items, title, _style(20, _ink, bold: true, height: 1.35), dx: headDx, before: 2, width: _contentW);
  if (subtitle.trim().isNotEmpty) _addParagraph(items, subtitle, _style(10, _muted), dx: headDx, before: 2);
  items.add(_Item.rule(_accent, 2.5, before: 10));

  for (final s in sections) {
    if (!s.enabled || s.text.trim().isEmpty) continue;
    _addParagraph(items, s.title, _style(13, _accent, bold: true, height: 1.4), before: 20, keepWithNext: true);
    items.add(_Item.rule(_hairline, 1, before: 2));
    final transcript = s.id == 'transcript';
    final bodySize = transcript ? 10.5 : 11.5;
    for (final raw in s.text.split('\n')) {
      final line = raw.trim();
      if (line.isEmpty) continue;
      final isBullet = line.startsWith('• ') || line.startsWith('- ');
      if (isBullet) {
        _addParagraph(items, line.substring(2).trim(), _style(bodySize, _ink), dx: 16, before: 4, bullet: true);
      } else {
        _addParagraph(items, line, _style(bodySize, _ink), before: 4);
      }
    }
  }

  // Paginate: each page is a list of (item, y).
  const bottom = _pageH - _marginBottom;
  final pages = <List<(_Item, double)>>[[]];
  var y = _marginTop;
  for (var i = 0; i < items.length; i++) {
    final item = items[i];
    var need = item.before + item.height;
    if (item.keepWithNext) {
      // A heading stays with the rule and first line under it.
      for (var k = i + 1; k < items.length && k <= i + 2; k++) {
        need += items[k].before + items[k].height;
      }
    }
    final atTop = pages.last.isEmpty;
    if (!atTop && y + need > bottom) {
      pages.add([]);
      y = _marginTop;
    }
    final lead = pages.last.isEmpty ? 0.0 : item.before;
    y += lead;
    pages.last.add((item, y));
    y += item.height;
  }

  final doc = pw.Document(title: title);
  final total = pages.length;
  final footerStyle = _style(8, const Color(0xFF9A96AD), height: 1.2);
  for (var p = 0; p < total; p++) {
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder, const Rect.fromLTWH(0, 0, _pageW * _scale, _pageH * _scale))..scale(_scale);
    canvas.drawRect(const Rect.fromLTWH(0, 0, _pageW, _pageH), Paint()..color = const Color(0xFFFFFFFF));
    if (p == 0 && logo != null) {
      final src = Rect.fromLTWH(0, 0, logo.width.toDouble(), logo.height.toDouble());
      canvas.drawImageRect(logo, src, const Rect.fromLTWH(_marginX, _marginTop, 42, 42), Paint()..filterQuality = FilterQuality.high);
    }
    for (final (item, iy) in pages[p]) {
      item.draw(canvas, iy);
    }
    final ft = TextPainter(
      text: TextSpan(text: '$footer  ·  ${p + 1}/$total', style: footerStyle),
      textDirection: TextDirection.ltr,
    )..layout();
    ft.paint(canvas, const Offset(_marginX, _pageH - 34));
    ft.dispose();

    final picture = recorder.endRecording();
    final image = await picture.toImage((_pageW * _scale).round(), (_pageH * _scale).round());
    final data = await image.toByteData(format: ui.ImageByteFormat.png);
    image.dispose();
    picture.dispose();
    if (data == null) throw StateError('Could not draw page ${p + 1}.');
    final png = pw.MemoryImage(data.buffer.asUint8List());
    doc.addPage(
      pw.Page(
        pageFormat: const PdfPageFormat(_pageW, _pageH),
        margin: pw.EdgeInsets.zero,
        build: (_) => pw.Image(png, fit: pw.BoxFit.fill),
      ),
    );
  }
  logo?.dispose();
  for (final page in pages) {
    for (final (item, _) in page) {
      item.tp?.dispose();
    }
  }
  return doc.save();
}
