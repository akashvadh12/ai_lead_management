import 'dart:async';
import 'dart:convert';

import 'package:firebase_data_connect/firebase_data_connect.dart';

DateTime? asDateTime(Object? value) {
  if (value is Timestamp) return value.toDateTime();
  if (value is DateTime) return value;
  if (value is String && value.isNotEmpty) return DateTime.tryParse(value);
  return null;
}

String asString(Object? value, [String fallback = '']) => value is String ? value : fallback;

String? asNullableString(Object? value) => value is String && value.isNotEmpty ? value : null;

List<String> asStringList(Object? value) =>
    value is Iterable ? value.whereType<String>().toList() : const <String>[];

List<String> decodeStringList(String? raw) {
  if (raw == null || raw.isEmpty) return const <String>[];
  try {
    final decoded = jsonDecode(raw);
    if (decoded is Iterable) return decoded.whereType<String>().toList();
  } catch (_) {}
  return const <String>[];
}

Map<String, dynamic> decodeJsonMap(String? raw) {
  if (raw == null || raw.isEmpty) return const <String, dynamic>{};
  try {
    final decoded = jsonDecode(raw);
    if (decoded is Map) return Map<String, dynamic>.from(decoded);
  } catch (_) {}
  return const <String, dynamic>{};
}

num? asNum(Object? value) => value is num ? value : null;

/// Broadcast invalidation bus so SQL Connect queries react instantaneously to
/// local mutations without needing Firestore snapshot listeners.
class SqlSyncBus {
  SqlSyncBus._();
  static final SqlSyncBus instance = SqlSyncBus._();

  final Map<String, StreamController<void>> _channels = {};

  Stream<void> stream(String channel) =>
      _channels.putIfAbsent(channel, () => StreamController<void>.broadcast()).stream;

  void notify(String channel) {
    final controller = _channels[channel];
    if (controller != null && !controller.isClosed) {
      controller.add(null);
    }
  }

  void notifyAll() {
    for (final controller in _channels.values) {
      if (!controller.isClosed) {
        controller.add(null);
      }
    }
  }
}

/// Emits the initial [loader] result immediately, then re-runs whenever
/// [channels] receive a mutation notification (plus an optional periodic sync).
Stream<T> watchSql<T>(
  Future<T> Function() loader,
  List<String> channels, {
  Duration? pollInterval = const Duration(seconds: 25),
}) {
  late final StreamController<T> controller;
  final subs = <StreamSubscription<void>>[];
  Timer? timer;
  var closed = false;

  Future<void> emit() async {
    if (closed) return;
    try {
      final value = await loader();
      if (!closed) controller.add(value);
    } catch (e, st) {
      if (!closed) controller.addError(e, st);
    }
  }

  controller = StreamController<T>(
    onListen: () {
      void Function()? refresh;
      refresh = () => unawaited(emit());
      for (final ch in channels) {
        subs.add(SqlSyncBus.instance.stream(ch).listen((_) => refresh!()));
      }
      if (pollInterval != null) {
        timer = Timer.periodic(pollInterval, (_) => refresh!());
      }
      refresh();
    },
    onCancel: () async {
      closed = true;
      timer?.cancel();
      for (final s in subs) {
        await s.cancel();
      }
    },
  );
  return controller.stream;
}
