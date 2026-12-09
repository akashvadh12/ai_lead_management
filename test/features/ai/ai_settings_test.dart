import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:lead_intel/features/ai_analysis/data/ai_service.dart';
import 'package:lead_intel/features/ai_analysis/data/ai_settings_repository.dart';
import 'package:lead_intel/features/ai_analysis/data/gemini_client.dart';
import 'package:lead_intel/features/ai_analysis/data/openai_compat_client.dart';
import 'package:lead_intel/features/ai_analysis/domain/ai_analysis_record.dart';
import 'package:lead_intel/features/ai_analysis/domain/ai_exception.dart';
import 'package:lead_intel/features/ai_analysis/domain/ai_settings.dart';
import 'package:lead_intel/features/ai_analysis/domain/transcript.dart';

Directory? _hiveDir;
int _boxSeq = 0;

Future<AiSettingsRepository> _repo({String envKey = '', MemorySecretStore? secrets}) async {
  _hiveDir ??= await Directory.systemTemp.createTemp('ai_hive_');
  Hive.init(_hiveDir!.path);
  final box = await Hive.openBox('ai_test_${_boxSeq++}');
  await box.clear();
  return AiSettingsRepository(
    box: box,
    secrets: secrets ?? MemorySecretStore(),
    environmentKeys: {AiProvider.gemini: envKey},
  );
}

http.Response _json(Object body, [int status = 200]) =>
    http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json'});

Map<String, dynamic> _textResponse(String text) => {
      'candidates': [
        {
          'content': {
            'parts': [
              {'text': text},
            ],
          },
          'finishReason': 'STOP',
        },
      ],
    };

void main() {
  group('key precedence', () {
    test('user key overrides env key; removing it falls back to env', () async {
      final repo = await _repo(envKey: 'ENV-KEY-0000000000');
      expect((await repo.activeKey(AiProvider.gemini)).source, AiKeySource.environment);

      await repo.saveUserKey(AiProvider.gemini, '  USER-KEY-1111111111  ');
      final active = await repo.activeKey(AiProvider.gemini);
      expect(active.source, AiKeySource.user);
      expect(active.key, 'USER-KEY-1111111111');
      expect(active.masked, 'USER••••••1111');

      await repo.removeUserKey(AiProvider.gemini);
      final fallback = await repo.activeKey(AiProvider.gemini);
      expect(fallback.source, AiKeySource.environment);
      expect(fallback.key, 'ENV-KEY-0000000000');
    });

    test('no keys at all gives none; empty user key is not stored', () async {
      final repo = await _repo();
      await repo.saveUserKey(AiProvider.gemini, '   ');
      expect(await repo.activeKey(AiProvider.gemini), const ActiveAiKey.none());
    });

    test('masking never reveals short keys', () {
      expect(maskApiKey('short'), '•••••');
      expect(maskApiKey(''), '');
    });
  });

  test('model settings persist in Hive; empty until user/key picks', () async {
    final repo = await _repo();
    expect(repo.loadSettings(), const AiSettings());
    expect(repo.loadSettings().analysisModel, isEmpty);
    await repo.saveSettings(const AiSettings(
      provider: AiProvider.groq,
      transcriptionModel: 'gemini-2.5-pro',
      analysisModel: 'llama-3.3-70b-versatile',
    ));
    final loaded = repo.loadSettings();
    expect(loaded.provider, AiProvider.groq);
    expect(loaded.transcriptionModel, 'gemini-2.5-pro');
    expect(loaded.analysisModel, 'llama-3.3-70b-versatile');
  });

  test('pickModelId prefers live list over stale preferred id', () {
    const models = [
      AiModelInfo(id: 'gpt-4o-mini', displayName: 'gpt-4o-mini'),
      AiModelInfo(id: 'gpt-4o', displayName: 'gpt-4o'),
    ];
    expect(AiService.pickModelId(models, AiProvider.openai, preferred: 'stale-model'), 'gpt-4o-mini');
    expect(AiService.pickModelId(models, AiProvider.openai, preferred: 'gpt-4o'), 'gpt-4o');
  });

  test('testConnection tries next live model when first generateContent 404s', () async {
    final repo = await _repo(envKey: 'ENV-KEY-0000000000');
    var generates = 0;
    final client = MockClient((req) async {
      if (req.method == 'GET' && req.url.path.endsWith('/models')) {
        return _json({
          'models': [
            {
              'name': 'models/gemini-2.5-flash',
              'displayName': 'Flash',
              'supportedGenerationMethods': ['generateContent'],
            },
            {
              'name': 'models/gemini-ok',
              'displayName': 'Ok',
              'supportedGenerationMethods': ['generateContent'],
            },
          ],
        });
      }
      generates++;
      if (req.url.path.contains('gemini-2.5-flash')) {
        return _json({
          'error': {'code': 404, 'message': 'models/gemini-2.5-flash is not found', 'status': 'NOT_FOUND'},
        }, 404);
      }
      return _json(_textResponse('OK'));
    });
    final service = AiService(settings: repo, gemini: GeminiClient(httpClient: client, retryDelay: Duration.zero));
    final result = await service.testConnection(apiKey: 'USER-KEY-1111111111');
    expect(result.modelId, 'gemini-ok');
    expect(generates, greaterThanOrEqualTo(2));
  });

  test('custom provider requires base URL for resolve', () async {
    final repo = await _repo();
    await repo.saveSettings(const AiSettings(provider: AiProvider.custom, analysisModel: 'llama3'));
    await repo.saveUserKey(AiProvider.custom, 'CUSTOM-KEY-0000000000');
    expect(repo.resolvedBaseUrl(repo.loadSettings()), '');
    await repo.saveSettings(const AiSettings(
      provider: AiProvider.custom,
      analysisModel: 'llama3',
      customBaseUrl: 'http://localhost:11434/v1',
    ));
    expect(repo.resolvedBaseUrl(repo.loadSettings()), 'http://localhost:11434/v1');
  });

  test('provider defaults cover openai/anthropic/groq/grok/custom', () {
    expect(AiProvider.openai.defaultModel, 'gpt-4o-mini');
    expect(AiProvider.anthropic.usesOpenAiCompat, isFalse);
    expect(AiProvider.groq.usesOpenAiCompat, isTrue);
    expect(AiProvider.grok.defaultBaseUrl, contains('x.ai'));
    expect(AiProvider.custom.supportsAudioTranscription, isFalse);
    expect(AiProvider.gemini.supportsAudioTranscription, isTrue);
  });

  group('AiService with mocked HTTP', () {
    test('uses the user key in the header (not the URL) and the selected models', () async {
      final repo = await _repo(envKey: 'ENV-KEY-0000000000');
      await repo.saveUserKey(AiProvider.gemini, 'USER-KEY-1111111111');
      await repo.saveSettings(const AiSettings(transcriptionModel: 'gemini-t', analysisModel: 'gemini-a'));
      final requests = <http.Request>[];
      final client = MockClient((req) async {
        requests.add(req);
        return _json(_textResponse(jsonEncode({
          'title': 'Kickoff',
          'summary': 'Hospital website',
          'keyPoints': ['Doctor profiles'],
          'sentiment': {'overall': 'positive'},
          'requirements': [],
          'decisions': [],
          'actionItems': [],
          'pendingQuestions': [],
        })));
      });
      final service = AiService(settings: repo, gemini: GeminiClient(httpClient: client, retryDelay: Duration.zero));
      final analysis = await service.analyzeTranscript(Transcript.fromText('Client: we need a hospital website'));

      expect(analysis.summary, 'Hospital website');
      final req = requests.single;
      expect(req.headers['x-goog-api-key'], 'USER-KEY-1111111111');
      expect(req.url.toString(), isNot(contains('KEY')));
      expect(req.url.path, endsWith('/models/gemini-a:generateContent'));
      final body = jsonDecode(req.body) as Map<String, dynamic>;
      expect(body['generationConfig']['responseMimeType'], 'application/json');
      expect(body['generationConfig']['responseSchema'], isA<Map<String, dynamic>>());
    });

    test('transcribes small audio inline with the transcription model', () async {
      final repo = await _repo(envKey: 'ENV-KEY-0000000000');
      await repo.saveSettings(const AiSettings(transcriptionModel: 'gemini-t', analysisModel: 'gemini-a'));
      late Map<String, dynamic> sent;
      late Uri url;
      final client = MockClient((req) async {
        url = req.url;
        sent = jsonDecode(req.body) as Map<String, dynamic>;
        expect(req.headers['x-goog-api-key'], 'ENV-KEY-0000000000');
        return _json(_textResponse(jsonEncode({
          'language': 'English',
          'segments': [
            {'start': '00:00', 'end': '00:03', 'speaker': 'Speaker 1', 'text': 'Hello'},
          ],
        })));
      });
      final service = AiService(settings: repo, gemini: GeminiClient(httpClient: client, retryDelay: Duration.zero));
      final audio = AiService.audioInput(bytes: utf8.encode('fake-audio-bytes'), fileName: 'call.M4A');
      final t = await service.transcribeAudio(audio);

      expect(audio.mimeType, 'audio/mp4');
      expect(url.path, endsWith('/models/gemini-t:generateContent'));
      final parts = (sent['contents'] as List).first['parts'] as List;
      expect(parts.first['inlineData']['mimeType'], 'audio/mp4');
      expect(t.segments.single.speaker, 'Speaker 1');
    });

    test('Anthropic has no audio API: needs a Gemini key', () async {
      final repo = await _repo();
      await repo.saveSettings(const AiSettings(provider: AiProvider.anthropic, analysisModel: 'claude-sonnet-4-20250514'));
      await repo.saveUserKey(AiProvider.anthropic, 'ANTHROPIC-KEY-0000000');
      final service = AiService(settings: repo, gemini: GeminiClient(httpClient: MockClient((_) async => _json({}))));
      final audio = AiService.audioInput(bytes: utf8.encode('x'), fileName: 'a.mp3');
      await expectLater(
        service.transcribeAudio(audio),
        throwsA(isA<AiException>().having((e) => e.kind, 'kind', AiErrorKind.missingKey)),
      );
    });

    test('Groq key alone transcribes with Whisper, then converts to each language', () async {
      final repo = await _repo();
      await repo.saveSettings(const AiSettings(provider: AiProvider.groq, analysisModel: 'llama-3.3-70b-versatile'));
      await repo.saveUserKey(AiProvider.groq, 'GROQ-KEY-0000000000');
      final paths = <String>[];
      final systems = <String>[];
      final client = MockClient((req) async {
        paths.add(req.url.path);
        expect(req.headers['Authorization'], 'Bearer GROQ-KEY-0000000000');
        if (req.url.path.endsWith('/audio/transcriptions')) {
          expect(req.body, contains('whisper-large-v3-turbo'));
          return _json({
            'language': 'hindi',
            'text': 'namaste',
            'segments': [
              {'start': 0.0, 'end': 2.5, 'text': ' नमस्ते '},
              {'start': 2.5, 'end': 5.0, 'text': ' website chahiye '},
            ],
          });
        }
        final body = jsonDecode(req.body) as Map<String, dynamic>;
        systems.add((body['messages'] as List).first['content'] as String);
        return _json({
          'choices': [
            {
              'finish_reason': 'stop',
              'message': {
                'content': jsonEncode({
                  'segments': [
                    {'i': 0, 'text': 'Hello'},
                    {'i': 1, 'text': 'We need a website'},
                  ],
                }),
              },
            },
          ],
        });
      });
      final service = AiService(
        settings: repo,
        gemini: GeminiClient(httpClient: client, retryDelay: Duration.zero),
        openAiCompat: OpenAiCompatClient(httpClient: client, retryDelay: Duration.zero),
      );
      final audio = AiService.audioInput(bytes: utf8.encode('fake-audio-bytes'), fileName: 'call.m4a');
      final result = await service.transcribeAudioLanguages(audio, [MeetingLanguage.english, MeetingLanguage.hindi]);

      expect(paths.where((p) => p.endsWith('/audio/transcriptions')), hasLength(1), reason: 'audio sent once');
      expect(systems, hasLength(2), reason: 'one conversion per language');
      expect(systems[0], contains('English'));
      expect(systems[1], contains('Devanagari'));
      final en = result[MeetingLanguage.english]!;
      expect(en.segments.map((s) => s.text), ['Hello', 'We need a website']);
      expect(en.segments[1].start, 2.5);
    });

    test('Anthropic plus a Gemini key transcribes through Gemini', () async {
      final repo = await _repo();
      await repo.saveSettings(const AiSettings(provider: AiProvider.anthropic, analysisModel: 'claude-sonnet-4-20250514'));
      await repo.saveUserKey(AiProvider.gemini, 'GEMINI-KEY-000000000');
      final client = MockClient((req) async {
        expect(req.headers['x-goog-api-key'], 'GEMINI-KEY-000000000');
        return _json(_textResponse(jsonEncode({
          'language': 'English',
          'segments': [
            {'start': '00:00', 'end': '00:03', 'speaker': 'Speaker 1', 'text': 'Hello'},
          ],
        })));
      });
      final service = AiService(settings: repo, gemini: GeminiClient(httpClient: client, retryDelay: Duration.zero));
      final audio = AiService.audioInput(bytes: utf8.encode('fake-audio-bytes'), fileName: 'call.m4a');
      final result = await service.transcribeAudioLanguages(audio, [MeetingLanguage.english]);
      expect(result.values.single.segments.single.speaker, 'Speaker 1');
    });

    test('missing key, unsupported file, retries and invalid key errors', () async {
      final noKey = AiService(settings: await _repo(), gemini: GeminiClient(httpClient: MockClient((_) async => _json({}))));
      await expectLater(
        noKey.analyzeTranscript(Transcript.fromText('hello there')),
        throwsA(isA<AiException>().having((e) => e.kind, 'kind', AiErrorKind.missingKey)),
      );
      expect(
        () => AiService.audioInput(bytes: utf8.encode('x'), fileName: 'voice.amr'),
        throwsA(isA<AiException>().having((e) => e.kind, 'kind', AiErrorKind.unsupportedFile)),
      );

      var calls = 0;
      final flaky = MockClient((req) async {
        calls++;
        if (calls == 1) return _json({'error': {'code': 503, 'message': 'overloaded', 'status': 'UNAVAILABLE'}}, 503);
        return _json({
          'models': [
            {'name': 'models/gemini-2.5-flash', 'displayName': 'Gemini 2.5 Flash', 'supportedGenerationMethods': ['generateContent']},
            {'name': 'models/gemini-2.5-flash-preview-tts', 'supportedGenerationMethods': ['generateContent']},
            {'name': 'models/text-embedding-004', 'supportedGenerationMethods': ['embedContent']},
          ],
        });
      });
      final service = AiService(
        settings: await _repo(envKey: 'ENV-KEY-0000000000'),
        gemini: GeminiClient(httpClient: flaky, retryDelay: Duration.zero),
      );
      final models = AiService.usableModels(await service.listModels());
      expect(calls, 2, reason: '503 is retried');
      expect(models.map((m) => m.id), ['gemini-2.5-flash']);

      final invalid = AiService(
        settings: await _repo(envKey: 'BAD-KEY-0000000000'),
        gemini: GeminiClient(
          httpClient: MockClient((_) async => _json({
                'error': {
                  'code': 400,
                  'message': 'API key not valid. Please pass a valid API key.',
                  'status': 'INVALID_ARGUMENT',
                  'details': [
                    {'reason': 'API_KEY_INVALID'},
                  ],
                },
              }, 400)),
          retryDelay: Duration.zero,
        ),
      );
      await expectLater(
        invalid.testConnection(),
        throwsA(isA<AiException>().having((e) => e.kind, 'kind', AiErrorKind.invalidKey)),
      );
    });

    test('falls back to another model when the selected one is overloaded', () async {
      final repo = await _repo(envKey: 'ENV-KEY-0000000000');
      await repo.saveSettings(const AiSettings(analysisModel: 'gemini-busy'));
      final paths = <String>[];
      final client = MockClient((req) async {
        paths.add(req.url.path);
        if (req.url.path.contains('gemini-busy')) {
          return _json({'error': {'code': 503, 'message': 'high demand', 'status': 'UNAVAILABLE'}}, 503);
        }
        return _json(_textResponse(jsonEncode({'summary': 'ok', 'keyPoints': ['a']})));
      });
      final service = AiService(settings: repo, gemini: GeminiClient(httpClient: client, retryDelay: Duration.zero, maxRetries: 1));
      final a = await service.analyzeTranscript(Transcript.fromText('Client: hello, we need an app'));
      expect(a.summary, 'ok');
      expect(paths.where((p) => p.contains('gemini-busy')), hasLength(2), reason: 'retried once first');
      expect(service.lastAnalysisModel, AiService.overloadFallbackModels.first);
    });
  });
}
