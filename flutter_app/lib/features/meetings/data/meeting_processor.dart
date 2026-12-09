import '../../../core/errors/app_exception.dart';
import '../../../core/utils/firestore_utils.dart';
import '../../ai_analysis/data/ai_analysis_repository.dart';
import '../../ai_analysis/data/ai_service.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../../ai_analysis/domain/ai_exception.dart';
import '../../ai_analysis/domain/meeting_analysis.dart';
import '../../ai_analysis/domain/transcript.dart';
import '../domain/meeting.dart';
import 'meeting_repository.dart';

/// Enqueues server-side meeting processing (`/process`) and polls job status.
/// Text-only runs attach the transcript first, then reuse the same worker path.
class MeetingProcessor {
  MeetingProcessor({required this.ai, required this.meetings, required this.analyses});

  final AiService ai;
  final MeetingRepository meetings;
  final AiAnalysisRepository analyses;

  Future<void> process({
    required String orgId,
    required String meetingId,
    required String uid,
    required String userName,
    required String title,
    required MeetingLanguage language,
    required MeetingLink link,
    required ProjectAiContext context,
    AudioInput? audio,
    Transcript? transcript,
    void Function(AiProgress progress)? onProgress,
  }) async {
    try {
      onProgress?.call(AiProgress.preparing);
      if (audio != null) {
        onProgress?.call(AiProgress.uploading);
      } else if (transcript != null && !transcript.isEmpty) {
        await meetings.saveTranscripts(
          orgId: orgId,
          meetingId: meetingId,
          uid: uid,
          transcripts: {language == MeetingLanguage.auto ? MeetingLanguage.english : language: transcript},
          primary: transcript,
        );
      } else {
        throw const AppException('There is nothing to analyse in this meeting.');
      }

      onProgress?.call(AiProgress.processing);
      await meetings.markProcessing(orgId: orgId, meetingId: meetingId, uid: uid);
      await _enqueueAndWait(orgId: orgId, meetingId: meetingId, onProgress: onProgress);
      onProgress?.call(AiProgress.saving);
      SqlSyncBus.instance.notify('meetings');
      SqlSyncBus.instance.notify('analyses');
    } catch (e) {
      try {
        await meetings.markFailed(orgId: orgId, meetingId: meetingId, uid: uid, message: describeAiError(e));
      } catch (_) {}
      rethrow;
    }
  }

  Future<void> transcribeMeeting({
    required String orgId,
    required String meetingId,
    required String uid,
    required String userName,
    required String title,
    required MeetingLink link,
    required ProjectAiContext context,
    required AudioInput audio,
    required List<MeetingLanguage> languages,
    Map<MeetingLanguage, Transcript> existingTranscripts = const {},
    MeetingAnalysis? existingAnalysis,
    void Function(AiProgress progress)? onProgress,
    void Function(MeetingLanguage language)? onLanguage,
  }) async {
    try {
      onProgress?.call(AiProgress.processing);
      for (final language in languages) {
        onLanguage?.call(language);
      }
      await meetings.markProcessing(orgId: orgId, meetingId: meetingId, uid: uid);
      await _enqueueAndWait(orgId: orgId, meetingId: meetingId, onProgress: onProgress);
      onProgress?.call(AiProgress.saving);
      SqlSyncBus.instance.notify('meetings');
      SqlSyncBus.instance.notify('analyses');
    } catch (e) {
      if (existingAnalysis == null) {
        try {
          await meetings.markFailed(orgId: orgId, meetingId: meetingId, uid: uid, message: describeAiError(e));
        } catch (_) {}
      }
      rethrow;
    }
  }

  Future<void> _enqueueAndWait({
    required String orgId,
    required String meetingId,
    void Function(AiProgress progress)? onProgress,
  }) async {
    final enqueued = await meetings.enqueueProcess(orgId: orgId, meetingId: meetingId);
    final job = enqueued['job'];
    final jobId = job is Map ? (job['id'] as String?) : null;
    if (jobId == null || jobId.isEmpty) {
      throw const AppException('Processing job was not created.');
    }

    const pollEvery = Duration(seconds: 2);
    const timeout = Duration(minutes: 15);
    final started = DateTime.now();
    while (true) {
      if (DateTime.now().difference(started) > timeout) {
        throw const AppException('Meeting processing timed out. Check the meeting status and try again.');
      }
      final status = await meetings.getJob(orgId: orgId, meetingId: meetingId, jobId: jobId);
      final state = (status['status'] as String? ?? '').toLowerCase();
      if (state == 'completed' || state == 'succeeded' || state == 'done') {
        return;
      }
      if (state == 'failed' || state == 'error') {
        final msg = (status['errorMessage'] as String?)?.trim();
        throw AppException(msg == null || msg.isEmpty ? 'Meeting processing failed.' : msg);
      }
      onProgress?.call(AiProgress.analyzing);
      await Future<void>.delayed(pollEvery);
    }
  }

  /// Analyses are now created by the async worker; kept for API compatibility.
  Future<String> saveToProject({
    required String orgId,
    required String uid,
    required String userName,
    required String title,
    required MeetingLanguage language,
    required MeetingLink link,
    required AiSourceType source,
    required Transcript transcript,
    required MeetingAnalysis analysis,
    String sourceFileName = '',
    String? transcriptionModel,
    required String analysisModel,
  }) =>
      analyses.saveAnalysis(
        orgId: orgId,
        leadId: link.leadId!,
        projectId: link.projectId!,
        uid: uid,
        userName: userName,
        title: title,
        sourceType: source,
        sourceFileName: sourceFileName,
        language: language,
        provider: 'gemini',
        transcriptionModel: transcriptionModel,
        analysisModel: analysisModel.isEmpty ? 'gemini' : analysisModel,
        transcript: transcript,
        analysis: analysis,
      );
}

/// Short message for errors stored on a failed meeting.
String describeAiError(Object e) => e is AiException ? e.message : describeError(e);
