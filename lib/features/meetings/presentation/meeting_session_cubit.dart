import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../../ai_analysis/data/ai_service.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../../ai_analysis/domain/transcript.dart';
import '../data/meeting_audio_store.dart';
import '../data/meeting_processor.dart';
import '../data/meeting_recorder.dart';
import '../data/meeting_repository.dart';
import '../domain/meeting.dart';

enum SessionPhase { setup, recording, processing, done, failed }

class MeetingSessionState extends Equatable {
  const MeetingSessionState({
    this.phase = SessionPhase.setup,
    this.elapsed = Duration.zero,
    this.paused = false,
    this.level = -60,
    this.progress,
    this.meetingId,
    this.error,
  });

  final SessionPhase phase;
  final Duration elapsed;
  final bool paused;

  /// Microphone level in dBFS while recording.
  final double level;
  final AiProgress? progress;
  final String? meetingId;
  final Object? error;

  bool get isBusy => phase == SessionPhase.recording || phase == SessionPhase.processing;

  MeetingSessionState copyWith({
    SessionPhase? phase,
    Duration? elapsed,
    bool? paused,
    double? level,
    AiProgress? progress,
    String? meetingId,
    Object? error,
  }) =>
      MeetingSessionState(
        phase: phase ?? this.phase,
        elapsed: elapsed ?? this.elapsed,
        paused: paused ?? this.paused,
        level: level ?? this.level,
        progress: progress ?? this.progress,
        meetingId: meetingId ?? this.meetingId,
        error: error ?? this.error,
      );

  @override
  List<Object?> get props => [phase, elapsed, paused, level, progress, meetingId, error];
}

/// Who is running the meeting and where results go.
class MeetingContext {
  const MeetingContext({required this.orgId, required this.uid, required this.userName});
  final String orgId;
  final String uid;
  final String userName;
}

/// Drives one meeting: record (start / pause / resume / stop) or take a file
/// or pasted transcript, save the meeting, then run AI processing.
class MeetingSessionCubit extends Cubit<MeetingSessionState> {
  MeetingSessionCubit({
    required this.context,
    required this.recorder,
    required this.repository,
    required this.processor,
    required this.audioStore,
    this.keepAwake = true,
  }) : super(const MeetingSessionState());

  final MeetingContext context;
  final MeetingRecorder recorder;
  final MeetingRepository repository;
  final MeetingProcessor processor;
  final MeetingAudioStore audioStore;
  final bool keepAwake;

  Timer? _ticker;
  StreamSubscription<double>? _levels;
  String? _path;

  Future<void> _wake(bool on) async {
    if (!keepAwake) return;
    try {
      on ? await WakelockPlus.enable() : await WakelockPlus.disable();
    } catch (e) {
      debugPrint('wakelock: $e');
    }
  }

  /// Returns false when microphone permission was denied.
  Future<bool> startRecording() async {
    if (state.phase != SessionPhase.setup && state.phase != SessionPhase.failed) return true;
    if (!await recorder.ensurePermission()) return false;
    _path = await audioStore.newRecordingPath();
    await recorder.start(_path!);
    emit(const MeetingSessionState(phase: SessionPhase.recording));
    _levels = recorder.levels().listen((db) {
      if (!isClosed && state.phase == SessionPhase.recording) emit(state.copyWith(level: db));
    }, onError: (_) {});
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!isClosed && state.phase == SessionPhase.recording && !state.paused) {
        emit(state.copyWith(elapsed: state.elapsed + const Duration(seconds: 1)));
      }
    });
    await _wake(true);
    return true;
  }

  Future<void> togglePause() async {
    if (state.phase != SessionPhase.recording) return;
    if (state.paused) {
      await recorder.resume();
      emit(state.copyWith(paused: false));
    } else {
      await recorder.pause();
      emit(state.copyWith(paused: true, level: -60));
    }
  }

  Future<void> _stopTimers() async {
    _ticker?.cancel();
    _ticker = null;
    await _levels?.cancel();
    _levels = null;
    await _wake(false);
  }

  /// Throws the recording away.
  Future<void> discard() async {
    await _stopTimers();
    try {
      await recorder.cancel();
    } catch (_) {}
    if (_path != null) await audioStore.deletePath(_path!);
    _path = null;
    emit(const MeetingSessionState());
  }

  /// Stops recording, saves the meeting and runs AI on the audio.
  Future<void> stopAndProcess({
    required String title,
    required MeetingLanguage language,
    required MeetingLink link,
    required ProjectAiContext aiContext,
  }) async {
    if (state.phase != SessionPhase.recording) return;
    final seconds = state.elapsed.inSeconds;
    await _stopTimers();
    final path = await recorder.stop() ?? _path;
    emit(state.copyWith(phase: SessionPhase.processing, progress: AiProgress.preparing));
    try {
      if (path == null) throw StateError('The recording could not be saved.');
      final bytes = await audioStore.readBytes(path);
      final audio = AiService.audioInput(bytes: bytes, fileName: path.split('/').last);
      final id = await repository.create(
        orgId: context.orgId,
        uid: context.uid,
        userName: context.userName,
        title: title,
        source: MeetingSource.recording,
        language: language,
        link: link,
        durationSeconds: seconds,
      );
      await audioStore.remember(id, path);
      emit(state.copyWith(meetingId: id));
      await _process(id, title: title, language: language, link: link, aiContext: aiContext, audio: audio);
    } catch (e) {
      if (!isClosed) emit(state.copyWith(phase: SessionPhase.failed, error: e));
    }
  }

  /// Saves a meeting from a picked audio file and processes it.
  Future<void> processFile({
    required AudioInput audio,
    required String title,
    required MeetingLanguage language,
    required MeetingLink link,
    required ProjectAiContext aiContext,
  }) async {
    if (state.isBusy) return;
    emit(const MeetingSessionState(phase: SessionPhase.processing, progress: AiProgress.preparing));
    try {
      final id = await repository.create(
        orgId: context.orgId,
        uid: context.uid,
        userName: context.userName,
        title: title,
        source: MeetingSource.audio,
        language: language,
        link: link,
      );
      emit(state.copyWith(meetingId: id));
      await _process(id, title: title, language: language, link: link, aiContext: aiContext, audio: audio);
    } catch (e) {
      if (!isClosed) emit(state.copyWith(phase: SessionPhase.failed, error: e));
    }
  }

  /// Saves a meeting from a pasted transcript and analyses it.
  Future<void> processText({
    required String text,
    required String title,
    required MeetingLanguage language,
    required MeetingLink link,
    required ProjectAiContext aiContext,
  }) async {
    if (state.isBusy) return;
    emit(const MeetingSessionState(phase: SessionPhase.processing, progress: AiProgress.analyzing));
    try {
      final transcript = Transcript.fromText(text, language: language.label);
      final id = await repository.create(
        orgId: context.orgId,
        uid: context.uid,
        userName: context.userName,
        title: title,
        source: MeetingSource.text,
        language: language,
        link: link,
        transcript: transcript,
      );
      emit(state.copyWith(meetingId: id));
      await _process(id, title: title, language: language, link: link, aiContext: aiContext, transcript: transcript);
    } catch (e) {
      if (!isClosed) emit(state.copyWith(phase: SessionPhase.failed, error: e));
    }
  }

  Future<void> _process(
    String id, {
    required String title,
    required MeetingLanguage language,
    required MeetingLink link,
    required ProjectAiContext aiContext,
    AudioInput? audio,
    Transcript? transcript,
  }) async {
    await processor.process(
      orgId: context.orgId,
      meetingId: id,
      uid: context.uid,
      userName: context.userName,
      title: title,
      language: language,
      link: link,
      context: aiContext,
      audio: audio,
      transcript: transcript,
      onProgress: (p) {
        if (!isClosed) emit(state.copyWith(progress: p));
      },
    );
    if (!isClosed) emit(state.copyWith(phase: SessionPhase.done));
  }

  @override
  Future<void> close() async {
    await _stopTimers();
    if (state.phase == SessionPhase.recording) {
      // Leaving mid-recording without stopping: keep nothing half-written.
      try {
        await recorder.cancel();
      } catch (_) {}
      if (_path != null) await audioStore.deletePath(_path!);
    }
    await recorder.dispose();
    return super.close();
  }
}
