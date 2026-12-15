import 'dart:async';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/core/network/api_client.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/data/ai_analysis_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/data/ai_service.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/ai_analysis_record.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/ai_exception.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/meeting_analysis.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/speaker_person.dart';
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

ApiClient _unusedApi() => ApiClient(baseUrl: 'http://localhost:3000', tokenProvider: ({bool forceRefresh = false}) async => null);

class InMemoryAiAnalysisRepository extends AiAnalysisRepository {
  InMemoryAiAnalysisRepository() : super(_unusedApi());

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
  InMemoryMeetingRepository({this.ai, this.analyses}) : super(_unusedApi());

  final FakeAi? ai;
  final InMemoryAiAnalysisRepository? analyses;
  final Map<String, Meeting> store = {};
  final List<({String? language, List<String> languages, bool analyze, bool onlyMissing})> transcribeCalls = [];
  int _seq = 0;

  @override
  Future<Meeting> getMeeting(String orgId, String meetingId) async => store[meetingId]!;

  @override
  Future<Meeting> transcribe({
    required String orgId,
    required String meetingId,
    String? language,
    List<String> languages = const [],
    bool analyze = false,
    bool onlyMissing = false,
    bool asyncMode = true,
  }) async {
    transcribeCalls.add((language: language, languages: languages, analyze: analyze, onlyMissing: onlyMissing));
    final cur = store[meetingId]!;
    if (ai?.fail == true) {
      throw const AiException(AiErrorKind.quotaExceeded, 'Quota exceeded. Try again later.');
    }
    final primary = (language == null || language == 'auto')
        ? MeetingLanguage.english
        : MeetingLanguage.fromKey(language);
    final tx = Transcript(fullText: 'Client (${primary.label}): we need a website');
    final allRequested = <MeetingLanguage>{
      ...languages.map(MeetingLanguage.fromKey).where((l) => l != MeetingLanguage.auto),
    };
    final pending = allRequested.where((l) => l != primary && !cur.transcripts.containsKey(l)).toList();
    final updated = Meeting(
      id: cur.id,
      organizationId: cur.organizationId,
      title: cur.title,
      status: MeetingStatus.completed,
      source: cur.source,
      language: cur.language,
      link: cur.link,
      durationSeconds: cur.durationSeconds,
      audioStoragePath: cur.audioStoragePath,
      transcript: cur.transcript ?? tx,
      transcripts: {...cur.transcripts, primary: tx},
      pendingLanguages: pending,
      analysis: cur.analysis ?? (analyze ? const MeetingAnalysis(title: 'Kickoff', summary: 'Client wants a hospital website') : null),
      summary: cur.summary.isNotEmpty ? cur.summary : 'Client wants a hospital website',
      createdBy: cur.createdBy,
      createdByName: cur.createdByName,
    );
    store[meetingId] = updated;
    return updated;
  }

  @override
  Future<Map<String, dynamic>> enqueueProcess({
    required String orgId,
    required String meetingId,
    String? idempotencyKey,
  }) async {
    final cur = store[meetingId]!;
    const tx = Transcript(fullText: 'Client: we need appointment booking and payments.');
    const analysis = MeetingAnalysis(title: 'Requirements', summary: 'Client wants appointment booking.');
    store[meetingId] = Meeting(
      id: cur.id,
      organizationId: cur.organizationId,
      title: cur.title,
      status: MeetingStatus.completed,
      source: cur.source,
      language: cur.language,
      link: cur.link,
      durationSeconds: cur.durationSeconds,
      transcript: cur.transcript ?? tx,
      transcripts: cur.transcripts,
      analysis: analysis,
      analysisId: cur.link.hasProject ? 'a_1' : null,
      summary: analysis.summary,
      createdBy: cur.createdBy,
      createdByName: cur.createdByName,
    );
    if (cur.link.hasProject && analyses != null) {
      analyses!.stored['a_1'] = {
        'title': cur.title,
        'sourceType': cur.source == MeetingSource.text ? 'text' : 'audio',
        'organizationId': orgId,
      };
    }
    return {'job': {'id': 'job_1', 'status': 'completed'}};
  }

  @override
  Future<Map<String, dynamic>> getJob({required String orgId, required String meetingId, required String jobId}) async =>
      {'id': jobId, 'status': 'completed'};

  @override
  Future<void> markProcessing({required String orgId, required String meetingId, required String uid}) async {
    final cur = store[meetingId]!;
    store[meetingId] = Meeting(
      id: cur.id,
      organizationId: cur.organizationId,
      title: cur.title,
      status: MeetingStatus.processing,
      source: cur.source,
      language: cur.language,
      link: cur.link,
      createdBy: cur.createdBy,
    );
  }

  @override
  Stream<Meeting?> watchMeeting(String orgId, String meetingId) => Stream.value(store[meetingId]);

  @override
  Stream<List<Meeting>> watchMeetings({
    required String orgId,
    required String uid,
    required bool canViewAll,
    String? projectId,
    int limit = 50,
  }) =>
      Stream.value(
        store.values
            .where((m) => m.organizationId == orgId && (canViewAll || m.createdBy == uid))
            .where((m) => projectId == null || m.link.projectId == projectId)
            .toList(),
      );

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
    List<SpeakerMapEntry> attendees = const [],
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
      attendees: attendees,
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
    ai = FakeAi();
    analyses = InMemoryAiAnalysisRepository();
    repo = InMemoryMeetingRepository(ai: ai, analyses: analyses);
    processor = MeetingProcessor(ai: ai, meetings: repo);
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

    test('parses pendingLanguages and translationErrors for progressive background runs', () {
      final m = Meeting.fromMap('m2', {
        'organizationId': 'o1',
        'title': 'Progressive Call',
        'status': 'completed',
        'source': 'recording',
        'language': 'auto',
        'pendingLanguages': ['hi', 'hinglish'],
        'translationErrors': {'hinglish': 'timeout'},
        'createdBy': 'u1',
      });
      expect(m.pendingLanguages, [MeetingLanguage.hindi, MeetingLanguage.hinglish]);
      expect(m.translationErrors[MeetingLanguage.hinglish], 'timeout');
    });

    test('parses attendees', () {
      final m = Meeting.fromMap('m3', {
        'organizationId': 'o1',
        'title': 'With people',
        'status': 'recorded',
        'source': 'recording',
        'createdBy': 'u1',
        'attendees': [
          {'displayName': 'Akash', 'type': 'user', 'refId': 'u1'},
          {'displayName': 'Rahul', 'type': 'lead', 'refId': 'l1'},
          {'displayName': '', 'type': 'custom'},
        ],
      });
      expect(m.attendees, hasLength(2));
      expect(m.attendees.first.displayName, 'Akash');
      expect(m.attendees.last.type.name, 'lead');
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

    test('first run returns Stage 1 report immediately and queues remaining languages in background', () async {
      final id = await savedAudioMeeting();
      repo.store[id] = Meeting(
        id: id,
        organizationId: 'o1',
        title: 'Kickoff',
        status: MeetingStatus.recorded,
        source: MeetingSource.recording,
        language: MeetingLanguage.auto,
        audioStoragePath: 'o1/m/$id/a.m4a',
        createdBy: 'u1',
      );
      final res = await processor.transcribeMeeting(
        orgId: 'o1',
        meetingId: id,
        uid: 'u1',
        userName: 'Asha',
        title: 'Kickoff',
        link: const MeetingLink(),
        context: const ProjectAiContext(),
        audio: audio,
        languages: transcriptLanguages,
        primaryHint: MeetingLanguage.auto,
      );
      expect(res.status, MeetingStatus.completed);
      expect(res.isReady, isTrue);
      expect(res.transcripts.keys, [MeetingLanguage.english]);
      expect(res.pendingLanguages, [MeetingLanguage.hindi, MeetingLanguage.hinglish]);
      expect(repo.transcribeCalls.last.language, 'auto');
      expect(repo.transcribeCalls.last.languages, ['en', 'hi', 'hinglish']);
      expect(repo.transcribeCalls.last.analyze, isTrue);
    });

    test('generating a single missing language forwards onlyMissing: true', () async {
      final id = await savedAudioMeeting();
      repo.store[id] = Meeting(
        id: id,
        organizationId: 'o1',
        title: 'Kickoff',
        status: MeetingStatus.completed,
        source: MeetingSource.recording,
        language: MeetingLanguage.auto,
        audioStoragePath: 'o1/m/$id/a.m4a',
        transcript: const Transcript(fullText: 'Hello'),
        transcripts: const {MeetingLanguage.english: Transcript(fullText: 'Hello')},
        analysis: const MeetingAnalysis(title: 'Kickoff', summary: 'Summary'),
        createdBy: 'u1',
      );
      await processor.transcribeMeeting(
        orgId: 'o1',
        meetingId: id,
        uid: 'u1',
        userName: 'Asha',
        title: 'Kickoff',
        link: const MeetingLink(),
        context: const ProjectAiContext(),
        audio: audio,
        languages: const [MeetingLanguage.hindi],
        existingTranscripts: repo.store[id]!.transcripts,
        existingAnalysis: repo.store[id]!.analysis,
        onlyMissing: true,
      );
      expect(repo.transcribeCalls.last.onlyMissing, isTrue);
    });

    test('a failure marks the meeting failed with the reason', () async {
      final id = await savedAudioMeeting();
      repo.store[id] = Meeting(
        id: id,
        organizationId: 'o1',
        title: 'Kickoff',
        status: MeetingStatus.recorded,
        source: MeetingSource.recording,
        language: MeetingLanguage.auto,
        audioStoragePath: 'o1/m/$id/a.m4a',
        createdBy: 'u1',
      );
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
