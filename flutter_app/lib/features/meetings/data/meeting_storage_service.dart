import 'dart:io';
import 'dart:typed_data';

import '../../../core/network/api_client.dart';
import '../../ai_analysis/data/ai_service.dart';
import 'meeting_audio_store.dart';

/// Metadata returned after uploading a meeting recording via GCS signed URL.
class UploadedAudio {
  const UploadedAudio({
    required this.storagePath,
    required this.fileName,
    required this.mimeType,
    required this.bytes,
  });

  final String storagePath;
  final String fileName;
  final String mimeType;
  final int bytes;
}

/// Uploads/downloads meeting audio through short-lived GCS signed URLs.
class MeetingStorageService {
  MeetingStorageService(this._api);

  final ApiClient _api;

  static String storagePathFor(String orgId, String meetingId, String fileName) =>
      'organizations/$orgId/meetings/$meetingId/$fileName';

  Future<UploadedAudio> uploadFile({
    required String orgId,
    required String meetingId,
    required File file,
    required String fileName,
    String? mimeType,
    int? durationSeconds,
    bool autoProcess = true,
  }) async {
    return uploadBytes(
      orgId: orgId,
      meetingId: meetingId,
      bytes: await file.readAsBytes(),
      fileName: fileName,
      mimeType: mimeType,
      durationSeconds: durationSeconds,
      autoProcess: autoProcess,
    );
  }

  /// Uploads in-memory audio bytes (signed URL PUT + confirm).
  ///
  /// With [autoProcess] (the default) the server starts transcription and
  /// analysis as soon as the upload is confirmed, in the background, so the app
  /// does not need to stay open. Pass false when the caller starts processing
  /// itself right after the upload.
  Future<UploadedAudio> uploadBytes({
    required String orgId,
    required String meetingId,
    required List<int> bytes,
    required String fileName,
    String? mimeType,
    int? durationSeconds,
    bool autoProcess = true,
  }) async {
    final safeName = fileName.trim().isEmpty ? 'recording.m4a' : fileName.trim();
    final resolvedMime = mimeType ?? AiService.audioMimeType(safeName) ?? 'audio/mp4';
    final issued = await _api.post('/organizations/$orgId/meetings/$meetingId/recording/upload-url', {
      'fileName': safeName,
      'mimeType': resolvedMime,
      'sizeBytes': bytes.length,
    });
    final url = asRequiredString(issued['url']);
    final method = asRequiredString(issued['method'], fallback: 'PUT');
    final contentType = asRequiredString(issued['contentType'], fallback: resolvedMime);
    final storagePath = asRequiredString(issued['storagePath']);

    await _api.uploadBytesToSignedUrl(
      url: url,
      method: method,
      contentType: contentType,
      bytes: Uint8List.fromList(bytes),
    );

    await _api.post('/organizations/$orgId/meetings/$meetingId/recording/confirm', {
      'storagePath': storagePath,
      'fileName': asRequiredString(issued['fileName'], fallback: safeName),
      'mimeType': contentType,
      if (durationSeconds != null) 'durationSeconds': durationSeconds,
      'autoProcess': autoProcess,
    });

    return UploadedAudio(
      storagePath: storagePath,
      fileName: asRequiredString(issued['fileName'], fallback: safeName),
      mimeType: contentType,
      bytes: bytes.length,
    );
  }

  /// Downloads recording into [audioStore] via signed GET URL.
  Future<SavedAudio?> downloadToLocal({
    required String orgId,
    required String meetingId,
    required String storagePath,
    required MeetingAudioStore audioStore,
    String? fileName,
    int durationSeconds = 0,
  }) async {
    final issued = await _api.get('/organizations/$orgId/meetings/$meetingId/recording/download-url');
    final url = asRequiredString(issued['url']);
    final name = (fileName ?? storagePath.split('/').last).trim();
    final dot = name.lastIndexOf('.');
    final ext = dot >= 0 && dot + 1 < name.length ? name.substring(dot + 1) : 'm4a';
    final localPath = await audioStore.newRecordingPath(extension: ext);
    final file = File(localPath);
    try {
      final bytes = await _api.downloadBytesFromUrl(url);
      await file.writeAsBytes(bytes, flush: true);
      await audioStore.remember(meetingId, localPath, durationSeconds: durationSeconds);
      return await audioStore.infoFor(meetingId);
    } catch (_) {
      await audioStore.deletePath(localPath);
      rethrow;
    }
  }

  Future<void> deleteByPath(String? storagePath) async {
    // Object deletion is handled by meeting DELETE on the server.
  }
}

String asRequiredString(Object? value, {String fallback = ''}) {
  if (value is String && value.isNotEmpty) return value;
  return fallback;
}
