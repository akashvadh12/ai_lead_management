import 'dart:io';
import 'dart:typed_data';

import 'package:hive/hive.dart';
import 'package:path_provider/path_provider.dart';

/// Where a meeting's recording lives on this device.
class SavedAudio {
  const SavedAudio({required this.path, required this.bytes, this.durationSeconds = 0, this.savedAt, this.name = ''});
  final String path;
  final int bytes;
  final int durationSeconds;
  final DateTime? savedAt;

  /// The user's own label for the recording; empty until renamed.
  final String name;
}

/// Keeps meeting recordings on the device (Firebase Storage needs the Blaze
/// plan). The audio itself is a file in the app's private storage; a Hive box
/// indexes which file belongs to which meeting, so recordings can be
/// transcribed (and re-transcribed) later. Audio bytes are deliberately not
/// stored inside Hive, which keeps whole values in memory.
class MeetingAudioStore {
  MeetingAudioStore(this._box);

  static const boxName = 'meeting_audio';
  static Future<Box> openBox() => Hive.openBox(boxName);

  final Box _box;

  /// A new file path for a recording in the app's private storage.
  Future<String> newRecordingPath({String extension = 'm4a'}) async {
    final dir = Directory('${(await getApplicationDocumentsDirectory()).path}/recordings');
    if (!await dir.exists()) await dir.create(recursive: true);
    return '${dir.path}/meeting_${DateTime.now().millisecondsSinceEpoch}.$extension';
  }

  Future<void> remember(String meetingId, String path, {int durationSeconds = 0}) async {
    var bytes = 0;
    try {
      bytes = await File(path).length();
    } catch (_) {}
    await _box.put(meetingId, {
      'path': path,
      'bytes': bytes,
      'durationSeconds': durationSeconds,
      'savedAt': DateTime.now().millisecondsSinceEpoch,
    });
  }

  /// Index entry for [meetingId] when its file is still on this device.
  Future<SavedAudio?> infoFor(String meetingId) async {
    final raw = _box.get(meetingId);
    if (raw is! Map) return null;
    final path = raw['path'];
    if (path is! String || !await File(path).exists()) return null;
    final savedAt = raw['savedAt'];
    return SavedAudio(
      path: path,
      bytes: (raw['bytes'] as num?)?.toInt() ?? 0,
      durationSeconds: (raw['durationSeconds'] as num?)?.toInt() ?? 0,
      savedAt: savedAt is int ? DateTime.fromMillisecondsSinceEpoch(savedAt) : null,
      name: (raw['name'] as String?)?.trim() ?? '',
    );
  }

  /// Renames the recording (display name only; the file keeps its path).
  Future<void> rename(String meetingId, String name) async {
    final raw = _box.get(meetingId);
    if (raw is! Map) return;
    await _box.put(meetingId, {...raw, 'name': name.trim()});
  }

  /// The local recording of [meetingId], if it is still on this device.
  Future<File?> fileFor(String meetingId) async {
    final info = await infoFor(meetingId);
    return info == null ? null : File(info.path);
  }

  Future<void> forget(String meetingId) async {
    final file = await fileFor(meetingId);
    if (file != null) {
      try {
        await file.delete();
      } catch (_) {}
    }
    await _box.delete(meetingId);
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
