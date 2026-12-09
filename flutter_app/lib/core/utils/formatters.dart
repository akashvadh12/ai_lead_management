import 'package:intl/intl.dart';

class Formatters {
  const Formatters._();

  static String date(DateTime? value) => value == null ? '—' : DateFormat.yMMMd().format(value);

  static String dateTime(DateTime? value) =>
      value == null ? '—' : DateFormat.yMMMd().add_jm().format(value);

  static String relative(DateTime? value, {DateTime? now}) {
    if (value == null) return '—';
    final diff = (now ?? DateTime.now()).difference(value);
    if (diff.inSeconds < 60) return 'just now';
    if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
    if (diff.inHours < 24) return '${diff.inHours}h ago';
    if (diff.inDays < 7) return '${diff.inDays}d ago';
    return date(value);
  }

  static String money(num? amount, String? currency) {
    if (amount == null) return '—';
    final code = (currency == null || currency.isEmpty) ? 'INR' : currency;
    try {
      return NumberFormat.simpleCurrency(name: code).format(amount);
    } catch (_) {
      return '$code ${NumberFormat.decimalPattern().format(amount)}';
    }
  }

  static String initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.isEmpty) return '?';
    if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
    return (parts.first.substring(0, 1) + parts.last.substring(0, 1)).toUpperCase();
  }
}
