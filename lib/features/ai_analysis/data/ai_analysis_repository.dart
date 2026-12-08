import 'package:cloud_firestore/cloud_firestore.dart';

import '../domain/ai_analysis_record.dart';
import '../domain/meeting_analysis.dart';
import '../domain/transcript.dart';

/// Saved AI runs live under the project:
/// organizations/{orgId}/leads/{leadId}/projects/{projectId}/aiAnalyses/{id}.
/// Rules: project readers can read; `meetings.record` can create; the author
/// or `projects.manage` can delete; documents are immutable.
class AiAnalysisRepository {
  AiAnalysisRepository(this._db);

  final FirebaseFirestore _db;

  /// Firestore documents are limited to 1 MiB; keep transcripts well below.
  static const int maxTranscriptChars = 300000;
  static const int maxSegments = 1500;

  DocumentReference<Map<String, dynamic>> _project(String orgId, String leadId, String projectId) => _db
      .collection('organizations')
      .doc(orgId)
      .collection('leads')
      .doc(leadId)
      .collection('projects')
      .doc(projectId);

  CollectionReference<Map<String, dynamic>> _analyses(String orgId, String leadId, String projectId) =>
      _project(orgId, leadId, projectId).collection('aiAnalyses');

  Stream<List<AiAnalysisRecord>> watchAnalyses(String orgId, String leadId, String projectId, {int limit = 50}) =>
      _analyses(orgId, leadId, projectId)
          .orderBy('createdAt', descending: true)
          .limit(limit)
          .snapshots()
          .map((s) => s.docs.map((d) => AiAnalysisRecord.fromMap(d.id, d.data())).toList());

  Stream<AiAnalysisRecord?> watchAnalysis(String orgId, String leadId, String projectId, String analysisId) =>
      _analyses(orgId, leadId, projectId)
          .doc(analysisId)
          .snapshots()
          .map((s) => s.exists ? AiAnalysisRecord.fromMap(s.id, s.data()!) : null);

  Future<List<AiAnalysisRecord>> recentAnalyses(String orgId, String leadId, String projectId, {int limit = 15}) async {
    final snap = await _analyses(orgId, leadId, projectId).orderBy('createdAt', descending: true).limit(limit).get();
    return snap.docs.map((d) => AiAnalysisRecord.fromMap(d.id, d.data())).toList();
  }

  /// Trims a transcript so the document stays inside Firestore limits.
  static Map<String, dynamic> transcriptForStorage(Transcript t) {
    final map = t.toMap();
    final full = t.fullText;
    map['fullText'] = full.length > maxTranscriptChars ? full.substring(0, maxTranscriptChars) : full;
    var segments = t.segments;
    if (segments.length > maxSegments) segments = segments.sublist(0, maxSegments);
    var chars = 0;
    final kept = <Map<String, dynamic>>[];
    for (final s in segments) {
      chars += s.text.length + s.speaker.length + 40;
      if (chars > maxTranscriptChars) break;
      kept.add(s.toMap());
    }
    map['segments'] = kept;
    return map;
  }

  Future<String> saveAnalysis({
    required String orgId,
    required String leadId,
    required String projectId,
    required String uid,
    required String userName,
    required String title,
    required AiSourceType sourceType,
    required MeetingLanguage language,
    required String provider,
    required String analysisModel,
    required Transcript transcript,
    required MeetingAnalysis analysis,
    String sourceFileName = '',
    String? transcriptionModel,
  }) async {
    final ref = _analyses(orgId, leadId, projectId).doc();
    final cleanTitle = title.trim().isNotEmpty
        ? title.trim()
        : (analysis.title.isNotEmpty ? analysis.title : 'Meeting analysis');
    await ref.set({
      'organizationId': orgId,
      'leadId': leadId,
      'projectId': projectId,
      'title': cleanTitle.length > 200 ? cleanTitle.substring(0, 200) : cleanTitle,
      'sourceType': sourceType.key,
      'sourceFileName': sourceFileName.length > 300 ? sourceFileName.substring(0, 300) : sourceFileName,
      'language': language.key,
      'provider': provider,
      'transcriptionModel': transcriptionModel,
      'analysisModel': analysisModel,
      'transcript': transcriptForStorage(transcript),
      'analysis': analysis.toMap(),
      'createdBy': uid,
      'createdByName': userName.length > 200 ? userName.substring(0, 200) : userName,
      'createdAt': FieldValue.serverTimestamp(),
    });
    return ref.id;
  }

  Future<void> deleteAnalysis(String orgId, String leadId, String projectId, String analysisId) =>
      _analyses(orgId, leadId, projectId).doc(analysisId).delete();

  /// Replaces the AI-maintained project overview and bumps its version.
  Future<void> updateProjectOverview({
    required String orgId,
    required String leadId,
    required String projectId,
    required String uid,
    required String overview,
    required int currentVersion,
  }) =>
      _project(orgId, leadId, projectId).update({
        'overview': overview,
        'overviewVersion': currentVersion + 1,
        'updatedBy': uid,
        'updatedAt': FieldValue.serverTimestamp(),
      });
}
