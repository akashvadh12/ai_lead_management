import '../../../core/network/api_client.dart';
import '../../../core/utils/firestore_utils.dart';
import '../domain/ai_analysis_record.dart';
import '../domain/meeting_analysis.dart';
import '../domain/transcript.dart';

/// Saved AI runs via project detail (`analyses` embedded on GET project).
class AiAnalysisRepository {
  AiAnalysisRepository(this._api);

  final ApiClient _api;

  static const int maxTranscriptChars = 300000;
  static const int maxSegments = 1500;

  AiAnalysisRecord _fromMap(Map<String, dynamic> r, {required String orgId, required String leadId, required String projectId}) {
    final transcriptRaw = r['transcript'] is Map
        ? Map<String, dynamic>.from(r['transcript'] as Map)
        : decodeJsonMap(r['transcriptJson'] as String?);
    final analysisRaw = r['analysis'] is Map
        ? Map<String, dynamic>.from(r['analysis'] as Map)
        : decodeJsonMap(r['analysisJson'] as String?);
    return AiAnalysisRecord(
      id: asString(r['id']),
      organizationId: asString(r['organizationId'], orgId),
      leadId: asString(r['leadId'], leadId),
      projectId: asString(r['projectId'], projectId),
      title: asString(r['title']),
      sourceType: AiSourceType.fromKey(asString(r['sourceType'])),
      sourceFileName: asString(r['sourceFileName']),
      language: MeetingLanguage.fromKey(asString(r['language'])),
      provider: asString(r['provider']),
      transcriptionModel: asNullableString(r['transcriptionModel']),
      analysisModel: asString(r['analysisModel']),
      transcript: Transcript.fromMap(transcriptRaw),
      analysis: MeetingAnalysis.fromMap(analysisRaw),
      createdBy: asString(r['createdBy']),
      createdByName: asString(r['createdByName']),
      createdAt: asDateTime(r['createdAt']),
    );
  }

  Future<List<AiAnalysisRecord>> _loadAnalyses(String orgId, String leadId, String projectId) async {
    final data = await _api.get('/organizations/$orgId/projects/$projectId');
    return (data['analyses'] as List? ?? const [])
        .whereType<Map>()
        .map((a) => _fromMap(Map<String, dynamic>.from(a), orgId: orgId, leadId: leadId, projectId: projectId))
        .toList();
  }

  Stream<List<AiAnalysisRecord>> watchAnalyses(String orgId, String leadId, String projectId, {int limit = 50}) =>
      watchSql<List<AiAnalysisRecord>>(() async {
        final list = await _loadAnalyses(orgId, leadId, projectId);
        return list.take(limit).toList();
      }, const ['analyses']);

  Stream<AiAnalysisRecord?> watchAnalysis(String orgId, String leadId, String projectId, String analysisId) =>
      watchAnalyses(orgId, leadId, projectId).map((list) {
        for (final item in list) {
          if (item.id == analysisId) return item;
        }
        return null;
      });

  Future<List<AiAnalysisRecord>> recentAnalyses(String orgId, String leadId, String projectId, {int limit = 15}) async {
    final list = await _loadAnalyses(orgId, leadId, projectId);
    return list.take(limit).toList();
  }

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

  /// Analyses are created by the server meeting worker. Client callers that
  /// previously inserted rows should enqueue `/process` instead.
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
    throw UnsupportedError(
      'AI analyses are persisted by the server meeting worker. Use meeting /process.',
    );
  }

  Future<void> deleteAnalysis(String orgId, String leadId, String projectId, String analysisId) async {
    await _api.delete('/organizations/$orgId/projects/$projectId/analyses/$analysisId');
    SqlSyncBus.instance.notify('analyses');
  }

  Future<void> updateProjectOverview({
    required String orgId,
    required String leadId,
    required String projectId,
    required String uid,
    required String overview,
    required int currentVersion,
  }) async {
    await _api.patch('/organizations/$orgId/projects/$projectId', {
      'overview': overview,
      'overviewVersion': currentVersion + 1,
    });
    SqlSyncBus.instance.notify('projects');
  }
}
