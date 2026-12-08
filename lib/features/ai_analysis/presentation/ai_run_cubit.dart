import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../data/ai_analysis_repository.dart';
import '../data/ai_service.dart';
import '../data/ai_settings_repository.dart';
import '../domain/ai_analysis_record.dart';
import '../domain/transcript.dart';

sealed class AiRunState extends Equatable {
  const AiRunState();
  @override
  List<Object?> get props => const [];
}

class AiRunIdle extends AiRunState {
  const AiRunIdle();
}

class AiRunInProgress extends AiRunState {
  const AiRunInProgress(this.progress);
  final AiProgress progress;
  @override
  List<Object?> get props => [progress];
}

class AiRunSuccess extends AiRunState {
  const AiRunSuccess(this.analysisId);
  final String analysisId;
  @override
  List<Object?> get props => [analysisId];
}

class AiRunFailure extends AiRunState {
  const AiRunFailure(this.error);
  final Object error;
  @override
  List<Object?> get props => [error];
}

/// Runs transcription (for audio) → meeting analysis → save to Firestore.
class AiRunCubit extends Cubit<AiRunState> {
  AiRunCubit({required this.service, required this.settings, required this.repository}) : super(const AiRunIdle());

  final AiService service;
  final AiSettingsRepository settings;
  final AiAnalysisRepository repository;

  Future<void> run({
    required String orgId,
    required String leadId,
    required String projectId,
    required String uid,
    required String userName,
    required String title,
    required MeetingLanguage language,
    required ProjectAiContext context,
    AudioInput? audio,
    String? transcriptText,
  }) async {
    if (state is AiRunInProgress) return;
    emit(const AiRunInProgress(AiProgress.preparing));
    try {
      final config = settings.loadSettings();
      final Transcript transcript;
      if (audio != null) {
        transcript = await service.transcribeAudio(
          audio,
          language: language,
          onProgress: (p) {
            if (!isClosed) emit(AiRunInProgress(p));
          },
        );
      } else {
        transcript = Transcript.fromText(transcriptText ?? '', language: language.label);
      }
      if (isClosed) return;
      emit(const AiRunInProgress(AiProgress.analyzing));
      final analysis = await service.analyzeTranscript(transcript, language: language, context: context);
      if (isClosed) return;
      emit(const AiRunInProgress(AiProgress.saving));
      final id = await repository.saveAnalysis(
        orgId: orgId,
        leadId: leadId,
        projectId: projectId,
        uid: uid,
        userName: userName,
        title: title,
        sourceType: audio != null ? AiSourceType.audio : AiSourceType.text,
        sourceFileName: audio?.fileName ?? '',
        language: language,
        provider: config.provider.key,
        transcriptionModel: audio != null ? (service.lastTranscriptionModel ?? config.transcriptionModel) : null,
        analysisModel: service.lastAnalysisModel ?? config.analysisModel,
        transcript: transcript,
        analysis: analysis,
      );
      if (!isClosed) emit(AiRunSuccess(id));
    } catch (e) {
      if (!isClosed) emit(AiRunFailure(e));
    }
  }

  void reset() => emit(const AiRunIdle());
}
