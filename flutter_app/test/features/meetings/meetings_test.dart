import 'dart:async';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/data/ai_analysis_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/data/ai_service.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/ai_analysis_record.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/ai_exception.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/meeting_analysis.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/transcript.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/data/meeting_audio_store.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/data/meeting_processor.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/data/meeting_recorder.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/data/meeting_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/domain/meeting.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/presentation/meeting_session_cubit.dart';

class FakeAi implements AiService {
  bool fail = false;
  int transcribeCalls = 0;
  int analyzeCalls = 0;

  @override
  String? lastTranscriptionModel;
  @override
  String? lastAnalysisModel;

  @override
  Future<Transcript> transcribeAudio(AudioInput audio,
      {MeetingLanguage language = MeetingLanguage.auto, void Function(AiProgress progress)? onProgress}) async {
    transcribeCalls++;
    onProgress?.call(AiProgress.transcribing);
    if (fail) throw const AiException(AiErrorKind.quotaExceeded, 'Quota exceeded. Try again later.');
    lastTranscriptionModel = 'gemini-test';
    return const Transcript(fullText: 'Client: we need a website');
  }

  final languagesRequested = <List<MeetingLanguage>>[];

  @override
  Future<Map<MeetingLanguage, Transcript>> transcribeAudioLanguages(
    AudioInput audio,
    List<MeetingLanguage> languages, {
    void Function(AiProgress progress)? onProgress,
    void Function(MeetingLanguage language)? onLanguage,
  }) async {
    transcribeCalls++;
    languagesRequested.add(languages);
    if (fail) throw const AiException(AiErrorKind.quotaExceeded, 'Quota exceeded. Try again later.');
    lastTranscriptionModel = 'gemini-test';
    return {
      for (final l in languages) l: Transcript(fullText: 'Client (${l.label}): we need a website'),
    };
  }

  @override
  Future<MeetingAnalysis> analyzeTranscript(Transcript transcript,
      {MeetingLanguage language = MeetingLanguage.auto, ProjectAiContext context = const ProjectAiContext()}) async {
    analyzeCalls++;
    lastAnalysisModel = 'gemini-test';
    return const MeetingAnalysis(title: 'Kickoff', summary: 'Client wants a hospital website');
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class FakeRecorder implements MeetingRecorder {
  bool allow = true;
  final calls = <String>[];
  final levelsController = StreamController<double>.broadcast();
  String? path;

  @override
  Future<bool> ensurePermission() async => allow;
  @override
  Future<void> start(String path) async {
    this.path = path;
    calls.add('start');
  }

  @override
  Future<void> pause() async => calls.add('pause');
  @override
  Future<void> resume() async => calls.add('resume');
  @override
  Future<String?> stop() async {
    calls.add('stop');
    return path;
  }

  @override
  Future<void> cancel() async => calls.add('cancel');
  @override
  Stream<double> levels() => levelsController.stream;
  @override
  Future<void> dispose() async => calls.add('dispose');
}

class FakeAudioStore implements MeetingAudioStore {
  final remembered = <String, String>{};
  final deleted = <String>[];
  final written = <String, int>{};

  @override
  Future<String> newRecordingPath({String extension = 'm4a'}) async => '/tmp/meeting_test.$extension';
  @override
  Future<Uint8List> readBytes(String path) async => Uint8List.fromList(List.filled(32, 1));
  @override
  Future<void> remember(String meetingId, String path, {int durationSeconds = 0}) async => remembered[meetingId] = path;
  @override
  Future<void> writeBytes(String path, Uint8List bytes) async => written[path] = bytes.length;
  @override
  Future<void> deletePath(String path) async => deleted.add(path);
  @override
  Future<File?> fileFor(String meetingId) async => null;
  @override
  Future<void> forget(String meetingId) async => remembered.remove(meetingId);

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class InMemoryAiAnalysisRepository extends AiAnalysisRepository {
  final Map<String, Map<String, dynamic>> stored = {};
  int _seq = 0;

  @override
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
    final id = 'a_${++_seq}';
    stored[id] = {'title': title, 'sourceType': sourceType.key, 'organizationId': orgId};
    return id;
  }
}

class InMemoryMeetingRepository extends MeetingRepository {
  final Map<String, Meeting> store = {};
  int _seq = 0;

  @override
  Stream<Meeting?> watchMeeting(String orgId, String meetingId) => Stream.value(store[meetingId]);

  @override
  Stream<List<Meeting>> watchMeetings({required String orgId, required String uid, required bool canViewAll, int limit = 50}) =>
      Stream.value(store.values.where((m) => m.organizationId == orgId && (canViewAll || m.createdBy == uid)).toList());

  @override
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
    final id = 'm_${++_seq}';
    final cleanTitle = title.trim().isEmpty ? 'Meeting' : title.trim();
    store[id] = Meeting(
      id: id,
      organizationId: orgId,
      title: cleanTitle,
      status: status,
      source: source,
      language: language,
      link: link,
      durationSeconds: durationSeconds,
      transcript: transcript,
      createdBy: uid,
      createdByName: userName,
    );
    return id;
  }

  @override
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
    final cur = store[meetingId]!;
    store[meetingId] = Meeting(
      id: cur.id,
      organizationId: cur.organizationId,
      title: cur.title,
      status: MeetingStatus.completed,
      source: cur.source,
      language: cur.language,
      link: cur.link,
      durationSeconds: cur.durationSeconds,
      transcript: transcript,
      transcripts: transcripts ?? cur.transcripts,
      analysis: analysis,
      summary: analysis.summary,
      transcriptionModel: transcriptionModel,
      analysisModel: analysisModel,
      analysisId: analysisId,
      createdBy: cur.createdBy,
      createdByName: cur.createdByName,
    );
  }

  @override
  Future<void> saveTranscripts({
    required String orgId,
    required String meetingId,
    required String uid,
    required Map<MeetingLanguage, Transcript> transcripts,
    required Transcript primary,
    String? transcriptionModel,
  }) async {
    final cur = store[meetingId]!;
    store[meetingId] = Meeting(
      id: cur.id,
      organizationId: cur.organizationId,
      title: cur.title,
      status: cur.status,
      source: cur.source,
      language: cur.language,
      link: cur.link,
      durationSeconds: cur.durationSeconds,
      transcript: primary,
      transcripts: transcripts,
      analysis: cur.analysis,
      summary: cur.summary,
      transcriptionModel: transcriptionModel,
      analysisModel: cur.analysisModel,
      analysisId: cur.analysisId,
      createdBy: cur.createdBy,
      createdByName: cur.createdByName,
    );
  }

  @override
  Future<void> markFailed({required String orgId, required String meetingId, required String uid, required String message}) async {
    final cur = store[meetingId]!;
    store[meetingId] = Meeting(
      id: cur.id,
      organizationId: cur.organizationId,
      title: cur.title,
      status: MeetingStatus.failed,
      source: cur.source,
      language: cur.language,
      link: cur.link,
      errorMessage: message,
      createdBy: cur.createdBy,
    );
  }
}

void main() {
  late InMemoryMeetingRepository repo;
  late InMemoryAiAnalysisRepository analyses;
  late FakeAi ai;
  late MeetingProcessor processor;

  setUp(() {
    repo = InMemoryMeetingRepository();
    analyses = InMemoryAiAnalysisRepository();
    ai = FakeAi();
    processor = MeetingProcessor(ai: ai, meetings: repo, analyses: analyses);
  });

  MeetingSessionCubit cubit(FakeRecorder recorder, FakeAudioStore store) => MeetingSessionCubit(
        context: const MeetingContext(orgId: 'o1', uid: 'u1', userName: 'Asha'),
        recorder: recorder,
        repository: repo,
        processor: processor,
        audioStore: store,
        keepAwake: false,
      );

  group('Meeting', () {
    test('parses a stored meeting and detects interrupted processing', () {
      final m = Meeting.fromMap('m1', {
        'organizationId': 'o1',
        'title': 'Kickoff',
        'status': 'processing',
        'source': 'recording',
        'language': 'hi',
        'durationSeconds': 90,
        'projectId': 'p1',
        'leadId': 'l1',
        'projectName': 'Website',
        'createdBy': 'u1',
        'createdAt': DateTime(2026, 1, 1, 10),
        'updatedAt': DateTime(2026, 1, 1, 10),
      });
      expect(m.language, MeetingLanguage.hindi);
      expect(m.link.hasProject, isTrue);
      expect(m.isStale(now: DateTime(2026, 1, 1, 10, 5)), isFalse);
      expect(m.isStale(now: DateTime(2026, 1, 1, 11)), isTrue);
      expect(m.isReady, isFalse);
    });
  });

  group('MeetingSessionCubit', () {
    test('records, pauses, stops and saves the audio only, without transcribing', () async {
      final recorder = FakeRecorder();
      final store = FakeAudioStore();
      final c = cubit(recorder, store);

      expect(await c.startRecording(), isTrue);
      expect(c.state.phase, SessionPhase.recording);
      await c.togglePause();
      expect(c.state.paused, isTrue);
      await c.togglePause();
      expect(c.state.paused, isFalse);

      await c.stopAndSave(title: 'Kickoff with ABC', link: const MeetingLink());
      expect(c.state.phase, SessionPhase.saved);
      final id = c.state.meetingId!;
      expect(store.remembered[id], '/tmp/meeting_test.m4a');
      final m = (await repo.watchMeeting('o1', id).first)!;
      expect(m.status, MeetingStatus.recorded);
      expect(m.isAudioOnly, isTrue);
      expect(ai.transcribeCalls, 0);
      await c.close();
    });

    test('a picked audio file is cached temporarily and saved as audio only', () async {
      final store = FakeAudioStore();
      final c = cubit(FakeRecorder(), store);
      await c.saveFile(
        audio: AudioInput(bytes: Uint8List(10), fileName: 'call.mp3', mimeType: 'audio/mpeg'),
        title: 'Imported call',
        link: const MeetingLink(),
      );
      expect(c.state.phase, SessionPhase.saved);
      expect(store.written, {'/tmp/meeting_test.mp3': 10});
      await c.close();
    });

    test('a linked project also gets an AI analysis', () async {
      final c = cubit(FakeRecorder(), FakeAudioStore());
      await c.processText(
        text: 'Client said they need appointment booking and payments.',
        title: 'Requirements call',
        language: MeetingLanguage.auto,
        link: const MeetingLink(leadId: 'l1', leadName: 'ABC', projectId: 'p1', projectName: 'Website'),
        aiContext: const ProjectAiContext(name: 'Website'),
      );
      expect(c.state.phase, SessionPhase.done);
      final m = (await repo.watchMeeting('o1', c.state.meetingId!).first)!;
      expect(m.analysisId, isNotNull);
      expect(analyses.stored[m.analysisId!]!['title'], 'Requirements call');
      expect(analyses.stored[m.analysisId!]!['sourceType'], 'text');
      await c.close();
    });

    test('denied microphone permission does not start', () async {
      final recorder = FakeRecorder()..allow = false;
      final c = cubit(recorder, FakeAudioStore());
      expect(await c.startRecording(), isFalse);
      expect(c.state.phase, SessionPhase.setup);
      await c.close();
    });

    test('discard cancels and deletes the audio', () async {
      final recorder = FakeRecorder();
      final store = FakeAudioStore();
      final c = cubit(recorder, store);
      await c.startRecording();
      await c.discard();
      expect(c.state.phase, SessionPhase.setup);
      expect(store.deleted, ['/tmp/meeting_test.m4a']);
      await c.close();
    });
  });

  group('Transcribe with Agent', () {
    final audio = AudioInput(bytes: Uint8List(8), fileName: 'm.m4a', mimeType: 'audio/mp4');

    Future<String> savedAudioMeeting({MeetingLink link = const MeetingLink()}) => repo.create(
          orgId: 'o1',
          uid: 'u1',
          userName: 'Asha',
          title: 'Kickoff',
          source: MeetingSource.recording,
          language: MeetingLanguage.auto,
          link: link,
          status: MeetingStatus.recorded,
        );

    test('first run transcribes English, Hindi and Hinglish, then analyses once', () async {
      final id = await savedAudioMeeting();
      await processor.transcribeMeeting(
        orgId: 'o1',
        meetingId: id,
        uid: 'u1',
        userName: 'Asha',
        title: 'Kickoff',
        link: const MeetingLink(),
        context: const ProjectAiContext(),
        audio: audio,
        languages: transcriptLanguages,
      );
      final m = (await repo.watchMeeting('o1', id).first)!;
      expect(m.status, MeetingStatus.completed);
      expect(m.transcripts.keys, containsAll(transcriptLanguages));
      expect(m.transcript!.fullText, contains('English'));
      expect(ai.transcribeCalls, 1);
      expect(ai.analyzeCalls, 1);
    });

    test('re-transcribing one language replaces only that language and keeps the analysis', () async {
      final id = await savedAudioMeeting();
      Future<void> run(List<MeetingLanguage> languages, Meeting? existing) => processor.transcribeMeeting(
            orgId: 'o1',
            meetingId: id,
            uid: 'u1',
            userName: 'Asha',
            title: 'Kickoff',
            link: const MeetingLink(),
            context: const ProjectAiContext(),
            audio: audio,
            languages: languages,
            existingTranscripts: existing?.transcripts ?? const {},
            existingAnalysis: existing?.analysis,
          );
      await run(transcriptLanguages, null);
      final first = (await repo.watchMeeting('o1', id).first)!;
      await run([MeetingLanguage.hindi], first);
      final m = (await repo.watchMeeting('o1', id).first)!;
      expect(m.transcripts.keys, containsAll(transcriptLanguages));
      expect(ai.languagesRequested.last, [MeetingLanguage.hindi]);
      expect(ai.analyzeCalls, 1);
    });

    test('a failure marks the meeting failed with the reason', () async {
      final id = await savedAudioMeeting();
      ai.fail = true;
      await expectLater(
        processor.transcribeMeeting(
          orgId: 'o1',
          meetingId: id,
          uid: 'u1',
          userName: 'Asha',
          title: 'Kickoff',
          link: const MeetingLink(),
          context: const ProjectAiContext(),
          audio: audio,
          languages: transcriptLanguages,
        ),
        throwsA(isA<AiException>()),
      );
      final m = (await repo.watchMeeting('o1', id).first)!;
      expect(m.status, MeetingStatus.failed);
      expect(m.errorMessage, contains('Quota'));
    });
  });
}
