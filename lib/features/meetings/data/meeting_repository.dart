import 'package:cloud_firestore/cloud_firestore.dart';

import '../../ai_analysis/data/ai_analysis_repository.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../../ai_analysis/domain/meeting_analysis.dart';
import '../../ai_analysis/domain/transcript.dart';
import '../domain/meeting.dart';

/// Meetings live at organizations/{orgId}/meetings/{meetingId}.
/// Rules: the author can always read their meetings; members with both
/// `meetings.view` and `projects.view` can read all; `meetings.record`
/// creates; the author or `projects.manage` updates and deletes.
class MeetingRepository {
  MeetingRepository(this._db);

  final FirebaseFirestore _db;

  CollectionReference<Map<String, dynamic>> _meetings(String orgId) =>
      _db.collection('organizations').doc(orgId).collection('meetings');

  static String _clip(String s, int max) => s.length > max ? s.substring(0, max) : s;

  /// Organisation meetings, newest first. Members who cannot see every
  /// meeting only get their own (the query must match the rules).
  Stream<List<Meeting>> watchMeetings({
    required String orgId,
    required String uid,
    required bool canViewAll,
    int limit = 50,
  }) {
    Query<Map<String, dynamic>> q = _meetings(orgId);
    if (!canViewAll) q = q.where('createdBy', isEqualTo: uid);
    return q
        .orderBy('createdAt', descending: true)
        .limit(limit)
        .snapshots()
        .map((s) => s.docs.map((d) => Meeting.fromMap(d.id, d.data())).toList());
  }

  Stream<Meeting?> watchMeeting(String orgId, String meetingId) => _meetings(orgId)
      .doc(meetingId)
      .snapshots()
      .map((s) => s.exists ? Meeting.fromMap(s.id, s.data()!) : null);

  /// Creates the meeting in the `processing` state before AI runs, so the
  /// recording is never "lost" if processing fails.
  Future<String> create({
    required String orgId,
    required String uid,
    required String userName,
    required String title,
    required MeetingSource source,
    required MeetingLanguage language,
    required MeetingLink link,
    int durationSeconds = 0,
    Transcript? transcript,
    MeetingStatus status = MeetingStatus.processing,
  }) async {
    final ref = _meetings(orgId).doc();
    final cleanTitle = title.trim().isEmpty ? 'Meeting' : title.trim();
    await ref.set({
      'organizationId': orgId,
      'title': _clip(cleanTitle, 200),
      'status': status.key,
      'source': source.key,
      'language': language.key,
      'durationSeconds': durationSeconds,
      ...link.toMap(),
      'analysisId': null,
      'summary': '',
      'errorMessage': '',
      'transcript': transcript == null ? null : AiAnalysisRepository.transcriptForStorage(transcript),
      'analysis': null,
      'transcripts': null,
      'provider': 'gemini',
      'transcriptionModel': null,
      'analysisModel': null,
      'createdBy': uid,
      'createdByName': _clip(userName, 200),
      'createdAt': FieldValue.serverTimestamp(),
      'updatedBy': uid,
      'updatedAt': FieldValue.serverTimestamp(),
    });
    return ref.id;
  }

  Future<void> markProcessing({required String orgId, required String meetingId, required String uid}) =>
      _meetings(orgId).doc(meetingId).update({
        'status': MeetingStatus.processing.key,
        'errorMessage': '',
        'updatedBy': uid,
        'updatedAt': FieldValue.serverTimestamp(),
      });

  Future<void> saveResults({
    required String orgId,
    required String meetingId,
    required String uid,
    required Transcript transcript,
    required MeetingAnalysis analysis,
    String? transcriptionModel,
    required String analysisModel,
    String? analysisId,
    Map<MeetingLanguage, Transcript>? transcripts,
  }) =>
      _meetings(orgId).doc(meetingId).update({
        'status': MeetingStatus.completed.key,
        'transcript': AiAnalysisRepository.transcriptForStorage(transcript),
        if (transcripts != null) 'transcripts': transcriptsForStorage(transcripts),
        'analysis': analysis.toMap(),
        'summary': _clip(analysis.summary, 4000),
        'errorMessage': '',
        'transcriptionModel': transcriptionModel,
        'analysisModel': analysisModel,
        'analysisId': analysisId,
        'updatedBy': uid,
        'updatedAt': FieldValue.serverTimestamp(),
      });

  /// One transcript per language. Segments are dropped (only the primary
  /// `transcript` keeps timestamps) and text is clipped so three languages
  /// stay inside the Firestore document limit.
  static Map<String, dynamic> transcriptsForStorage(Map<MeetingLanguage, Transcript> transcripts) => {
        for (final e in transcripts.entries)
          e.key.key: {
            'fullText': _clip(e.value.fullText, maxLanguageChars),
            'language': e.key.label,
            'speakers': e.value.speakers,
          },
      };

  static const maxLanguageChars = 100000;

  /// Replaces only the per-language transcripts (and the primary one) after a
  /// re-transcribe, keeping the existing analysis.
  Future<void> saveTranscripts({
    required String orgId,
    required String meetingId,
    required String uid,
    required Map<MeetingLanguage, Transcript> transcripts,
    required Transcript primary,
    String? transcriptionModel,
  }) =>
      _meetings(orgId).doc(meetingId).update({
        'transcript': AiAnalysisRepository.transcriptForStorage(primary),
        'transcripts': transcriptsForStorage(transcripts),
        'transcriptionModel': transcriptionModel,
        'errorMessage': '',
        'updatedBy': uid,
        'updatedAt': FieldValue.serverTimestamp(),
      });

  Future<void> markRecorded({required String orgId, required String meetingId, required String uid, String message = ''}) =>
      _meetings(orgId).doc(meetingId).update({
        'status': MeetingStatus.recorded.key,
        'errorMessage': message,
        'updatedBy': uid,
        'updatedAt': FieldValue.serverTimestamp(),
      });

  Future<void> markFailed({
    required String orgId,
    required String meetingId,
    required String uid,
    required String message,
  }) =>
      _meetings(orgId).doc(meetingId).update({
        'status': MeetingStatus.failed.key,
        'errorMessage': _clip(message, 1000),
        'updatedBy': uid,
        'updatedAt': FieldValue.serverTimestamp(),
      });

  Future<void> rename({required String orgId, required String meetingId, required String uid, required String title}) =>
      _meetings(orgId).doc(meetingId).update({
        'title': _clip(title.trim().isEmpty ? 'Meeting' : title.trim(), 200),
        'updatedBy': uid,
        'updatedAt': FieldValue.serverTimestamp(),
      });

  Future<void> setLink({
    required String orgId,
    required String meetingId,
    required String uid,
    required MeetingLink link,
    String? analysisId,
  }) =>
      _meetings(orgId).doc(meetingId).update({
        ...link.toMap(),
        'analysisId': analysisId,
        'updatedBy': uid,
        'updatedAt': FieldValue.serverTimestamp(),
      });

  Future<void> delete(String orgId, String meetingId) => _meetings(orgId).doc(meetingId).delete();
}
