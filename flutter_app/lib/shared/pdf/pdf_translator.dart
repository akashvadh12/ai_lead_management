import '../../core/errors/app_exception.dart';
import '../../features/ai_analysis/data/ai_service.dart';
import '../../features/ai_analysis/domain/ai_analysis_record.dart';
import 'pdf_labels.dart';

/// Translates the free text of a PDF through the server (Gemini, JSON mode)
/// and remembers the results for this app session, so switching between the
/// client and team version or exporting again does not translate twice.
class PdfTranslator {
  PdfTranslator(this._ai);

  final AiService _ai;
  /// Shared by every export screen, so reopening a document in a language already
  /// translated is instant.
  static final Map<MeetingLanguage, Map<String, String>> _cache = {};

  /// Collects the free text a section builder asks for. Pass the returned
  /// [PdfTr] to the builder in its first pass, then read [texts].
  static ({PdfTr tr, Map<String, String> texts}) collector() {
    final texts = <String, String>{};
    String tr(String id, String text) {
      if (text.trim().isNotEmpty) texts[id] = text;
      return text;
    }

    return (tr: tr, texts: texts);
  }

  /// A [PdfTr] that returns the [target] translation of each text. Texts not
  /// translated yet are fetched first. Throws when the server fails, so the
  /// caller never ends up with an English document labelled as Hindi.
  Future<PdfTr> translatorFor(MeetingLanguage target, Map<String, String> texts) async {
    if (target == MeetingLanguage.english || target == MeetingLanguage.auto) return identityTr;
    final cache = _cache.putIfAbsent(target, () => {});
    final missing = <String, String>{};
    final seen = <String>{};
    for (final text in texts.values) {
      if (!cache.containsKey(text) && seen.add(text)) missing['t${missing.length}'] = text;
    }
    if (missing.isNotEmpty) {
      final translated = await _ai
          .translateTexts(missing, target)
          .timeout(
            const Duration(seconds: 100),
            onTimeout: () => throw const AppException('The translation took too long. Try again.'),
          );
      for (final e in missing.entries) {
        final t = translated[e.key];
        if (t != null && t.trim().isNotEmpty) cache[e.value] = t;
      }
    }
    return (String id, String text) => cache[text] ?? text;
  }
}
