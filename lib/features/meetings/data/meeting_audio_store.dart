import 'dart:io';
import 'dart:typed_data';

import 'package:path_provider/path_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Keeps meeting recordings on the device (Firebase Storage needs the Blaze
/// plan). Remembers which file belongs to which meeting so processing can be
/// retried after a failure.
class MeetingAudioStore {
  MeetingAudioStore(this._prefs);

  final SharedPreferences _prefs;
  static const _prefix = 'meeting_audio_';

  /// A new file path for a recording in the app's private storage.
  Future<String> newRecordingPath() async {
    final dir = Directory('${(await getApplicationDocumentsDirectory()).path}/recordings');
    if (!await dir.exists()) await dir.create(recursive: true);
    return '${dir.path}/meeting_${DateTime.now().millisecondsSinceEpoch}.m4a';
  }

  Future<void> remember(String meetingId, String path) => _prefs.setString('$_prefix$meetingId', path);

  /// The local recording of [meetingId], if it is still on this device.
  Future<File?> fileFor(String meetingId) async {
    final path = _prefs.getString('$_prefix$meetingId');
    if (path == null) return null;
    final file = File(path);
    return await file.exists() ? file : null;
  }

  Future<void> forget(String meetingId) async {
    final file = await fileFor(meetingId);
    if (file != null) {
      try {
        await file.delete();
      } catch (_) {}
    }
    await _prefs.remove('$_prefix$meetingId');
  }

  Future<Uint8List> readBytes(String path) => File(path).readAsBytes();

  Future<void> deletePath(String path) async {
    try {
      final f = File(path);
      if (await f.exists()) await f.delete();
    } catch (_) {}
  }
}
