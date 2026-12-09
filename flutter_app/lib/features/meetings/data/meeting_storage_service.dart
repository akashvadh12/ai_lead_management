import 'dart:io';

import 'package:firebase_storage/firebase_storage.dart';

import '../../ai_analysis/data/ai_service.dart';
import 'meeting_audio_store.dart';

/// Metadata returned after uploading a meeting recording to Firebase Storage.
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

/// Syncs meeting audio files with Firebase Storage (`organizations/{orgId}/meetings/{meetingId}/{fileName}`)
/// while keeping [MeetingAudioStore] as the fast local cache.
class MeetingStorageService {
  MeetingStorageService(this._storage);

  final FirebaseStorage _storage;

  static String storagePathFor(String orgId, String meetingId, String fileName) =>
      'organizations/$orgId/meetings/$meetingId/$fileName';

  Future<UploadedAudio> uploadFile({
    required String orgId,
    required String meetingId,
    required File file,
    required String fileName,
    String? mimeType,
  }) async {
    final safeName = fileName.trim().isEmpty ? 'recording.m4a' : fileName.trim();
    final resolvedMime = mimeType ?? AiService.audioMimeType(safeName) ?? 'audio/mp4';
    final path = storagePathFor(orgId, meetingId, safeName);
    final ref = _storage.ref(path);
    final bytes = await file.length();
    await ref.putFile(file, SettableMetadata(contentType: resolvedMime));
    return UploadedAudio(
      storagePath: path,
      fileName: safeName,
      mimeType: resolvedMime,
      bytes: bytes,
    );
  }

  /// Downloads [storagePath] into [audioStore] so playback and transcription
  /// work seamlessly across devices.
  Future<SavedAudio?> downloadToLocal({
    required String storagePath,
    required String meetingId,
    required MeetingAudioStore audioStore,
    String? fileName,
    int durationSeconds = 0,
  }) async {
    final name = (fileName ?? storagePath.split('/').last).trim();
    final dot = name.lastIndexOf('.');
    final ext = dot >= 0 && dot + 1 < name.length ? name.substring(dot + 1) : 'm4a';
    final localPath = await audioStore.newRecordingPath(extension: ext);
    final file = File(localPath);
    try {
      await _storage.ref(storagePath).writeToFile(file);
      await audioStore.remember(meetingId, localPath, durationSeconds: durationSeconds);
      return await audioStore.infoFor(meetingId);
    } catch (_) {
      await audioStore.deletePath(localPath);
      rethrow;
    }
  }

  Future<void> deleteByPath(String? storagePath) async {
    if (storagePath == null || storagePath.isEmpty) return;
    try {
      await _storage.ref(storagePath).delete();
    } on FirebaseException catch (e) {
      if (e.code != 'object-not-found') rethrow;
    }
  }
}
