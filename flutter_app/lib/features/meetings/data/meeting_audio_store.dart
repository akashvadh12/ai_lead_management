import 'dart:io';
import 'dart:typed_data';

import 'package:path_provider/path_provider.dart';

/// Temporary on-device buffer info for a meeting recording synced via Firebase Storage.
class SavedAudio {
  const SavedAudio({
    required this.path,
    required this.bytes,
    this.durationSeconds = 0,
    this.savedAt,
    this.name = '',
  });

  final String path;
  final int bytes;
  final int durationSeconds;
  final DateTime? savedAt;
  final String name;
}

/// Manages temporary audio cache files in the OS temp directory (no Hive).
/// Permanent recordings live in Firebase Storage with metadata in SQL Connect.
class MeetingAudioStore {
  final Map<String, SavedAudio> _memoryIndex = {};

  Future<String> newRecordingPath({String extension = 'm4a'}) async {
    final dir = Directory('${(await getTemporaryDirectory()).path}/meeting_audio_cache');
    if (!await dir.exists()) await dir.create(recursive: true);
    return '${dir.path}/meeting_${DateTime.now().millisecondsSinceEpoch}.$extension';
  }

  Future<void> remember(String meetingId, String path, {int durationSeconds = 0}) async {
    var bytes = 0;
    try {
      bytes = await File(path).length();
    } catch (_) {}
    _memoryIndex[meetingId] = SavedAudio(
      path: path,
      bytes: bytes,
      durationSeconds: durationSeconds,
      savedAt: DateTime.now(),
    );
  }

  Future<SavedAudio?> infoFor(String meetingId) async {
    final existing = _memoryIndex[meetingId];
    if (existing != null && await File(existing.path).exists()) {
      return existing;
    }
    return null;
  }

  Future<void> rename(String meetingId, String name) async {
    final existing = _memoryIndex[meetingId];
    if (existing == null) return;
    _memoryIndex[meetingId] = SavedAudio(
      path: existing.path,
      bytes: existing.bytes,
      durationSeconds: existing.durationSeconds,
      savedAt: existing.savedAt,
      name: name.trim(),
    );
  }

  Future<File?> fileFor(String meetingId) async {
    final info = await infoFor(meetingId);
    return info == null ? null : File(info.path);
  }

  Future<void> forget(String meetingId) async {
    final existing = _memoryIndex.remove(meetingId);
    if (existing != null) await deletePath(existing.path);
  }

  Future<Uint8List> readBytes(String path) => File(path).readAsBytes();

  Future<void> writeBytes(String path, Uint8List bytes) => File(path).writeAsBytes(bytes, flush: true);

  Future<void> deletePath(String path) async {
    try {
      final f = File(path);
      if (await f.exists()) await f.delete();
    } catch (_) {}
  }
}
