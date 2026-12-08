import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:lead_intel/features/ai_analysis/data/ai_service.dart';
import 'package:lead_intel/features/ai_analysis/data/ai_settings_repository.dart';
import 'package:lead_intel/features/ai_analysis/data/gemini_client.dart';
import 'package:lead_intel/features/ai_analysis/domain/ai_exception.dart';
import 'package:lead_intel/features/ai_analysis/domain/ai_settings.dart';
import 'package:lead_intel/features/ai_analysis/domain/transcript.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<AiSettingsRepository> _repo({String envKey = '', MemorySecretStore? secrets}) async {
  SharedPreferences.setMockInitialValues({});
  return AiSettingsRepository(
    preferences: await SharedPreferences.getInstance(),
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

  test('model settings persist with defaults', () async {
    final repo = await _repo();
    expect(repo.loadSettings(), const AiSettings());
    await repo.saveSettings(const AiSettings(transcriptionModel: 'gemini-2.5-pro', analysisModel: 'gemini-2.5-flash-lite'));
    final loaded = repo.loadSettings();
    expect(loaded.transcriptionModel, 'gemini-2.5-pro');
    expect(loaded.analysisModel, 'gemini-2.5-flash-lite');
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
