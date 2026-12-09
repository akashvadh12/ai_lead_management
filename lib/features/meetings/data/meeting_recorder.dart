import 'package:record/record.dart';

/// Microphone recorder used by the meeting screen (abstracted for tests).
abstract class MeetingRecorder {
  /// Asks for microphone permission when needed. False if denied.
  Future<bool> ensurePermission();
  Future<void> start(String path);
  Future<void> pause();
  Future<void> resume();

  /// Stops and returns the file path, or null when nothing was recorded.
  Future<String?> stop();
  Future<void> cancel();

  /// Input level in dBFS (about -60 silence … 0 loud), sampled ~5×/s.
  Stream<double> levels();
  Future<void> dispose();
}

/// AAC (m4a), mono, 16 kHz, 64 kbps: about 0.5 MB per minute, well suited to
/// speech and accepted by Gemini as audio/mp4.
class DeviceMeetingRecorder implements MeetingRecorder {
  final AudioRecorder _recorder = AudioRecorder();

  static const RecordConfig config = RecordConfig(
    encoder: AudioEncoder.aacLc,
    bitRate: 64000,
    sampleRate: 16000,
    numChannels: 1,
    autoGain: true,
    noiseSuppress: true,
    echoCancel: true,
  );

  @override
  Future<bool> ensurePermission() => _recorder.hasPermission();

  @override
  Future<void> start(String path) => _recorder.start(config, path: path);

  @override
  Future<void> pause() => _recorder.pause();

  @override
  Future<void> resume() => _recorder.resume();

  @override
  Future<String?> stop() => _recorder.stop();

  @override
  Future<void> cancel() => _recorder.cancel();

  @override
  Stream<double> levels() =>
      _recorder.onAmplitudeChanged(const Duration(milliseconds: 200)).map((a) => a.current);

  @override
  Future<void> dispose() => _recorder.dispose();
}
