import 'dart:convert';

import '../../../core/utils/firestore_utils.dart';
import '../../../generated/dataconnect/default.dart';
import '../../ai_analysis/data/ai_analysis_repository.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../../ai_analysis/domain/meeting_analysis.dart';
import '../../ai_analysis/domain/transcript.dart';
import '../domain/meeting.dart';

/// Meetings stored in Firebase SQL Connect (`Meeting` table).
class MeetingRepository {
  MeetingRepository([DefaultConnector? connector]) : _connector = connector;

  final DefaultConnector? _connector;
  DefaultConnector get _dc => _connector ?? DefaultConnector.instance;

  static String _clip(String s, int max) => s.length > max ? s.substring(0, max) : s;

  static Map<MeetingLanguage, Transcript> _decodeTranscripts(String? raw) {
    final stored = decodeJsonMap(raw);
    return {
      for (final l in transcriptLanguages)
        if (stored[l.key] is Map) l: Transcript.fromMap(Map<String, dynamic>.from(stored[l.key] as Map)),
    };
  }

  Meeting _fromOrgRow(ListOrgMeetingsMeetings m) {
    final tMap = decodeJsonMap(m.transcriptJson);
    final aMap = decodeJsonMap(m.analysisJson);
    return Meeting(
      id: m.id,
      organizationId: m.organizationId,
      title: m.title,
      status: MeetingStatus.fromKey(m.status),
      source: MeetingSource.fromKey(m.source),
      language: MeetingLanguage.fromKey(m.language),
      durationSeconds: m.durationSeconds,
      link: MeetingLink(
        leadId: m.leadId,
        leadName: m.leadName,
        projectId: m.projectId,
        projectName: m.projectName,
      ),
      analysisId: m.analysisId,
      summary: m.summary,
      errorMessage: m.errorMessage,
      transcript: tMap.isEmpty ? null : Transcript.fromMap(tMap),
      transcripts: _decodeTranscripts(m.transcriptsJson),
      analysis: aMap.isEmpty ? null : MeetingAnalysis.fromMap(aMap),
      transcriptionModel: m.transcriptionModel,
      analysisModel: m.analysisModel,
      audioStoragePath: m.audioStoragePath,
      audioFileName: m.audioFileName,
      audioMimeType: m.audioMimeType,
      audioBytes: m.audioBytes,
      createdBy: m.createdBy,
      createdByName: m.createdByName,
      createdAt: m.createdAt.toDateTime(),
      updatedAt: m.updatedAt.toDateTime(),
    );
  }

  Meeting _fromSingleRow(GetMeetingMeeting m) {
    final tMap = decodeJsonMap(m.transcriptJson);
    final aMap = decodeJsonMap(m.analysisJson);
    return Meeting(
      id: m.id,
      organizationId: m.organizationId,
      title: m.title,
      status: MeetingStatus.fromKey(m.status),
      source: MeetingSource.fromKey(m.source),
      language: MeetingLanguage.fromKey(m.language),
      durationSeconds: m.durationSeconds,
      link: MeetingLink(
        leadId: m.leadId,
        leadName: m.leadName,
        projectId: m.projectId,
        projectName: m.projectName,
      ),
      analysisId: m.analysisId,
      summary: m.summary,
      errorMessage: m.errorMessage,
      transcript: tMap.isEmpty ? null : Transcript.fromMap(tMap),
      transcripts: _decodeTranscripts(m.transcriptsJson),
      analysis: aMap.isEmpty ? null : MeetingAnalysis.fromMap(aMap),
      transcriptionModel: m.transcriptionModel,
      analysisModel: m.analysisModel,
      audioStoragePath: m.audioStoragePath,
      audioFileName: m.audioFileName,
      audioMimeType: m.audioMimeType,
      audioBytes: m.audioBytes,
      createdBy: m.createdBy,
      createdByName: m.createdByName,
      createdAt: m.createdAt.toDateTime(),
      updatedAt: m.updatedAt.toDateTime(),
    );
  }

  Stream<List<Meeting>> watchMeetings({
    required String orgId,
    required String uid,
    required bool canViewAll,
    int limit = 50,
  }) =>
      watchSql<List<Meeting>>(() async {
        final res = await _dc.listOrgMeetings(organizationId: orgId).execute();
        return res.data.meetings
            .map(_fromOrgRow)
            .where((m) => canViewAll || m.createdBy == uid)
            .take(limit)
            .toList();
      }, const ['meetings']);

  Stream<Meeting?> watchMeeting(String orgId, String meetingId) => watchSql<Meeting?>(() async {
        final res = await _dc.getMeeting(id: meetingId).execute();
        final row = res.data.meeting;
        if (row == null || row.organizationId != orgId) return null;
        return _fromSingleRow(row);
      }, const ['meetings']);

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
    final cleanTitle = title.trim().isEmpty ? 'Meeting' : title.trim();
    final builder = _dc.createMeeting(
      organizationId: orgId,
      leadName: link.leadName,
      projectName: link.projectName,
      title: _clip(cleanTitle, 200),
      status: status.key,
      source: source.key,
      language: language.key,
      durationSeconds: durationSeconds,
      provider: 'gemini',
      createdByName: _clip(userName, 200),
    )
      ..leadId(link.leadId)
      ..projectId(link.projectId)
      ..transcriptJson(transcript == null ? null : jsonEncode(AiAnalysisRepository.transcriptForStorage(transcript)));

    final res = await builder.execute();
    SqlSyncBus.instance.notify('meetings');
    return res.data.meeting_insert.id;
  }

  Future<void> markProcessing({required String orgId, required String meetingId, required String uid}) async {
    final builder = _dc.updateMeeting(id: meetingId)
      ..status(MeetingStatus.processing.key)
      ..errorMessage('');
    await builder.execute();
    SqlSyncBus.instance.notify('meetings');
  }

  Future<void> saveAudioMetadata({
    required String orgId,
    required String meetingId,
    required String uid,
    required String storagePath,
    required String fileName,
    required String mimeType,
    required int bytes,
  }) async {
    final builder = _dc.updateMeeting(id: meetingId)
      ..audioStoragePath(_clip(storagePath, 500))
      ..audioFileName(_clip(fileName, 300))
      ..audioMimeType(_clip(mimeType, 100))
      ..audioBytes(bytes);
    await builder.execute();
    SqlSyncBus.instance.notify('meetings');
  }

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
  }) async {
    final builder = _dc.updateMeeting(id: meetingId)
      ..status(MeetingStatus.completed.key)
      ..transcriptJson(jsonEncode(AiAnalysisRepository.transcriptForStorage(transcript)))
      ..analysisJson(jsonEncode(analysis.toMap()))
      ..summary(_clip(analysis.summary, 4000))
      ..errorMessage('')
      ..transcriptionModel(transcriptionModel)
      ..analysisModel(analysisModel)
      ..analysisId(analysisId);
    if (transcripts != null) {
      builder.transcriptsJson(jsonEncode(transcriptsForStorage(transcripts)));
    }
    await builder.execute();
    SqlSyncBus.instance.notify('meetings');
  }

  static Map<String, dynamic> transcriptsForStorage(Map<MeetingLanguage, Transcript> transcripts) => {
        for (final e in transcripts.entries)
          e.key.key: {
            'fullText': _clip(e.value.fullText, maxLanguageChars),
            'language': e.key.label,
            'speakers': e.value.speakers,
          },
      };

  static const maxLanguageChars = 100000;

  Future<void> saveTranscripts({
    required String orgId,
    required String meetingId,
    required String uid,
    required Map<MeetingLanguage, Transcript> transcripts,
    required Transcript primary,
    String? transcriptionModel,
  }) async {
    final builder = _dc.updateMeeting(id: meetingId)
      ..transcriptJson(jsonEncode(AiAnalysisRepository.transcriptForStorage(primary)))
      ..transcriptsJson(jsonEncode(transcriptsForStorage(transcripts)))
      ..transcriptionModel(transcriptionModel)
      ..errorMessage('');
    await builder.execute();
    SqlSyncBus.instance.notify('meetings');
  }

  Future<void> markRecorded({required String orgId, required String meetingId, required String uid, String message = ''}) async {
    final builder = _dc.updateMeeting(id: meetingId)
      ..status(MeetingStatus.recorded.key)
      ..errorMessage(message);
    await builder.execute();
    SqlSyncBus.instance.notify('meetings');
  }

  Future<void> markFailed({
    required String orgId,
    required String meetingId,
    required String uid,
    required String message,
  }) async {
    final builder = _dc.updateMeeting(id: meetingId)
      ..status(MeetingStatus.failed.key)
      ..errorMessage(_clip(message, 1000));
    await builder.execute();
    SqlSyncBus.instance.notify('meetings');
  }

  Future<void> rename({required String orgId, required String meetingId, required String uid, required String title}) async {
    final builder = _dc.updateMeeting(id: meetingId)
      ..title(_clip(title.trim().isEmpty ? 'Meeting' : title.trim(), 200));
    await builder.execute();
    SqlSyncBus.instance.notify('meetings');
  }

  Future<void> setLink({
    required String orgId,
    required String meetingId,
    required String uid,
    required MeetingLink link,
    String? analysisId,
  }) async {
    final builder = _dc.updateMeeting(id: meetingId)
      ..leadId(link.leadId)
      ..leadName(link.leadName)
      ..projectId(link.projectId)
      ..projectName(link.projectName)
      ..analysisId(analysisId);
    await builder.execute();
    SqlSyncBus.instance.notify('meetings');
  }

  Future<void> delete(String orgId, String meetingId) async {
    await _dc.deleteMeeting(id: meetingId).execute();
    SqlSyncBus.instance.notify('meetings');
  }
}
