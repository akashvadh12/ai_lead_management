import '../../../core/network/api_client.dart';
import '../../../core/utils/firestore_utils.dart';
import '../../ai_analysis/data/ai_analysis_repository.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../../ai_analysis/domain/meeting_analysis.dart';
import '../../ai_analysis/domain/speaker_person.dart';
import '../../ai_analysis/domain/transcript.dart';
import '../domain/meeting.dart';

/// Meetings via `/api/v1/organizations/{orgId}/meetings`.
class MeetingRepository {
  MeetingRepository(this._api);

  final ApiClient _api;

  static String _clip(String s, int max) => s.length > max ? s.substring(0, max) : s;

  static String sourceToApi(MeetingSource source) => switch (source) {
        MeetingSource.recording => 'recording',
        MeetingSource.audio => 'upload',
        MeetingSource.text => 'transcript',
      };

  static MeetingSource sourceFromApi(String? key) => switch (key) {
        'upload' || 'audio' => MeetingSource.audio,
        'transcript' || 'text' => MeetingSource.text,
        _ => MeetingSource.recording,
      };

  static MeetingLanguage _normalizeLang(String raw) {
    final lower = raw.trim().toLowerCase();
    if (lower == 'hi' || lower.startsWith('hi-') || lower == 'hindi') return MeetingLanguage.hindi;
    if (lower == 'hinglish') return MeetingLanguage.hinglish;
    if (lower == 'en' || lower.startsWith('en-') || lower == 'english') return MeetingLanguage.english;
    return MeetingLanguage.fromKey(lower);
  }

  static Map<MeetingLanguage, Transcript> _decodeTranscripts(dynamic raw) {
    final stored = raw is Map
        ? Map<String, dynamic>.from(raw)
        : decodeJsonMap(raw is String ? raw : null);
    final out = <MeetingLanguage, Transcript>{};
    for (final entry in stored.entries) {
      if (entry.value is! Map) continue;
      final lang = _normalizeLang(entry.key);
      if (lang == MeetingLanguage.auto) continue;
      out[lang] = Transcript.fromMap(Map<String, dynamic>.from(entry.value as Map));
    }
    return out;
  }

  Meeting _fromMap(Map<String, dynamic> m) {
    final tMap = m['transcript'] is Map
        ? Map<String, dynamic>.from(m['transcript'] as Map)
        : const <String, dynamic>{};
    final aMap = m['analysis'] is Map
        ? Map<String, dynamic>.from(m['analysis'] as Map)
        : const <String, dynamic>{};
    final transcripts = _decodeTranscripts(m['transcripts']);
    final rawPending = m['pendingLanguages'];
    final pendingLanguages = rawPending is List
        ? rawPending
            .whereType<String>()
            .map(_normalizeLang)
            .where((l) => l != MeetingLanguage.auto && !transcripts.containsKey(l))
            .toSet()
            .toList()
        : const <MeetingLanguage>[];
    final rawErrors = m['translationErrors'] is Map
        ? Map<String, dynamic>.from(m['translationErrors'] as Map)
        : const <String, dynamic>{};
    final translationErrors = <MeetingLanguage, String>{
      for (final e in rawErrors.entries)
        if (e.value is String && (e.value as String).trim().isNotEmpty) _normalizeLang(e.key): (e.value as String).trim(),
    };
    return Meeting(
      id: asString(m['id']),
      organizationId: asString(m['organizationId']),
      title: asString(m['title'], 'Meeting'),
      status: MeetingStatus.fromKey(asString(m['status'])),
      source: sourceFromApi(asString(m['source'])),
      language: MeetingLanguage.fromKey(asString(m['language'])),
      durationSeconds: (m['durationSeconds'] as num?)?.toInt() ?? 0,
      link: MeetingLink(
        leadId: asNullableString(m['leadId']),
        leadName: asString(m['leadName']),
        projectId: asNullableString(m['projectId']),
        projectName: asString(m['projectName']),
      ),
      analysisId: asNullableString(m['analysisId']),
      summary: asString(m['summary']),
      errorMessage: asString(m['errorMessage']),
      transcript: tMap.isEmpty ? null : Transcript.fromMap(tMap),
      transcripts: transcripts,
      pendingLanguages: pendingLanguages,
      translationErrors: translationErrors,
      analysis: aMap.isEmpty ? null : MeetingAnalysis.fromMap(aMap),
      transcriptionModel: asNullableString(m['transcriptionModel']),
      analysisModel: asNullableString(m['analysisModel']),
      audioStoragePath: asNullableString(m['audioStoragePath']),
      audioFileName: asNullableString(m['audioFileName']),
      audioMimeType: asNullableString(m['audioMimeType']),
      audioBytes: (m['audioBytes'] as num?)?.toInt(),
      createdBy: asString(m['createdBy']),
      createdByName: asString(m['createdByName']),
      createdAt: asDateTime(m['createdAt']),
      updatedAt: asDateTime(m['updatedAt']),
    );
  }

  Stream<List<Meeting>> watchMeetings({
    required String orgId,
    required String uid,
    required bool canViewAll,
    String? projectId,
    int limit = 50,
  }) =>
      watchSql<List<Meeting>>(() async {
        final data = await _api.get('/organizations/$orgId/meetings', query: {
          'limit': '$limit',
          'projectId': ?projectId,
        });
        return (data['items'] as List? ?? const [])
            .whereType<Map>()
            .map((m) => _fromMap(Map<String, dynamic>.from(m)))
            .where((m) => canViewAll || m.createdBy == uid)
            .where((m) => projectId == null || m.link.projectId == projectId)
            .toList();
      }, const ['meetings', 'analyses']);

  Stream<Meeting?> watchMeeting(String orgId, String meetingId) => watchSql<Meeting?>(() async {
        final data = await _api.get('/organizations/$orgId/meetings/$meetingId');
        if (asString(data['id']).isEmpty) return null;
        return _fromMap(data);
      }, const ['meetings', 'analyses']);

  Future<Meeting> getMeeting(String orgId, String meetingId) async {
    final data = await _api.get('/organizations/$orgId/meetings/$meetingId');
    return _fromMap(data);
  }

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
    List<SpeakerMapEntry> attendees = const [],
    MeetingStatus status = MeetingStatus.processing,
  }) async {
    final cleanTitle = title.trim().isEmpty ? 'Meeting' : title.trim();
    final res = await _api.post('/organizations/$orgId/meetings', {
      'title': _clip(cleanTitle, 200),
      'source': sourceToApi(source),
      'language': language.key,
      'durationSeconds': durationSeconds,
      'leadId': link.leadId,
      'leadName': link.leadName,
      'projectId': link.projectId,
      'projectName': link.projectName,
      if (transcript != null) 'transcript': AiAnalysisRepository.transcriptForStorage(transcript),
      'attendees': [
        for (final a in attendees)
          {
            'displayName': a.displayName,
            'type': speakerPersonTypeName(a.type),
            'refId': a.refId,
          },
      ],
      'provider': 'gemini',
    });
    // Align client status if caller wants processing immediately.
    if (status == MeetingStatus.processing && asString(res['status']) != MeetingStatus.processing.key) {
      await markProcessing(orgId: orgId, meetingId: asString(res['id']), uid: uid);
    }
    SqlSyncBus.instance.notify('meetings');
    return asString(res['id']);
  }

  Future<void> markProcessing({required String orgId, required String meetingId, required String uid}) async {
    await _api.patch('/organizations/$orgId/meetings/$meetingId', {
      'status': MeetingStatus.processing.key,
      'errorMessage': '',
    });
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
    // Metadata is confirmed via signed-upload confirm endpoint.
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
    await _api.patch('/organizations/$orgId/meetings/$meetingId', {
      'status': MeetingStatus.completed.key,
      'transcript': AiAnalysisRepository.transcriptForStorage(transcript),
      'analysis': analysis.toMap(),
      'summary': _clip(analysis.summary, 4000),
      'errorMessage': '',
      'transcriptionModel': transcriptionModel,
      'analysisModel': analysisModel,
      'analysisId': analysisId,
      if (transcripts != null) 'transcripts': transcriptsForStorage(transcripts),
    });
    SqlSyncBus.instance.notify('meetings');
  }

  static Map<String, dynamic> transcriptsForStorage(Map<MeetingLanguage, Transcript> transcripts) => {
        for (final e in transcripts.entries)
          e.key.key: {
            ...AiAnalysisRepository.transcriptForStorage(e.value),
            'language': e.key.label,
          },
      };

  Future<void> saveSpeakerMap({
    required String orgId,
    required String meetingId,
    required Map<MeetingLanguage, Transcript> transcripts,
    Transcript? primary,
  }) async {
    await _api.patch('/organizations/$orgId/meetings/$meetingId', {
      if (primary != null) 'transcript': AiAnalysisRepository.transcriptForStorage(primary),
      'transcripts': transcriptsForStorage(transcripts),
    });
    SqlSyncBus.instance.notify('meetings');
  }

  static const maxLanguageChars = 100000;

  Future<void> saveTranscripts({
    required String orgId,
    required String meetingId,
    required String uid,
    required Map<MeetingLanguage, Transcript> transcripts,
    required Transcript primary,
    String? transcriptionModel,
  }) async {
    await _api.patch('/organizations/$orgId/meetings/$meetingId', {
      'transcript': AiAnalysisRepository.transcriptForStorage(primary),
      'transcripts': transcriptsForStorage(transcripts),
      'transcriptionModel': transcriptionModel,
      'errorMessage': '',
    });
    SqlSyncBus.instance.notify('meetings');
  }

  Future<void> markRecorded({required String orgId, required String meetingId, required String uid, String message = ''}) async {
    await _api.patch('/organizations/$orgId/meetings/$meetingId', {
      'status': MeetingStatus.recorded.key,
      'errorMessage': message,
    });
    SqlSyncBus.instance.notify('meetings');
  }

  Future<void> markFailed({
    required String orgId,
    required String meetingId,
    required String uid,
    required String message,
  }) async {
    await _api.patch('/organizations/$orgId/meetings/$meetingId', {
      'status': MeetingStatus.failed.key,
      'errorMessage': _clip(message, 1000),
    });
    SqlSyncBus.instance.notify('meetings');
  }

  Future<void> rename({required String orgId, required String meetingId, required String uid, required String title}) async {
    await _api.patch('/organizations/$orgId/meetings/$meetingId', {
      'title': _clip(title.trim().isEmpty ? 'Meeting' : title.trim(), 200),
    });
    SqlSyncBus.instance.notify('meetings');
  }

  Future<void> setLink({
    required String orgId,
    required String meetingId,
    required String uid,
    required MeetingLink link,
  }) async {
    await _api.patch('/organizations/$orgId/meetings/$meetingId', {
      'leadId': link.leadId,
      'leadName': link.leadName,
      'projectId': link.projectId,
      'projectName': link.projectName,
    });
    SqlSyncBus.instance.notify('meetings');
  }

  /// Moves the meeting into an existing project ([projectId]) or into a project created on the
  /// spot ([newProjectName] for client [newProjectLeadId]). The server also re-points the meeting's
  /// client, its analyses and its saved PDFs at the new project.
  Future<Meeting> moveToProject({
    required String orgId,
    required String meetingId,
    String? projectId,
    String? newProjectName,
    String? newProjectLeadId,
  }) async {
    assert((projectId == null) != (newProjectName == null), 'Pass either projectId or newProjectName.');
    final data = await _api.post('/organizations/$orgId/meetings/$meetingId/move', {
      if (newProjectName != null)
        'newProject': {'name': _clip(newProjectName.trim(), 160), 'leadId': ?newProjectLeadId}
      else
        'projectId': projectId,
    });
    SqlSyncBus.instance.notifyChannels(const ['meetings', 'analyses', 'projects', 'dashboard']);
    return _fromMap(data);
  }

  Future<void> delete(String orgId, String meetingId) async {
    await _api.delete('/organizations/$orgId/meetings/$meetingId');
    SqlSyncBus.instance.notify('meetings');
  }

  /// Enqueue async worker and return job payload.
  Future<Map<String, dynamic>> enqueueProcess({
    required String orgId,
    required String meetingId,
    String? idempotencyKey,
  }) =>
      _api.post('/organizations/$orgId/meetings/$meetingId/process', {
        if (idempotencyKey != null) 'idempotencyKey': idempotencyKey,
      });

  /// Live progress of a long (chunked) meeting job; `job` is null for short meetings.
  Future<Map<String, dynamic>> getProgress({required String orgId, required String meetingId}) =>
      _api.get('/organizations/$orgId/meetings/$meetingId/progress');

  /// Redoes only the failed parts of a long meeting job.
  Future<Map<String, dynamic>> retryProgress({required String orgId, required String meetingId}) =>
      _api.post('/organizations/$orgId/meetings/$meetingId/progress/retry', {});

  /// Updates gaps, improvement suggestions, client follow-up Q&A answers/remarks, and PDF toggles.
  Future<Map<String, dynamic>> updateInsights({
    required String orgId,
    required String meetingId,
    required Map<String, dynamic> payload,
  }) =>
      _api.patch('/organizations/$orgId/meetings/$meetingId/insights', payload);

  /// Runs AI gap, improvement, and client follow-up question discovery on an existing meeting.
  Future<Map<String, dynamic>> generateInsights({
    required String orgId,
    required String meetingId,
  }) =>
      _api.post('/organizations/$orgId/meetings/$meetingId/insights/generate', {});

  /// Creates (or refreshes) the per-ask cards from the meeting's transcript.
  Future<Map<String, dynamic>> generateClientAsks({
    required String orgId,
    required String meetingId,
  }) =>
      _api.post('/organizations/$orgId/meetings/$meetingId/insights/client-asks', {});

  /// Base web origin for public links like `/qa/<token>`.
  String get webOrigin => _api.baseUrl.replaceFirst(RegExp(r'/api/v1/?$'), '');

  /// Creates or returns the shareable public Client Q&A link path (`/qa/<token>`).
  Future<Map<String, dynamic>> createQaLink({
    required String orgId,
    required String meetingId,
  }) =>
      _api.post('/organizations/$orgId/meetings/$meetingId/qa-link', {});

  Future<Map<String, dynamic>> getJob({
    required String orgId,
    required String meetingId,
    required String jobId,
  }) =>
      _api.get('/organizations/$orgId/meetings/$meetingId/jobs/$jobId');

  /// Server-side transcription of the uploaded audio (Gemini), optionally
  /// translated into [languages] asynchronously after Stage 1 completes.
  Future<Meeting> transcribe({
    required String orgId,
    required String meetingId,
    String? language,
    List<String> languages = const [],
    bool analyze = false,
    bool onlyMissing = false,
    bool asyncMode = true,
  }) async {
    final data = await _api.post('/organizations/$orgId/meetings/$meetingId/transcribe', {
      'language': ?language,
      'languages': languages,
      'analyze': analyze,
      if (onlyMissing) 'onlyMissing': true,
      if (asyncMode) 'async': true,
    });
    SqlSyncBus.instance.notify('meetings');
    if (analyze) SqlSyncBus.instance.notify('analyses');
    return _fromMap(data);
  }

  /// (Re)generates the analysis from the saved transcript.
  Future<Meeting> analyze({required String orgId, required String meetingId, String? language}) async {
    final data = await _api.post('/organizations/$orgId/meetings/$meetingId/analyze', {
      if (language != null) 'language': language,
    });
    SqlSyncBus.instance.notify('meetings');
    SqlSyncBus.instance.notify('analyses');
    return _fromMap(data);
  }

  /// Sends the meeting analysis to members (in-app inbox + email when configured).
  /// Returns the number of recipients.
  Future<int> sendAnalysis({
    required String orgId,
    required String meetingId,
    List<String>? recipientUids,
    String message = '',
  }) async {
    final data = await _api.post('/organizations/$orgId/meetings/$meetingId/send', {
      if (recipientUids != null) 'recipientUids': recipientUids,
      'message': message,
    });
    final r = data['recipients'];
    return r is List ? r.length : 0;
  }
}
