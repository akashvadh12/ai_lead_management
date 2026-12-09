import '../../ai_analysis/data/ai_analysis_repository.dart';
import '../../ai_analysis/data/ai_service.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../../ai_analysis/domain/meeting_analysis.dart';
import '../../ai_analysis/domain/transcript.dart';
import '../../../core/errors/app_exception.dart';
import '../../ai_analysis/domain/ai_exception.dart';
import '../domain/meeting.dart';
import 'meeting_repository.dart';

/// Runs Gemini on a saved meeting: transcription (audio) → meeting analysis →
/// save results on the meeting → copy to the linked project's AI analyses.
/// On failure the meeting is marked `failed` with a readable message.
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
      final Transcript text;
      if (audio != null) {
        text = await ai.transcribeAudio(audio, language: language, onProgress: onProgress);
      } else if (transcript != null && !transcript.isEmpty) {
        text = transcript;
      } else {
        throw const AppException('There is nothing to analyse in this meeting.');
      }
      onProgress?.call(AiProgress.analyzing);
      final analysis = await ai.analyzeTranscript(text, language: language, context: context);
      onProgress?.call(AiProgress.saving);
      final transcriptionModel = audio != null ? ai.lastTranscriptionModel : null;
      final analysisModel = ai.lastAnalysisModel ?? '';
      final analysisId = link.hasProject
          ? await saveToProject(
              orgId: orgId,
              uid: uid,
              userName: userName,
              title: title,
              language: language,
              link: link,
              source: audio != null ? AiSourceType.audio : AiSourceType.text,
              sourceFileName: audio?.fileName ?? '',
              transcript: text,
              analysis: analysis,
              transcriptionModel: transcriptionModel,
              analysisModel: analysisModel,
            )
          : null;
      await meetings.saveResults(
        orgId: orgId,
        meetingId: meetingId,
        uid: uid,
        transcript: text,
        analysis: analysis,
        transcriptionModel: transcriptionModel,
        analysisModel: analysisModel.isEmpty ? 'gemini' : analysisModel,
        analysisId: analysisId,
      );
    } catch (e) {
      try {
        await meetings.markFailed(orgId: orgId, meetingId: meetingId, uid: uid, message: describeAiError(e));
      } catch (_) {}
      rethrow;
    }
  }

  /// Transcribes a saved recording in each of [languages] (one upload) and
  /// stores a transcript per language. When the meeting has no analysis yet,
  /// the English transcript (or the first available) is analysed once and,
  /// for a linked project, copied to its AI analyses. Re-transcribing a
  /// meeting that already has an analysis only replaces the transcripts.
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
      final fresh = await ai.transcribeAudioLanguages(audio, languages, onProgress: onProgress, onLanguage: onLanguage);
      final transcriptionModel = ai.lastTranscriptionModel;
      final all = {...existingTranscripts, ...fresh};
      final primary = all[MeetingLanguage.english] ?? all.values.first;
      if (existingAnalysis != null) {
        onProgress?.call(AiProgress.saving);
        await meetings.saveTranscripts(
          orgId: orgId,
          meetingId: meetingId,
          uid: uid,
          transcripts: all,
          primary: primary,
          transcriptionModel: transcriptionModel,
        );
        return;
      }
      onProgress?.call(AiProgress.analyzing);
      final analysis = await ai.analyzeTranscript(primary, language: MeetingLanguage.english, context: context);
      onProgress?.call(AiProgress.saving);
      final analysisModel = ai.lastAnalysisModel ?? '';
      final analysisId = link.hasProject
          ? await saveToProject(
              orgId: orgId,
              uid: uid,
              userName: userName,
              title: title,
              language: MeetingLanguage.english,
              link: link,
              source: AiSourceType.audio,
              sourceFileName: audio.fileName,
              transcript: primary,
              analysis: analysis,
              transcriptionModel: transcriptionModel,
              analysisModel: analysisModel,
            )
          : null;
      await meetings.saveResults(
        orgId: orgId,
        meetingId: meetingId,
        uid: uid,
        transcript: primary,
        transcripts: all,
        analysis: analysis,
        transcriptionModel: transcriptionModel,
        analysisModel: analysisModel.isEmpty ? 'gemini' : analysisModel,
        analysisId: analysisId,
      );
    } catch (e) {
      if (existingAnalysis == null) {
        try {
          await meetings.markFailed(orgId: orgId, meetingId: meetingId, uid: uid, message: describeAiError(e));
        } catch (_) {}
      }
      rethrow;
    }
  }

  /// Saves the meeting results as an AI analysis under the linked project
  /// (feeds the project overview). Returns the analysis id.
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
