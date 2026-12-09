import 'dart:async';
import 'dart:io';
import 'dart:typed_data';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:fake_cloud_firestore/fake_cloud_firestore.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lead_intel/features/ai_analysis/data/ai_analysis_repository.dart';
import 'package:lead_intel/features/ai_analysis/data/ai_service.dart';
import 'package:lead_intel/features/ai_analysis/domain/ai_analysis_record.dart';
import 'package:lead_intel/features/ai_analysis/domain/ai_exception.dart';
import 'package:lead_intel/features/ai_analysis/domain/meeting_analysis.dart';
import 'package:lead_intel/features/ai_analysis/domain/transcript.dart';
import 'package:lead_intel/features/meetings/data/meeting_audio_store.dart';
import 'package:lead_intel/features/meetings/data/meeting_processor.dart';
import 'package:lead_intel/features/meetings/data/meeting_recorder.dart';
import 'package:lead_intel/features/meetings/data/meeting_repository.dart';
import 'package:lead_intel/features/meetings/domain/meeting.dart';
import 'package:lead_intel/features/meetings/presentation/meeting_session_cubit.dart';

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

void main() {
  late FakeFirebaseFirestore db;
  late MeetingRepository repo;
  late FakeAi ai;
  late MeetingProcessor processor;

  setUp(() {
    db = FakeFirebaseFirestore();
    repo = MeetingRepository(db);
    ai = FakeAi();
    processor = MeetingProcessor(ai: ai, meetings: repo, analyses: AiAnalysisRepository(db));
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
        'createdAt': Timestamp.fromDate(DateTime(2026, 1, 1, 10)),
        'updatedAt': Timestamp.fromDate(DateTime(2026, 1, 1, 10)),
      });
      expect(m.language, MeetingLanguage.hindi);
      expect(m.link.hasProject, isTrue);
      expect(m.isStale(now: DateTime(2026, 1, 1, 10, 5)), isFalse);
      expect(m.isStale(now: DateTime(2026, 1, 1, 11)), isTrue);
      expect(m.isReady, isFalse);
    });
  });

  group('MeetingRepository', () {
    test('creates a processing meeting, saves results, lists own meetings', () async {
      final id = await repo.create(
        orgId: 'o1',
        uid: 'u1',
        userName: 'Asha',
        title: '  Kickoff  ',
        source: MeetingSource.recording,
        language: MeetingLanguage.auto,
        link: const MeetingLink(),
        durationSeconds: 42,
      );
      var m = (await repo.watchMeeting('o1', id).first)!;
      expect(m.title, 'Kickoff');
      expect(m.status, MeetingStatus.processing);
      expect(m.durationSeconds, 42);

      await repo.saveResults(
        orgId: 'o1',
        meetingId: id,
        uid: 'u1',
        transcript: const Transcript(fullText: 'hello'),
        analysis: const MeetingAnalysis(summary: 'Summary'),
        analysisModel: 'gemini-test',
      );
      m = (await repo.watchMeeting('o1', id).first)!;
      expect(m.isReady, isTrue);
      expect(m.summary, 'Summary');

      final mine = await repo.watchMeetings(orgId: 'o1', uid: 'u1', canViewAll: false).first;
      expect(mine.map((e) => e.id), [id]);
      final others = await repo.watchMeetings(orgId: 'o1', uid: 'u2', canViewAll: false).first;
      expect(others, isEmpty);
    });

    test('empty name falls back to "Meeting"', () async {
      final id = await repo.create(
        orgId: 'o1',
        uid: 'u1',
        userName: 'Asha',
        title: ' ',
        source: MeetingSource.text,
        language: MeetingLanguage.auto,
        link: const MeetingLink(),
      );
      expect((await repo.watchMeeting('o1', id).first)!.title, 'Meeting');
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
      expect(recorder.calls, ['start', 'pause', 'resume', 'stop']);
      final id = c.state.meetingId!;
      expect(store.remembered[id], '/tmp/meeting_test.m4a');
      final m = (await repo.watchMeeting('o1', id).first)!;
      expect(m.status, MeetingStatus.recorded);
      expect(m.isAudioOnly, isTrue);
      expect(m.source, MeetingSource.recording);
      expect(m.transcript, isNull);
      expect(ai.transcribeCalls, 0, reason: 'nothing is transcribed until the user asks');
      expect(ai.analyzeCalls, 0);
      await c.close();
    });

    test('a picked audio file is stored locally and saved as audio only', () async {
      final store = FakeAudioStore();
      final c = cubit(FakeRecorder(), store);
      await c.saveFile(
        audio: AudioInput(bytes: Uint8List(10), fileName: 'call.mp3', mimeType: 'audio/mpeg'),
        title: 'Imported call',
        link: const MeetingLink(),
      );
      expect(c.state.phase, SessionPhase.saved);
      expect(store.written, {'/tmp/meeting_test.mp3': 10});
      final m = (await repo.watchMeeting('o1', c.state.meetingId!).first)!;
      expect(m.status, MeetingStatus.recorded);
      expect(m.source, MeetingSource.audio);
      expect(ai.transcribeCalls, 0);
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
      expect(ai.transcribeCalls, 0, reason: 'pasted text skips transcription');
      final m = (await repo.watchMeeting('o1', c.state.meetingId!).first)!;
      expect(m.analysisId, isNotNull);
      final analysis = await db.doc('organizations/o1/leads/l1/projects/p1/aiAnalyses/${m.analysisId}').get();
      expect(analysis.data()!['title'], 'Requirements call');
      expect(analysis.data()!['sourceType'], 'text');
      await c.close();
    });

    test('denied microphone permission does not start', () async {
      final recorder = FakeRecorder()..allow = false;
      final c = cubit(recorder, FakeAudioStore());
      expect(await c.startRecording(), isFalse);
      expect(c.state.phase, SessionPhase.setup);
      expect(recorder.calls, isEmpty);
      await c.close();
    });

    test('discard cancels and deletes the audio', () async {
      final recorder = FakeRecorder();
      final store = FakeAudioStore();
      final c = cubit(recorder, store);
      await c.startRecording();
      await c.discard();
      expect(c.state.phase, SessionPhase.setup);
      expect(recorder.calls, ['start', 'cancel']);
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
      expect(m.transcripts[MeetingLanguage.hindi]!.fullText, contains('Hindi'));
      expect(m.transcript!.fullText, contains('English'), reason: 'English is the primary transcript');
      expect(ai.transcribeCalls, 1, reason: 'one upload for all languages');
      expect(ai.analyzeCalls, 1);
      expect(m.summary, 'Client wants a hospital website');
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
      expect(ai.analyzeCalls, 1, reason: 'the existing analysis is kept');
      expect(m.isReady, isTrue);
    });

    test('a linked project gets the analysis from the first run', () async {
      const link = MeetingLink(leadId: 'l1', leadName: 'ABC', projectId: 'p1', projectName: 'Website');
      final id = await savedAudioMeeting(link: link);
      await processor.transcribeMeeting(
        orgId: 'o1',
        meetingId: id,
        uid: 'u1',
        userName: 'Asha',
        title: 'Kickoff',
        link: link,
        context: const ProjectAiContext(name: 'Website'),
        audio: audio,
        languages: transcriptLanguages,
      );
      final m = (await repo.watchMeeting('o1', id).first)!;
      expect(m.analysisId, isNotNull);
    });

    test('a failure marks the meeting failed with the reason; audio can be transcribed again', () async {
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
