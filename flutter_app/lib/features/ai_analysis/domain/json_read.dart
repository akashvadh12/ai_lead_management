/// Defensive readers for AI / Firestore JSON. Models sometimes return a
/// number as a string, a single string instead of a list, or omit fields;
/// these helpers never throw.
library;

String readString(Object? v, [String fallback = '']) {
  if (v == null) return fallback;
  if (v is String) return v.trim();
  if (v is num || v is bool) return v.toString();
  return fallback;
}

String? readOptString(Object? v) {
  final s = readString(v);
  return s.isEmpty || s.toLowerCase() == 'null' || s.toLowerCase() == 'n/a' ? null : s;
}

List<String> readStringList(Object? v) {
  if (v == null) return const [];
  if (v is String) return v.trim().isEmpty ? const [] : [v.trim()];
  if (v is List) {
    return [
      for (final e in v)
        if (e is Map) ...[
          if (readString(e['text'] ?? e['title'] ?? e['value']).isNotEmpty)
            readString(e['text'] ?? e['title'] ?? e['value']),
        ] else if (readString(e).isNotEmpty)
          readString(e),
    ];
  }
  return const [];
}

Map<String, dynamic> readMap(Object? v) {
  if (v is Map<String, dynamic>) return v;
  if (v is Map) return v.map((k, value) => MapEntry(k.toString(), value));
  return const {};
}

List<Map<String, dynamic>> readMapList(Object? v) {
  if (v is! List) return const [];
  return [for (final e in v) if (e is Map) readMap(e)];
}

double? readDouble(Object? v) {
  if (v is num) return v.toDouble();
  if (v is String) return double.tryParse(v.replaceAll(RegExp(r'[^0-9.\-]'), ''));
  return null;
}

bool readBool(Object? v) {
  if (v is bool) return v;
  if (v is String) return v.toLowerCase() == 'true' || v.toLowerCase() == 'yes';
  if (v is num) return v != 0;
  return false;
}

/// Parses a timestamp into seconds: 75, "75", "75s", "01:15", "1:01:15", "00:01:15.500".
double? parseTimestamp(Object? v) {
  if (v == null) return null;
  if (v is num) return v.toDouble();
  if (v is! String) return null;
  final s = v.trim().replaceAll(RegExp(r'[\[\]s]'), '');
  if (s.isEmpty) return null;
  if (!s.contains(':')) return double.tryParse(s);
  final parts = s.split(':');
  if (parts.length > 3) return null;
  double total = 0;
  for (final part in parts) {
    final n = double.tryParse(part);
    if (n == null) return null;
    total = total * 60 + n;
  }
  return total;
}

/// Formats seconds as `m:ss` or `h:mm:ss`.
String formatTimestamp(double? seconds) {
  if (seconds == null || seconds.isNaN || seconds < 0) return '';
  final total = seconds.floor();
  final h = total ~/ 3600;
  final m = (total % 3600) ~/ 60;
  final s = total % 60;
  String two(int n) => n.toString().padLeft(2, '0');
  return h > 0 ? '$h:${two(m)}:${two(s)}' : '$m:${two(s)}';
}

/// Picks a value from [allowed] (case/spacing-insensitive) or [fallback].
String readEnum(Object? v, List<String> allowed, String fallback) {
  final s = readString(v).toLowerCase().replaceAll(RegExp(r'[\s\-]+'), '_');
  return allowed.contains(s) ? s : fallback;
}
