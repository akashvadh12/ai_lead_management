import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:lead_intel/features/ai_analysis/data/ai_service.dart';
import 'package:lead_intel/features/ai_analysis/data/ai_settings_repository.dart';
import 'package:lead_intel/features/ai_analysis/data/anthropic_client.dart';
import 'package:lead_intel/features/ai_analysis/data/gemini_client.dart';
import 'package:lead_intel/features/ai_analysis/data/openai_compat_client.dart';
import 'package:lead_intel/features/ai_analysis/domain/ai_analysis_record.dart';
import 'package:lead_intel/features/ai_analysis/domain/ai_exception.dart';
import 'package:lead_intel/features/ai_analysis/domain/ai_settings.dart';
import 'package:lead_intel/features/ai_analysis/domain/transcript.dart';
import 'package:lead_intel/features/ai_analysis/presentation/ai_settings_cubit.dart';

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

    test('testModels reports which models error and picks the fastest working one', () async {
      final repo = await _repo();
      await repo.saveSettings(const AiSettings());
      final client = MockClient((req) async {
        final model = RegExp(r'models/([^:/]+):generateContent').firstMatch(req.url.path)!.group(1)!;
        final audio = req.body.contains('inlineData');
        if (model == 'broken') return _json({'error': {'message': 'model not found', 'status': 'NOT_FOUND'}}, 404);
        if (model == 'text-only' && audio) {
          return _json({'error': {'message': 'audio unsupported', 'status': 'INVALID_ARGUMENT'}}, 400);
        }
        final delayMs = switch (model) {
          'slow' => 70,
          'text-only' => 30,
          _ => 2,
        };
        await Future<void>.delayed(Duration(milliseconds: delayMs));
        return _json(_textResponse(audio ? 'none' : '{"ok":true}'));
      });
      final service = AiService(settings: repo, gemini: GeminiClient(httpClient: client, retryDelay: Duration.zero));
      final results = await service.testModels(
        provider: AiProvider.gemini,
        apiKey: 'GEMINI-KEY-000000000',
        models: const [
          AiModelInfo(id: 'slow', displayName: 'slow'),
          AiModelInfo(id: 'broken', displayName: 'broken'),
          AiModelInfo(id: 'text-only', displayName: 'text-only'),
          AiModelInfo(id: 'fast', displayName: 'fast'),
        ],
      );

      ModelTestResult r(String id) => results.firstWhere((e) => e.model == id);
      expect(r('broken').analysisOk, isFalse);
      expect(r('broken').analysisError, isNotNull);
      expect(r('text-only').analysisOk, isTrue);
      expect(r('text-only').speechOk, isFalse, reason: 'audio call rejected');
      expect(r('fast').speechOk, isTrue);
      expect(AiService.bestAnalysis(results), 'fast');
      expect(AiService.bestSpeech(results), 'fast');
    });

    test('testModels tests OpenAI-compatible chat and speech models separately', () async {
      final repo = await _repo();
      await repo.saveSettings(const AiSettings(provider: AiProvider.groq));
      final client = MockClient((req) async {
        if (req.url.path.endsWith('/audio/transcriptions')) {
          final rawBody = utf8.decode(req.bodyBytes, allowMalformed: true);
          final isSlow = !rawBody.contains('turbo');
          if (rawBody.contains('broken-stt')) {
            return _json({'error': {'message': 'stt unavailable'}}, 404);
          }
          await Future<void>.delayed(Duration(milliseconds: isSlow ? 40 : 2));
          return _json({'text': ''});
        }
        final body = jsonDecode(req.body) as Map<String, dynamic>;
        final model = body['model'] as String;
        if (model == 'broken-chat') {
          return _json({'error': {'message': 'model deprecated'}}, 404);
        }
        if (model == 'no-json-chat') {
          return _json({
            'choices': [
              {'finish_reason': 'stop', 'message': {'content': 'Sure, I cannot do JSON'}},
            ],
          });
        }
        await Future<void>.delayed(Duration(milliseconds: model == 'slow-chat' ? 40 : 2));
        return _json({
          'choices': [
            {'finish_reason': 'stop', 'message': {'content': '{"ok":true}'}},
          ],
        });
      });
      final service = AiService(
        settings: repo,
        openAiCompat: OpenAiCompatClient(httpClient: client, retryDelay: Duration.zero),
      );
      final raw = const [
        AiModelInfo(id: 'broken-chat', displayName: 'broken-chat'),
        AiModelInfo(id: 'no-json-chat', displayName: 'no-json-chat'),
        AiModelInfo(id: 'slow-chat', displayName: 'slow-chat'),
        AiModelInfo(id: 'fast-chat', displayName: 'fast-chat'),
        AiModelInfo(id: 'whisper-large-v3', displayName: 'whisper-large-v3'),
        AiModelInfo(id: 'whisper-large-v3-turbo', displayName: 'whisper-large-v3-turbo'),
        AiModelInfo(id: 'broken-stt-whisper', displayName: 'broken-stt-whisper'),
      ];
      final results = await service.testModels(
        provider: AiProvider.groq,
        apiKey: 'GROQ-KEY-0000000000',
        models: AiService.usableModels(raw, provider: AiProvider.groq),
        speechModels: AiService.speechModels(raw, provider: AiProvider.groq),
      );

      ModelTestResult r(String id) => results.firstWhere((e) => e.model == id);
      expect(r('broken-chat').analysisOk, isFalse);
      expect(r('no-json-chat').analysisOk, isFalse);
      expect(r('broken-chat').speechTried, isFalse);
      expect(r('fast-chat').analysisOk, isTrue);
      expect(r('fast-chat').speechTried, isFalse);
      expect(r('whisper-large-v3-turbo').analysisTried, isFalse);
      expect(r('whisper-large-v3-turbo').speechOk, isTrue);
      expect(r('broken-stt-whisper').analysisTried, isFalse);
      expect(r('broken-stt-whisper').speechOk, isFalse);
      expect(AiService.bestAnalysis(results), 'fast-chat');
      expect(AiService.bestSpeech(results), 'whisper-large-v3-turbo');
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

    test('custom OpenAI-compat clamps max_tokens to 4096, includes schema hint, and retries 400 max_tokens/response_format',
        () async {
      final repo = await _repo();
      await repo.saveSettings(const AiSettings(
        provider: AiProvider.custom,
        customBaseUrl: 'https://omniroute.example/v1',
        analysisModel: 'groq/allam-2-7b',
      ));
      await repo.saveUserKey(AiProvider.custom, 'OMNI-KEY-0000000000');

      final sentBodies = <Map<String, dynamic>>[];
      final client = MockClient((req) async {
        final body = jsonDecode(req.body) as Map<String, dynamic>;
        sentBodies.add(body);
        if (body['max_tokens'] != null && (body['max_tokens'] as int) > 2048) {
          return _json({'error': {'message': 'max_tokens must be less than or equal to 2048'}}, 400);
        }
        if (body.containsKey('response_format')) {
          return _json({
            'error': {'message': "Failed to generate JSON. Please adjust your prompt. See 'failed_generation' for more details."},
          }, 400);
        }
        return _json({
          'choices': [
            {
              'finish_reason': 'stop',
              'message': {'content': jsonEncode({'summary': 'ok', 'keyPoints': ['p1']})},
            },
          ],
        });
      });

      final service = AiService(
        settings: repo,
        openAiCompat: OpenAiCompatClient(httpClient: client, retryDelay: Duration.zero),
      );
      final analysis = await service.analyzeTranscript(Transcript.fromText('Client: build CRM'));
      expect(analysis.summary, 'ok');
      expect(sentBodies.first['max_tokens'], 4096);
      expect((sentBodies.first['messages'] as List).first['content'], contains('schema'));
      expect(sentBodies[1]['max_tokens'], 2048);
      expect(sentBodies.last.containsKey('response_format'), isFalse);
    });

    test('usableModels excludes non-chat router models like rerank, asr, tts, diffusion and video', () {
      const raw = [
        AiModelInfo(id: 'groq/allam-2-7b', displayName: 'allam'),
        AiModelInfo(id: 'nvidia/nv-rerankqa-mistral-4b-v3', displayName: 'rerank'),
        AiModelInfo(id: 'nvidia/parakeet-ctc-1.1b-asr', displayName: 'asr'),
        AiModelInfo(id: 'nvidia/tacotron2', displayName: 'tacotron2'),
        AiModelInfo(id: 'nvidia/google/diffusiongemma-26b-a4b-it', displayName: 'diffusion'),
        AiModelInfo(id: 'veoaifree-web/veo', displayName: 'veo'),
        AiModelInfo(id: 'veoaifree-web/seedance', displayName: 'seedance'),
      ];
      final usable = AiService.usableModels(raw, provider: AiProvider.custom);
      expect(usable.map((m) => m.id), ['groq/allam-2-7b']);
    });

    test('Whisper rewrite retries non-JSON output and accepts fenced/array JSON replies', () async {
      final repo = await _repo();
      await repo.saveSettings(const AiSettings(
        provider: AiProvider.custom,
        customBaseUrl: 'https://omniroute.example/v1',
        analysisModel: 'groq/allam-2-7b',
      ));
      await repo.saveUserKey(AiProvider.custom, 'OMNI-KEY-0000000000');

      var chatCalls = 0;
      final client = MockClient((req) async {
        if (req.url.path.endsWith('/audio/transcriptions')) {
          return _json({
            'language': 'hindi',
            'text': 'namaste',
            'segments': [
              {'start': 0.0, 'end': 2.0, 'text': 'namaste'},
            ],
          });
        }
        chatCalls++;
        if (chatCalls == 1) {
          return _json({
            'choices': [
              {'finish_reason': 'stop', 'message': {'content': 'Sorry, here is the translation: Hello'}},
            ],
          });
        }
        return _json({
          'choices': [
            {
              'finish_reason': 'stop',
              'message': {
                'content': 'Here you go:\n```json\n[{"i": 0, "text": "नमस्ते",},]\n```',
              },
            },
          ],
        });
      });

      final service = AiService(
        settings: repo,
        openAiCompat: OpenAiCompatClient(httpClient: client, retryDelay: Duration.zero),
      );
      final audio = AiService.audioInput(bytes: utf8.encode('fake-audio'), fileName: 'call.m4a');
      final result = await service.transcribeAudioLanguages(audio, [MeetingLanguage.hindi]);
      expect(chatCalls, 2);
      expect(result[MeetingLanguage.hindi]!.segments.single.text, 'नमस्ते');
    });
  });

  group('AiSettingsCubit auto-test and manual selection', () {
    test('saveUserKey on Gemini tests all models, auto-selects best analysis & transcription, and allows manual change',
        () async {
      final repo = await _repo();
      final client = MockClient((req) async {
        if (req.method == 'GET' && req.url.path.endsWith('/models')) {
          return _json({
            'models': [
              {
                'name': 'models/gemini-broken',
                'displayName': 'Broken',
                'supportedGenerationMethods': ['generateContent'],
              },
              {
                'name': 'models/gemini-text-only',
                'displayName': 'Text Only',
                'supportedGenerationMethods': ['generateContent'],
              },
              {
                'name': 'models/gemini-best-speech',
                'displayName': 'Best Speech',
                'supportedGenerationMethods': ['generateContent'],
              },
              {
                'name': 'models/gemini-best-analysis',
                'displayName': 'Best Analysis',
                'supportedGenerationMethods': ['generateContent'],
              },
            ],
          });
        }
        final model = RegExp(r'models/([^:/]+):generateContent').firstMatch(req.url.path)!.group(1)!;
        final isAudio = req.body.contains('inlineData');
        if (model == 'gemini-broken') {
          return _json({'error': {'code': 404, 'message': 'not found', 'status': 'NOT_FOUND'}}, 404);
        }
        if (model == 'gemini-text-only' && isAudio) {
          return _json({'error': {'code': 400, 'message': 'audio not supported', 'status': 'INVALID_ARGUMENT'}}, 400);
        }
        if (model == 'gemini-best-analysis' && isAudio) {
          await Future<void>.delayed(const Duration(milliseconds: 50));
        } else if (model == 'gemini-best-speech' && !isAudio) {
          await Future<void>.delayed(const Duration(milliseconds: 50));
        } else if (model == 'gemini-text-only') {
          await Future<void>.delayed(const Duration(milliseconds: 30));
        } else {
          await Future<void>.delayed(const Duration(milliseconds: 2));
        }
        return _json(_textResponse(isAudio ? 'none' : '{"ok":true}'));
      });

      final service = AiService(settings: repo, gemini: GeminiClient(httpClient: client, retryDelay: Duration.zero));
      final cubit = AiSettingsCubit(repo, service);
      addTearDown(cubit.close);
      await Future<void>.delayed(Duration.zero);

      final summary = await cubit.saveUserKey('GEMINI-KEY-1234567890');
      expect(summary, contains('background'));
      expect(cubit.state.testingModels, isTrue);
      // For the time being while checking, all loaded models are visible.
      expect(cubit.state.availableAnalysisModels, hasLength(4));
      expect(cubit.state.availableSpeechModels, hasLength(4));

      await cubit.pendingModelCheck;
      expect(cubit.state.testingModels, isFalse);
      expect(cubit.state.autoSelectedAnalysis, isTrue);
      expect(cubit.state.autoSelectedSpeech, isTrue);
      expect(cubit.state.settings.analysisModel, 'gemini-best-analysis');
      expect(cubit.state.settings.transcriptionModel, 'gemini-best-speech');
      expect(cubit.state.availableAnalysisModels.map((m) => m.id), isNot(contains('gemini-broken')));
      expect(
        cubit.state.availableSpeechModels.map((m) => m.id),
        unorderedEquals(['gemini-best-speech', 'gemini-best-analysis']),
      );

      // User can manually change both models afterwards.
      await cubit.setAnalysisModel('gemini-text-only');
      await cubit.setTranscriptionModel('gemini-best-analysis');
      expect(cubit.state.autoSelectedAnalysis, isFalse);
      expect(cubit.state.autoSelectedSpeech, isFalse);
      expect(cubit.state.settings.analysisModel, 'gemini-text-only');
      expect(cubit.state.settings.transcriptionModel, 'gemini-best-analysis');
    });

    test('saveUserKey on OpenAI-compat provider tests chat & speech models in background and respects manual override',
        () async {
      final repo = await _repo();
      final client = MockClient((req) async {
        if (req.method == 'GET' && req.url.path.endsWith('/models')) {
          return _json({
            'data': [
              {'id': 'chat-broken'},
              {'id': 'chat-slow'},
              {'id': 'chat-fast'},
              {'id': 'whisper-1'},
              {'id': 'gpt-4o-mini-transcribe'},
            ],
          });
        }
        if (req.url.path.endsWith('/audio/transcriptions')) {
          final rawBody = utf8.decode(req.bodyBytes, allowMalformed: true);
          if (rawBody.contains('whisper-1')) {
            await Future<void>.delayed(const Duration(milliseconds: 45));
          } else {
            await Future<void>.delayed(const Duration(milliseconds: 2));
          }
          return _json({'text': ''});
        }
        final body = jsonDecode(req.body) as Map<String, dynamic>;
        final model = body['model'] as String;
        if (model == 'chat-broken') return _json({'error': {'message': 'not found'}}, 404);
        await Future<void>.delayed(Duration(milliseconds: model == 'chat-slow' ? 45 : 2));
        return _json({
          'choices': [
            {'finish_reason': 'stop', 'message': {'content': '{"ok":true}'}},
          ],
        });
      });

      final service = AiService(
        settings: repo,
        openAiCompat: OpenAiCompatClient(httpClient: client, retryDelay: Duration.zero),
      );
      final cubit = AiSettingsCubit(repo, service);
      addTearDown(cubit.close);
      await cubit.setProvider(AiProvider.openai);

      await cubit.saveUserKey('OPENAI-KEY-1234567890');
      await cubit.pendingModelCheck;
      expect(cubit.state.autoSelectedAnalysis, isTrue);
      expect(cubit.state.autoSelectedSpeech, isTrue);
      expect(cubit.state.settings.analysisModel, 'chat-fast');
      expect(cubit.state.settings.speechModel, 'gpt-4o-mini-transcribe');
      expect(cubit.state.availableAnalysisModels.map((m) => m.id), unorderedEquals(['chat-slow', 'chat-fast']));
      expect(cubit.state.availableSpeechModels.map((m) => m.id), containsAll(['whisper-1', 'gpt-4o-mini-transcribe']));

      // Manual override still works after auto-selection.
      await cubit.setAnalysisModel('chat-slow');
      await cubit.setSpeechModel('whisper-1');
      expect(cubit.state.settings.analysisModel, 'chat-slow');
      expect(cubit.state.settings.speechModel, 'whisper-1');

      // Manual pick while a background check is running is not overwritten.
      cubit.startBackgroundModelCheck();
      await cubit.setAnalysisModel('chat-slow');
      await cubit.pendingModelCheck;
      expect(cubit.state.settings.analysisModel, 'chat-slow');
      expect(cubit.state.autoSelectedAnalysis, isFalse);
    });

    test('Anthropic rejects invalid key before saving and saveGeminiKey auto-selects transcription model', () async {
      final repo = await _repo();
      final anthropicBad = MockClient((req) async => _json({'error': {'message': 'invalid api key'}}, 401));
      final badService = AiService(
        settings: repo,
        anthropic: AnthropicClient(httpClient: anthropicBad, retryDelay: Duration.zero),
      );
      final cubitBad = AiSettingsCubit(repo, badService);
      addTearDown(cubitBad.close);
      await cubitBad.setProvider(AiProvider.anthropic);
      await expectLater(
        cubitBad.saveUserKey('BAD-ANTHROPIC-KEY'),
        throwsA(isA<AiException>().having((e) => e.kind, 'kind', AiErrorKind.invalidKey)),
      );
      expect(await repo.readUserKey(AiProvider.anthropic), isNull);

      final goodClient = MockClient((req) async {
        if (req.url.path.endsWith('/v1/messages')) {
          return _json({
            'content': [
              {'type': 'text', 'text': '{"ok":true}'},
            ],
          });
        }
        if (req.method == 'GET' && req.url.path.endsWith('/models')) {
          return _json({
            'models': [
              {'name': 'models/gemini-slow', 'supportedGenerationMethods': ['generateContent']},
              {'name': 'models/gemini-fast', 'supportedGenerationMethods': ['generateContent']},
            ],
          });
        }
        final model = RegExp(r'models/([^:/]+):generateContent').firstMatch(req.url.path)!.group(1)!;
        await Future<void>.delayed(Duration(milliseconds: model == 'gemini-slow' ? 40 : 2));
        return _json(_textResponse('{"ok":true}'));
      });
      final goodService = AiService(
        settings: repo,
        anthropic: AnthropicClient(httpClient: goodClient, retryDelay: Duration.zero),
        gemini: GeminiClient(httpClient: goodClient, retryDelay: Duration.zero),
      );
      final cubit = AiSettingsCubit(repo, goodService);
      addTearDown(cubit.close);
      await cubit.setProvider(AiProvider.anthropic);
      await cubit.saveUserKey('GOOD-ANTHROPIC-KEY-1234');
      await cubit.pendingModelCheck;
      expect(cubit.state.settings.analysisModel, isNotEmpty);

      await cubit.saveGeminiKey('GOOD-GEMINI-KEY-1234');
      await cubit.pendingModelCheck;
      expect(cubit.state.geminiKeySet, isTrue);
      expect(cubit.state.autoSelectedSpeech, isTrue);
      expect(cubit.state.settings.transcriptionModel, 'gemini-fast');
    });
  });
}
