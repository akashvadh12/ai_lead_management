import 'package:cloud_firestore/cloud_firestore.dart';

DateTime? asDateTime(Object? value) {
  if (value is Timestamp) return value.toDate();
  if (value is DateTime) return value;
  return null;
}

String asString(Object? value, [String fallback = '']) => value is String ? value : fallback;

String? asNullableString(Object? value) => value is String && value.isNotEmpty ? value : null;

List<String> asStringList(Object? value) =>
    value is Iterable ? value.whereType<String>().toList() : const <String>[];

num? asNum(Object? value) => value is num ? value : null;
