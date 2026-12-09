import 'dart:convert';

import '../../../core/utils/firestore_utils.dart';
import '../../../generated/dataconnect/default.dart';
import '../domain/ai_analysis_record.dart';
import '../domain/meeting_analysis.dart';
import '../domain/transcript.dart';

/// Saved AI runs stored in Firebase SQL Connect (`AiAnalysis` table).
class AiAnalysisRepository {
  AiAnalysisRepository([DefaultConnector? connector]) : _connector = connector;

  final DefaultConnector? _connector;
  DefaultConnector get _dc => _connector ?? DefaultConnector.instance;

  static const int maxTranscriptChars = 300000;
  static const int maxSegments = 1500;

  AiAnalysisRecord _fromRow(ListProjectAnalysesAiAnalyses r) => AiAnalysisRecord(
        id: r.id,
        organizationId: r.organizationId,
        leadId: r.leadId,
        projectId: r.projectId,
        title: r.title,
        sourceType: AiSourceType.fromKey(r.sourceType),
        sourceFileName: r.sourceFileName,
        language: MeetingLanguage.fromKey(r.language),
        provider: r.provider,
        transcriptionModel: r.transcriptionModel,
        analysisModel: r.analysisModel,
        transcript: Transcript.fromMap(decodeJsonMap(r.transcriptJson)),
        analysis: MeetingAnalysis.fromMap(decodeJsonMap(r.analysisJson)),
        createdBy: r.createdBy,
        createdByName: r.createdByName,
        createdAt: r.createdAt.toDateTime(),
      );

  Stream<List<AiAnalysisRecord>> watchAnalyses(String orgId, String leadId, String projectId, {int limit = 50}) =>
      watchSql<List<AiAnalysisRecord>>(() async {
        final res = await _dc.listProjectAnalyses(projectId: projectId).execute();
        return res.data.aiAnalyses
            .where((a) => a.organizationId == orgId)
            .take(limit)
            .map(_fromRow)
            .toList();
      }, const ['analyses']);

  Stream<AiAnalysisRecord?> watchAnalysis(String orgId, String leadId, String projectId, String analysisId) =>
      watchAnalyses(orgId, leadId, projectId).map((list) {
        for (final item in list) {
          if (item.id == analysisId) return item;
        }
        return null;
      });

  Future<List<AiAnalysisRecord>> recentAnalyses(String orgId, String leadId, String projectId, {int limit = 15}) async {
    final res = await _dc.listProjectAnalyses(projectId: projectId).execute();
    return res.data.aiAnalyses
        .where((a) => a.organizationId == orgId)
        .take(limit)
        .map(_fromRow)
        .toList();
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
    final cleanTitle = title.trim().isNotEmpty
        ? title.trim()
        : (analysis.title.isNotEmpty ? analysis.title : 'Meeting analysis');
    final builder = _dc.createAiAnalysis(
      organizationId: orgId,
      leadId: leadId,
      projectId: projectId,
      title: cleanTitle.length > 200 ? cleanTitle.substring(0, 200) : cleanTitle,
      sourceType: sourceType.key,
      sourceFileName: sourceFileName.length > 300 ? sourceFileName.substring(0, 300) : sourceFileName,
      language: language.key,
      provider: provider,
      analysisModel: analysisModel,
      transcriptJson: jsonEncode(transcriptForStorage(transcript)),
      analysisJson: jsonEncode(analysis.toMap()),
      createdByName: userName.length > 200 ? userName.substring(0, 200) : userName,
    )..transcriptionModel(transcriptionModel);

    final res = await builder.execute();
    SqlSyncBus.instance.notify('analyses');
    return res.data.aiAnalysis_insert.id;
  }

  Future<void> deleteAnalysis(String orgId, String leadId, String projectId, String analysisId) async {
    await _dc.deleteAiAnalysis(id: analysisId).execute();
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
    final builder = _dc.updateProject(id: projectId)
      ..overview(overview)
      ..overviewVersion(currentVersion + 1);
    await builder.execute();
    SqlSyncBus.instance.notify('projects');
  }
}
