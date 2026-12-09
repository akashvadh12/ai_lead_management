import 'dart:convert';

import 'package:flutter/foundation.dart';

import '../../../core/network/api_client.dart';
import '../../../core/utils/firestore_utils.dart';
import '../domain/ai_analysis_record.dart';
import '../domain/ai_exception.dart';
import '../domain/ai_settings.dart';
import '../domain/meeting_analysis.dart';
import '../domain/json_read.dart';
import '../domain/transcript.dart';
import 'ai_prompts.dart';
import 'ai_settings_repository.dart';
import 'anthropic_client.dart';
import 'gemini_client.dart';
import 'openai_compat_client.dart';

/// An audio file picked by the user.
class AudioInput {
  const AudioInput({required this.bytes, required this.fileName, required this.mimeType});
  final Uint8List bytes;
  final String fileName;
  final String mimeType;
}

/// Steps of an AI run, shown as progress in the UI.
enum AiProgress {
  preparing('Preparing…'),
  uploading('Uploading audio to the AI provider…'),
  processing('Waiting for the AI provider to process the audio…'),
  transcribing('Generating transcript…'),
  analyzing('Analysing the meeting…'),
  saving('Saving results…');

  const AiProgress(this.label);
  final String label;
}

/// Project details given to the model as context.
class ProjectAiContext {
  const ProjectAiContext({this.name = '', this.description = '', this.leadName = '', this.overview = ''});
  final String name;
  final String description;
  final String leadName;
  final String overview;
}

/// Provider-independent AI operations used by the app.
/// When [api] is set, model listing / analyze / overview go through `/api/v1/ai/*`
/// (BYOK plaintext never leaves the server). Unit tests can omit [api] and keep
/// the legacy direct-provider clients.
class AiService {
  AiService({
    required this._settings,
    ApiClient? api,
    GeminiClient? gemini,
    OpenAiCompatClient? openAiCompat,
    AnthropicClient? anthropic,
  })  : _api = api,
        _gemini = gemini ?? GeminiClient(),
        _compat = openAiCompat ?? OpenAiCompatClient(),
        _anthropic = anthropic ?? AnthropicClient();

  final AiSettingsRepository _settings;
  final ApiClient? _api;
  final GeminiClient _gemini;
  final OpenAiCompatClient _compat;
  final AnthropicClient _anthropic;

  /// Inline request limit is 20 MB including base64 overhead; larger audio
  /// goes through the Files API.
  static const int inlineLimitBytes = 14 * 1024 * 1024;

  /// Upper bound for picked files (they are held in memory).
  static const int maxAudioBytes = 100 * 1024 * 1024;

  static const Map<String, String> audioMimeTypes = {
    'wav': 'audio/wav',
    'mp3': 'audio/mp3',
    'aiff': 'audio/aiff',
    'aif': 'audio/aiff',
    'aac': 'audio/aac',
    'ogg': 'audio/ogg',
    'oga': 'audio/ogg',
    'opus': 'audio/ogg',
    'flac': 'audio/flac',
    'm4a': 'audio/mp4',
    'mp4': 'audio/mp4',
    'webm': 'audio/webm',
  };

  /// Tried in order when the selected Gemini model is overloaded (HTTP 503).
  static const List<String> overloadFallbackModels = [
    'gemini-flash-latest',
    'gemini-2.5-flash-lite',
    'gemini-2.5-flash',
  ];

  /// Model that actually produced the last transcript / analysis (may be a
  /// fallback when the selected model was overloaded).
  String? lastTranscriptionModel;
  String? lastAnalysisModel;

  static List<String> get supportedAudioExtensions => audioMimeTypes.keys.toList();

  /// MIME type for an audio file name, or null if unsupported.
  static String? audioMimeType(String fileName) {
    final dot = fileName.lastIndexOf('.');
    if (dot < 0) return null;
    return audioMimeTypes[fileName.substring(dot + 1).toLowerCase()];
  }

  /// Validates and wraps a picked file.
  static AudioInput audioInput({required Uint8List bytes, required String fileName}) {
    final mime = audioMimeType(fileName);
    if (mime == null) {
      throw AiException(
        AiErrorKind.unsupportedFile,
        'Unsupported audio format. Use one of: ${supportedAudioExtensions.join(', ')}.',
      );
    }
    if (bytes.isEmpty) throw const AiException(AiErrorKind.unsupportedFile, 'The selected file is empty.');
    if (bytes.length > maxAudioBytes) {
      throw const AiException(
        AiErrorKind.fileTooLarge,
        'The audio file is larger than 100 MB. Split or compress it first.',
      );
    }
    return AudioInput(bytes: bytes, fileName: fileName, mimeType: mime);
  }

  /// Models useful for chat/analysis for the given provider.
  static List<AiModelInfo> usableModels(List<AiModelInfo> models, {AiProvider provider = AiProvider.gemini}) {
    if (provider == AiProvider.gemini) {
      const excluded = [
        'tts',
        'image',
        'embedding',
        'robotics',
        'computer-use',
        'live',
        'native-audio',
        'aqa',
        'nano-banana',
      ];
      final list = models.where((m) => m.id.startsWith('gemini') && !excluded.any((e) => m.id.contains(e))).toList()
        ..sort((a, b) => a.id.compareTo(b.id));
      return list;
    }
    const excluded = [
      'embed',
      'whisper',
      'transcribe',
      'tts',
      'dall-e',
      'moderation',
      'realtime',
      'sora',
      'babbage',
      'davinci',
      'rerank',
      '-asr',
      'tacotron',
      'diffusion',
      'veoaifree',
      'seedance',
    ];
    final list = models
        .where((m) {
          final lower = m.id.toLowerCase();
          return !excluded.any(lower.contains) && !lower.endsWith('/veo');
        })
        .toList()
      ..sort((a, b) => a.id.compareTo(b.id));
    return list;
  }

  /// Speech-to-text models available for [provider] from [rawModels].
  static List<AiModelInfo> speechModels(List<AiModelInfo> rawModels, {required AiProvider provider}) {
    if (provider == AiProvider.gemini) return usableModels(rawModels, provider: provider);
    final fallback = provider.speechToTextModel;
    if (fallback == null) return const [];
    final seen = <String>{};
    final out = <AiModelInfo>[];
    void add(AiModelInfo info) {
      if (seen.add(info.id)) out.add(info);
    }

    for (final m in rawModels) {
      final lower = m.id.toLowerCase();
      if (_speechModelName.hasMatch(lower) && !lower.contains('tts') && !lower.contains('realtime')) {
        add(m);
      }
    }
    add(AiModelInfo(id: fallback, displayName: fallback));
    out.sort((a, b) {
      if (a.id == fallback) return -1;
      if (b.id == fallback) return 1;
      return a.id.compareTo(b.id);
    });
    return out;
  }

  Future<({AiSettings settings, ActiveAiKey key})> _resolve({AiProvider? provider}) async {
    final settings = _settings.loadSettings();
    final p = provider ?? settings.provider;
    if (p == AiProvider.custom && _settings.resolvedBaseUrl(settings).isEmpty) {
      throw const AiException(
        AiErrorKind.badRequest,
        'Custom provider needs a Base URL in Settings → AI management.',
      );
    }
    final key = await _settings.activeKey(p);
    if (!key.isConfigured) {
      throw AiException(
        AiErrorKind.missingKey,
        'No ${p.label} API key is configured. Add your key in Settings → AI management.',
      );
    }
    return (settings: settings, key: key);
  }

  /// Runs [call] with [model]; when Gemini reports overloaded, tries fallbacks.
  Future<GeminiResponse> _withGeminiFallback(
    String model,
    Future<GeminiResponse> Function(String model) call,
    void Function(String model) onUsed,
  ) async {
    final candidates = [model, ...overloadFallbackModels.where((m) => m != model)];
    AiException? lastError;
    for (final m in candidates) {
      try {
        final res = await call(m);
        onUsed(m);
        return res;
      } on AiException catch (e) {
        if (e.kind != AiErrorKind.unavailable) rethrow;
        lastError = e;
      }
    }
    throw lastError!;
  }

  String _jsonHint(Map<String, dynamic> schema) =>
      'Respond with a single JSON object only (no markdown fences) matching this schema: ${jsonEncode(schema)}';

  Future<String> _completeText({
    required AiSettings settings,
    required ActiveAiKey key,
    required String model,
    String? system,
    required String user,
    bool jsonObject = false,
    Map<String, dynamic>? responseSchema,
    double? temperature,
    int? maxOutputTokens,
    Duration timeout = const Duration(minutes: 5),
    void Function(String model)? onUsed,
  }) async {
    final provider = settings.provider;
    onUsed?.call(model);

    if (provider == AiProvider.gemini) {
      final res = await _withGeminiFallback(
        model,
        (m) => _gemini.generateContent(
          apiKey: key.key,
          model: m,
          systemInstruction: system,
          parts: [
            {'text': user},
          ],
          responseSchema: responseSchema,
          temperature: temperature,
          maxOutputTokens: maxOutputTokens,
          timeout: timeout,
        ),
        (m) => onUsed?.call(m),
      );
      return res.text;
    }

    if (provider == AiProvider.anthropic) {
      final sys = [
        if (system != null && system.isNotEmpty) system,
        if (responseSchema != null) _jsonHint(responseSchema),
      ].join('\n\n');
      final anthropicMax = maxOutputTokens == null ? 8192 : (maxOutputTokens > 8192 ? 8192 : maxOutputTokens);
      final res = await _anthropic.createMessage(
        apiKey: key.key,
        model: model,
        system: sys.isEmpty ? null : sys,
        user: user,
        temperature: temperature,
        maxTokens: anthropicMax,
        timeout: timeout,
      );
      return res.text;
    }

    final baseUrl = _settings.resolvedBaseUrl(settings);
    final sys = [
      if (system != null && system.isNotEmpty) system,
      if (responseSchema != null) _jsonHint(responseSchema),
    ].join('\n\n');
    // Many OpenAI-compatible backends (Groq, OmniRoute targets, etc.) reject
    // max_tokens > 4096 with HTTP 400; 4096 is ample for JSON analysis/overviews.
    final compatMax = maxOutputTokens == null ? null : (maxOutputTokens > 4096 ? 4096 : maxOutputTokens);
    final res = await _compat.chatCompletions(
      apiKey: key.key,
      baseUrl: baseUrl,
      model: model,
      system: sys.isEmpty ? null : sys,
      user: user,
      jsonObject: jsonObject || responseSchema != null,
      temperature: temperature,
      maxTokens: compatMax,
      timeout: timeout,
    );
    return res.text;
  }

  /// Lists models with [apiKey], or with the active key when omitted.
  Future<List<AiModelInfo>> listModels({String? apiKey, AiProvider? provider}) async {
    final settings = _settings.loadSettings();
    final p = provider ?? settings.provider;
    if (_api != null) {
      final data = await _api.post('/ai/models', {
        'provider': p.key,
        if (p == AiProvider.custom) 'baseUrl': settings.customBaseUrl.trim(),
        if (apiKey != null && apiKey.trim().isNotEmpty) 'candidateApiKey': apiKey.trim(),
      });
      final ids = (data['models'] as List? ?? const []).whereType<String>().toList();
      if (ids.isEmpty && p == AiProvider.anthropic) return _anthropic.curatedModels();
      return [for (final id in ids) AiModelInfo(id: id, displayName: id)];
    }
    if (p == AiProvider.anthropic) return _anthropic.curatedModels();

    final key = apiKey ?? (await _resolve(provider: p)).key.key;
    if (p == AiProvider.gemini) return _gemini.listModels(key);

    final baseUrl = p == AiProvider.custom
        ? settings.customBaseUrl.trim()
        : p.defaultBaseUrl;
    if (baseUrl.isEmpty) {
      throw const AiException(AiErrorKind.badRequest, 'Custom provider needs a Base URL.');
    }
    return _compat.listModels(apiKey: key, baseUrl: baseUrl);
  }

  /// Picks a model id from a live [models] list: preferred → provider default → first.
  static String pickModelId(List<AiModelInfo> models, AiProvider provider, {String? preferred}) {
    if (models.isEmpty) return provider.defaultModel;
    final ids = {for (final m in models) m.id};
    if (preferred != null && preferred.isNotEmpty && ids.contains(preferred)) return preferred;
    if (ids.contains(provider.defaultModel)) return provider.defaultModel;
    return models.first.id;
  }

  /// Order to try for a soft ping after [listModels]: preferred → default → rest.
  static List<String> pingCandidateIds(List<AiModelInfo> models, AiProvider provider, {String? preferred}) {
    final seen = <String>{};
    final out = <String>[];
    void add(String? id) {
      if (id == null || id.isEmpty || !seen.add(id)) return;
      if (models.any((m) => m.id == id)) out.add(id);
    }

    add(preferred);
    add(provider.defaultModel);
    for (final m in models) {
      add(m.id);
    }
    return out;
  }

  /// Soft generate ping for one model id (no overload fallback list — those can 404).
  /// When [requireJson] is true, verifies the model can return valid JSON.
  Future<void> _pingModel({
    required AiSettings settings,
    required ActiveAiKey key,
    required String model,
    Duration timeout = const Duration(seconds: 60),
    int? retries,
    bool requireJson = false,
  }) async {
    final provider = settings.provider;
    final prompt = requireJson ? 'Reply with a single JSON object only: {"ok":true}' : AiPrompts.pingUser;
    if (provider == AiProvider.gemini) {
      final res = await _gemini.generateContent(
        apiKey: key.key,
        model: model,
        parts: [
          {'text': prompt},
        ],
        responseMimeType: requireJson ? 'application/json' : null,
        maxOutputTokens: requireJson ? 128 : 64,
        timeout: timeout,
        retries: retries,
      );
      if (requireJson) decodeModelJson(res.text);
      return;
    }
    if (provider == AiProvider.anthropic) {
      final res = await _anthropic.createMessage(
        apiKey: key.key,
        model: model,
        user: prompt,
        maxTokens: requireJson ? 128 : 64,
        timeout: timeout,
        retries: retries,
      );
      if (requireJson) decodeModelJson(res.text);
      return;
    }
    final res = await _compat.chatCompletions(
      apiKey: key.key,
      baseUrl: _settings.resolvedBaseUrl(settings),
      model: model,
      user: prompt,
      jsonObject: requireJson,
      maxTokens: requireJson ? 128 : 64,
      timeout: timeout,
      retries: retries,
    );
    if (requireJson) decodeModelJson(res.text);
  }

  /// Verifies a key by listing models for that key (auth check), then soft-pings
  /// models from that live list only. Never uses a stale Settings model id.
  ///
  /// If every ping 404s but [listModels] succeeded, the key is still accepted —
  /// list success already proves the key; the first live id is stored for the UI.
  Future<({String message, String modelId, List<AiModelInfo> models})> testConnection({
    String? apiKey,
    String? model,
  }) async {
    final settings = _settings.loadSettings();
    if (settings.provider == AiProvider.custom && settings.customBaseUrl.trim().isEmpty) {
      throw const AiException(AiErrorKind.badRequest, 'Enter a Base URL for the custom provider first.');
    }

    if (_api != null) {
      final probe = await _api.post('/ai/analyze', {
        'task': 'test',
        'provider': settings.provider.key,
        if (settings.provider == AiProvider.custom) 'baseUrl': settings.customBaseUrl.trim(),
        if (model != null && model.isNotEmpty) 'model': model,
        if (apiKey != null && apiKey.trim().isNotEmpty) 'candidateApiKey': apiKey.trim(),
      });
      final models = usableModels(
        await listModels(apiKey: apiKey, provider: settings.provider),
        provider: settings.provider,
      );
      final modelId = asString(probe['model']).isNotEmpty
          ? asString(probe['model'])
          : pickModelId(models, settings.provider, preferred: model);
      return (
        message: 'Connected. ${probe['provider'] ?? settings.provider.key} responded; ${models.length} models available.',
        modelId: modelId,
        models: models,
      );
    }

    final resolved = apiKey == null ? await _resolve() : null;
    final key = ActiveAiKey(key: apiKey ?? resolved!.key.key, source: resolved?.key.source ?? AiKeySource.user);

    final models = usableModels(
      await listModels(apiKey: key.key, provider: settings.provider),
      provider: settings.provider,
    );
    if (models.isEmpty) {
      throw const AiException(
        AiErrorKind.invalidResponse,
        'No usable models returned for this API key. Check the key and provider.',
      );
    }

    final candidates = pingCandidateIds(models, settings.provider, preferred: model);
    String? worked;
    AiException? lastModelError;
    for (final candidate in candidates) {
      try {
        await _pingModel(settings: settings, key: key, model: candidate);
        worked = candidate;
        break;
      } on AiException catch (e) {
        // Thinking / length edge cases still mean the model accepted the key.
        if (e.kind == AiErrorKind.responseTooLong) {
          worked = candidate;
          break;
        }
        // Try next live model — do not fail verify on a single 404.
        if (e.kind == AiErrorKind.modelNotFound || e.kind == AiErrorKind.badRequest) {
          lastModelError = e;
          continue;
        }
        rethrow;
      }
    }

    // Anthropic has no real list-models: a failed ping means the key/model is bad.
    if (worked == null && settings.provider == AiProvider.anthropic) {
      throw lastModelError ??
          const AiException(AiErrorKind.invalidKey, 'Could not verify this Anthropic API key.');
    }

    final modelId = worked ?? pickModelId(models, settings.provider, preferred: model);
    final pingNote = worked != null ? '$worked responded' : 'key listed ${models.length} models (ping skipped/failed)';
    return (
      message: 'Connected. $pingNote; ${models.length} models available.',
      modelId: modelId,
      models: models,
    );
  }

  /// Transcribes [audio] with timestamps and speaker labels, plus voice cues.
  /// Always uses Gemini (multimodal), regardless of the active analysis provider.
  Future<Transcript> transcribeAudio(
    AudioInput audio, {
    MeetingLanguage language = MeetingLanguage.auto,
    void Function(AiProgress progress)? onProgress,
  }) async =>
      (await transcribeAudioLanguages(audio, [language], onProgress: onProgress)).values.first;

  /// Transcribes the same [audio] once per language, uploading it only once.
  /// [onLanguage] is called before each language starts.
  Future<Map<MeetingLanguage, Transcript>> transcribeAudioLanguages(
    AudioInput audio,
    List<MeetingLanguage> languages, {
    void Function(AiProgress progress)? onProgress,
    void Function(MeetingLanguage language)? onLanguage,
  }) async {
    final settings = _settings.loadSettings();
    // The selected provider transcribes when it can (Gemini or a Whisper
    // endpoint). Anthropic/Grok have no audio API, so they borrow a Gemini key.
    if (settings.provider.speechToTextModel != null) {
      return _transcribeWithWhisper(settings, audio, languages, onProgress: onProgress, onLanguage: onLanguage);
    }
    final geminiKey = await _settings.activeKey(AiProvider.gemini);
    if (!geminiKey.isConfigured) {
      throw AiException(
        AiErrorKind.missingKey,
        settings.provider == AiProvider.gemini
            ? 'No Google Gemini API key is configured. Add your key in Profile → AI management.'
            : '${settings.provider.label} has no audio transcription. Switch to OpenAI, Groq, Gemini or a custom '
                'OpenAI-compatible provider, or add a Gemini key in Profile → AI management just for transcription.',
      );
    }
    GeminiFile? uploaded;
    try {
      Map<String, dynamic> audioPart;
      if (audio.bytes.length <= inlineLimitBytes) {
        final encoded = audio.bytes.length >= 64 * 1024
            ? await compute(_base64EncodeBytes, audio.bytes)
            : base64Encode(audio.bytes);
        audioPart = {
          'inlineData': {'mimeType': audio.mimeType, 'data': encoded},
        };
      } else {
        onProgress?.call(AiProgress.uploading);
        uploaded = await _gemini.uploadFile(
          apiKey: geminiKey.key,
          bytes: audio.bytes,
          mimeType: audio.mimeType,
          displayName: audio.fileName,
        );
        onProgress?.call(AiProgress.processing);
        uploaded = await _gemini.waitUntilActive(geminiKey.key, uploaded);
        audioPart = {
          'fileData': {
            'mimeType': uploaded.mimeType.isEmpty ? audio.mimeType : uploaded.mimeType,
            'fileUri': uploaded.uri,
          },
        };
      }
      final transcriptionModel = settings.transcriptionModel.trim().isEmpty
          ? AiProvider.gemini.defaultModel
          : settings.transcriptionModel;
      final result = <MeetingLanguage, Transcript>{};
      for (final language in languages) {
        onLanguage?.call(language);
        onProgress?.call(AiProgress.transcribing);
        final res = await _withGeminiFallback(
          transcriptionModel,
          (model) => _gemini.generateContent(
            apiKey: geminiKey.key,
            model: model,
            systemInstruction: AiPrompts.transcriptionSystem(language),
            parts: [
              audioPart,
              {'text': AiPrompts.transcriptionUser},
            ],
            responseSchema: AiPrompts.transcriptionSchema,
            temperature: 0,
            maxOutputTokens: 65536,
            timeout: const Duration(minutes: 10),
          ),
          (m) => lastTranscriptionModel = m,
        );
        final transcript = Transcript.fromMap(await decodeModelJsonAsync(res.text));
        if (transcript.isEmpty) {
          throw const AiException(AiErrorKind.invalidResponse, 'No speech was found in this recording.');
        }
        result[language] = transcript;
      }
      return result;
    } finally {
      if (uploaded != null) await _gemini.deleteFile(geminiKey.key, uploaded.name);
    }
  }

  /// One second of 16 kHz mono silence as a WAV file, used to probe speech models.
  static Uint8List silentWav({int seconds = 1}) {
    const rate = 16000;
    final dataLen = rate * 2 * seconds;
    final b = ByteData(44 + dataLen);
    void tag(int o, String t) {
      for (var i = 0; i < 4; i++) {
        b.setUint8(o + i, t.codeUnitAt(i));
      }
    }

    tag(0, 'RIFF');
    b.setUint32(4, 36 + dataLen, Endian.little);
    tag(8, 'WAVE');
    tag(12, 'fmt ');
    b.setUint32(16, 16, Endian.little);
    b.setUint16(20, 1, Endian.little);
    b.setUint16(22, 1, Endian.little);
    b.setUint32(24, rate, Endian.little);
    b.setUint32(28, rate * 2, Endian.little);
    b.setUint16(32, 2, Endian.little);
    b.setUint16(34, 16, Endian.little);
    tag(36, 'data');
    b.setUint32(40, dataLen, Endian.little);
    return b.buffer.asUint8List();
  }

  static final _speechModelName = RegExp('whisper|transcribe|stt|speech', caseSensitive: false);

  /// Sends [wav] to one model; throws [AiException] when the model rejects it.
  Future<void> _speechAttempt({
    required AiProvider provider,
    required String apiKey,
    required String baseUrl,
    required String model,
    required Uint8List wav,
    Duration timeout = const Duration(seconds: 45),
    int? retries,
  }) async {
    if (provider == AiProvider.gemini) {
      try {
        await _gemini.generateContent(
          apiKey: apiKey,
          model: model,
          parts: [
            {
              'inlineData': {'mimeType': 'audio/wav', 'data': base64Encode(wav)},
            },
            {'text': 'Transcribe this audio. If there is no speech, reply "none".'},
          ],
          temperature: 0,
          maxOutputTokens: 64,
          timeout: timeout,
          retries: retries,
        );
      } on AiException catch (e) {
        if (e.kind != AiErrorKind.responseTooLong) rethrow;
      }
      return;
    }
    await _compat.transcribe(
      apiKey: apiKey,
      baseUrl: baseUrl,
      model: model,
      bytes: wav,
      fileName: 'probe.wav',
      timeout: timeout,
      retries: retries,
    );
  }

  /// Finds the first speech-to-text model that accepts audio for [apiKey]
  /// without error, by sending a short silent clip. Returns null when none
  /// works or the provider has no audio API. Never throws.
  Future<String?> probeSpeechModel({
    required AiProvider provider,
    required String apiKey,
    required List<AiModelInfo> models,
  }) async {
    try {
      final settings = _settings.loadSettings();
      final wav = silentWav();
      final baseUrl = _settings.resolvedBaseUrl(settings.copyWith(provider: provider));
      Iterable<String> candidates;
      if (provider == AiProvider.gemini) {
        candidates = pingCandidateIds(models, provider, preferred: settings.transcriptionModel).take(5);
      } else {
        final fallback = provider.speechToTextModel;
        if (fallback == null) return null;
        final raw = await listModels(apiKey: apiKey, provider: provider).catchError((_) => <AiModelInfo>[]);
        candidates = speechModels(raw, provider: provider).map((m) => m.id).take(6);
      }
      for (final model in candidates) {
        try {
          await _speechAttempt(
            provider: provider,
            apiKey: apiKey,
            baseUrl: baseUrl,
            model: model,
            wav: wav,
            timeout: const Duration(seconds: 20),
            retries: 0,
          );
          return model;
        } on AiException {
          continue;
        }
      }
    } catch (_) {}
    return null;
  }

  /// Quick check of models from [provider] (up to [limit] per category, or all
  /// when [limit] is null): a tiny analysis call for chat models, and a
  /// silent-audio call for models that can transcribe. [onResult] fires after
  /// each model completes so the UI can fill in live.
  Future<List<ModelTestResult>> testModels({
    required AiProvider provider,
    required String apiKey,
    required List<AiModelInfo> models,
    List<AiModelInfo>? speechModels,
    int? limit,
    void Function(ModelTestResult result)? onResult,
  }) async {
    // Server-side BYOK: treat listed models as usable without client probing.
    if (_api != null && (apiKey.isEmpty || apiKey == '__configured__')) {
      final ids = models.map((m) => m.id).toList();
      final capped = limit == null ? ids : ids.take(limit).toList();
      final out = <ModelTestResult>[];
      for (final id in capped) {
        final result = ModelTestResult(model: id, analysisTried: true, analysisMs: 1, speechTried: false);
        onResult?.call(result);
        out.add(result);
      }
      return out;
    }
    final settings = _settings.loadSettings().copyWith(provider: provider);
    final key = ActiveAiKey(key: apiKey, source: AiKeySource.user);
    final baseUrl = _settings.resolvedBaseUrl(settings);
    final wav = silentWav();

    var analysisIds = pingCandidateIds(models, provider);
    if (provider != AiProvider.gemini) {
      analysisIds = [for (final id in analysisIds) if (!_speechModelName.hasMatch(id)) id];
    }
    if (limit != null) analysisIds = analysisIds.take(limit).toList();

    List<String> speechIds;
    if (provider.supportsAudioTranscription) {
      speechIds = analysisIds;
    } else if (provider.speechToTextModel != null) {
      final list = speechModels ?? AiService.speechModels(models, provider: provider);
      speechIds = [for (final m in list) m.id];
      if (limit != null) speechIds = speechIds.take(limit).toList();
    } else {
      speechIds = const [];
    }

    final analysisSet = analysisIds.toSet();
    final speechSet = speechIds.toSet();
    final orderedIds = <String>[
      ...analysisIds,
      for (final id in speechIds)
        if (!analysisSet.contains(id)) id,
    ];
    if (orderedIds.isEmpty) return const [];

    Future<ModelTestResult> runOne(String id) async {
      final tryAnalysis = analysisSet.contains(id);
      final trySpeech = speechSet.contains(id);
      final watch = Stopwatch();

      int? analysisMs;
      String? analysisError;
      if (tryAnalysis) {
        watch.start();
        try {
          await _pingModel(
            settings: settings,
            key: key,
            model: id,
            timeout: const Duration(seconds: 20),
            retries: 0,
            requireJson: true,
          );
          analysisMs = watch.elapsedMilliseconds;
        } on AiException catch (e) {
          if (e.kind == AiErrorKind.responseTooLong) {
            analysisMs = watch.elapsedMilliseconds;
          } else {
            analysisError = e.message;
          }
        } catch (e) {
          analysisError = e.toString();
        }
      }

      int? speechMs;
      String? speechError;
      if (trySpeech) {
        watch
          ..reset()
          ..start();
        try {
          await _speechAttempt(
            provider: provider,
            apiKey: apiKey,
            baseUrl: baseUrl,
            model: id,
            wav: wav,
            timeout: const Duration(seconds: 20),
            retries: 0,
          );
          speechMs = watch.elapsedMilliseconds;
        } on AiException catch (e) {
          speechError = e.message;
        } catch (e) {
          speechError = e.toString();
        }
      }

      final result = ModelTestResult(
        model: id,
        analysisTried: tryAnalysis,
        analysisMs: analysisMs,
        analysisError: analysisError,
        speechTried: trySpeech,
        speechMs: speechMs,
        speechError: speechError,
      );
      onResult?.call(result);
      return result;
    }

    final byIndex = List<ModelTestResult?>.filled(orderedIds.length, null);
    var nextIndex = 0;
    const maxWorkers = 4;
    final workers = orderedIds.length < maxWorkers ? orderedIds.length : maxWorkers;
    await Future.wait([
      for (var w = 0; w < workers; w++)
        () async {
          while (true) {
            final i = nextIndex++;
            if (i >= orderedIds.length) break;
            byIndex[i] = await runOne(orderedIds[i]);
          }
        }(),
    ]);
    return [for (final r in byIndex) r!];
  }

  /// Fastest working model for analysis / transcription in [results].
  static String? bestAnalysis(List<ModelTestResult> results) => _fastest(results.where((r) => r.analysisOk), (r) => r.analysisMs!);
  static String? bestSpeech(List<ModelTestResult> results) => _fastest(results.where((r) => r.speechOk), (r) => r.speechMs!);

  static String? _fastest(Iterable<ModelTestResult> ok, int Function(ModelTestResult) ms) {
    final list = ok.toList();
    if (list.isEmpty) return null;
    list.sort((a, b) => ms(a).compareTo(ms(b)));
    return list.first.model;
  }

  static const int whisperMaxBytes = 25 * 1024 * 1024;
  static const int _rewriteChunk = 40;

  /// OpenAI / Groq / custom: Whisper gives timed text in the spoken language,
  /// then the provider's chat model converts it to each requested language.
  Future<Map<MeetingLanguage, Transcript>> _transcribeWithWhisper(
    AiSettings settings,
    AudioInput audio,
    List<MeetingLanguage> languages, {
    void Function(AiProgress progress)? onProgress,
    void Function(MeetingLanguage language)? onLanguage,
  }) async {
    final r = await _resolve();
    final baseUrl = _settings.resolvedBaseUrl(settings);
    if (settings.provider == AiProvider.openai && audio.bytes.length > whisperMaxBytes) {
      throw const AiException(
        AiErrorKind.badRequest,
        'OpenAI transcription accepts files up to 25 MB. Use a shorter recording, or switch to Groq or Gemini.',
      );
    }
    onProgress?.call(AiProgress.transcribing);
    final raw = await _compat.transcribe(
      apiKey: r.key.key,
      baseUrl: baseUrl,
      model: settings.effectiveSpeechModel,
      bytes: audio.bytes,
      fileName: audio.fileName,
    );
    lastTranscriptionModel = settings.effectiveSpeechModel;
    final segments = raw.segments.isNotEmpty
        ? [for (final s in raw.segments) TranscriptSegment(text: s.text, start: s.start, end: s.end)]
        : [if (raw.text.isNotEmpty) TranscriptSegment(text: raw.text)];
    if (segments.isEmpty) {
      throw const AiException(AiErrorKind.invalidResponse, 'No speech was found in this recording.');
    }
    final model = r.settings.analysisModel.trim().isEmpty ? r.settings.provider.defaultModel : r.settings.analysisModel;
    final result = <MeetingLanguage, Transcript>{};
    for (final language in languages) {
      onLanguage?.call(language);
      onProgress?.call(AiProgress.transcribing);
      final converted = <TranscriptSegment>[];
      for (var from = 0; from < segments.length; from += _rewriteChunk) {
        final chunk = segments.sublist(from, (from + _rewriteChunk).clamp(0, segments.length));
        final userJson = jsonEncode([
          for (var i = 0; i < chunk.length; i++) {'i': i, 'text': chunk[i].text},
        ]);
        final byIndex = await _rewriteChunkWithRetry(
          settings: r.settings,
          key: r.key,
          model: model,
          language: language,
          userJson: userJson,
        );
        for (var i = 0; i < chunk.length; i++) {
          converted.add(TranscriptSegment(
            text: byIndex[i] ?? chunk[i].text,
            start: chunk[i].start,
            end: chunk[i].end,
          ));
        }
      }
      result[language] = Transcript(
        fullText: converted.map((s) => s.text).join('\n'),
        language: raw.language,
        segments: converted,
      );
    }
    return result;
  }

  Future<Map<int, String>> _rewriteChunkWithRetry({
    required AiSettings settings,
    required ActiveAiKey key,
    required String model,
    required MeetingLanguage language,
    required String userJson,
  }) async {
    for (var attempt = 0; attempt < 2; attempt++) {
      final sys = attempt == 0
          ? AiPrompts.transcriptRewriteSystem(language)
          : '${AiPrompts.transcriptRewriteSystem(language)}\n\nIMPORTANT: Respond ONLY with valid JSON matching {"segments":[{"i":0,"text":"..."}]}. Do not include any commentary or markdown.';
      final text = await _completeText(
        settings: settings,
        key: key,
        model: model,
        system: sys,
        user: userJson,
        jsonObject: true,
        temperature: 0,
        maxOutputTokens: 16384,
        timeout: const Duration(minutes: 5),
        onUsed: (m) => lastAnalysisModel = m,
      );
      try {
        return await _decodeRewriteSegmentsAsync(text);
      } on AiException catch (e) {
        if (e.kind != AiErrorKind.invalidResponse || attempt >= 1) rethrow;
      }
    }
    throw const AiException(AiErrorKind.invalidResponse, 'The AI response could not be read. Try again or choose another model.');
  }

  static Future<Map<int, String>> _decodeRewriteSegmentsAsync(String text) async {
    final decoded = await decodeModelJsonValueAsync(text);
    final list = decoded is List
        ? readMapList(decoded)
        : readMapList(Map<String, dynamic>.from(decoded as Map)['segments']);
    final byIndex = <int, String>{};
    for (final e in list) {
      final i = (e['i'] as num?)?.toInt();
      final t = readString(e['text']);
      if (i != null && t.isNotEmpty) byIndex[i] = t;
    }
    if (list.isNotEmpty && byIndex.isEmpty) {
      throw const AiException(AiErrorKind.invalidResponse, 'The AI response could not be read. Try again or choose another model.');
    }
    return byIndex;
  }

  /// Extracts meeting intelligence (spec §10) from a transcript.
  Future<MeetingAnalysis> analyzeTranscript(
    Transcript transcript, {
    MeetingLanguage language = MeetingLanguage.auto,
    ProjectAiContext context = const ProjectAiContext(),
  }) async {
    if (transcript.isEmpty) {
      throw const AiException(AiErrorKind.badRequest, 'The transcript is empty.');
    }
    if (_api != null) {
      final data = await _api.post('/ai/analyze', {
        'task': 'transcribe_text',
        'transcriptText': transcript.toPromptText(),
        'language': language.key,
        'projectName': context.name,
        'projectDescription': context.description,
        'leadName': context.leadName,
        'existingOverview': context.overview,
      });
      lastAnalysisModel = asNullableString(data['analysisModel']);
      final raw = data['analysis'];
      final analysis = MeetingAnalysis.fromMap(
        raw is Map ? Map<String, dynamic>.from(raw) : <String, dynamic>{},
      );
      if (analysis.summary.isEmpty && analysis.keyPoints.isEmpty && analysis.requirements.isEmpty) {
        throw const AiException(
          AiErrorKind.invalidResponse,
          'The AI returned an empty analysis. Try again or choose another model.',
        );
      }
      return analysis;
    }
    final r = await _resolve();
    final model = r.settings.analysisModel.trim().isEmpty
        ? r.settings.provider.defaultModel
        : r.settings.analysisModel;
    final text = await _completeText(
      settings: r.settings,
      key: r.key,
      model: model,
      system: AiPrompts.analysisSystem,
      user: AiPrompts.analysisUser(
        transcript: transcript.toPromptText(),
        language: language,
        projectName: context.name,
        projectDescription: context.description,
        leadName: context.leadName,
        existingOverview: context.overview,
      ),
      responseSchema: AiPrompts.analysisSchema,
      jsonObject: true,
      temperature: 0.2,
      maxOutputTokens: 32768,
      timeout: const Duration(minutes: 5),
      onUsed: (m) => lastAnalysisModel = m,
    );
    final analysis = MeetingAnalysis.fromMap(await decodeModelJsonAsync(text));
    if (analysis.summary.isEmpty && analysis.keyPoints.isEmpty && analysis.requirements.isEmpty) {
      throw const AiException(
        AiErrorKind.invalidResponse,
        'The AI returned an empty analysis. Try again or choose another model.',
      );
    }
    return analysis;
  }

  /// Builds the consolidated project overview from the project details and
  /// saved analyses (oldest first).
  Future<String> generateProjectOverview({
    required Map<String, dynamic> project,
    required List<AiAnalysisRecord> analyses,
  }) async {
    if (analyses.isEmpty) {
      throw const AiException(AiErrorKind.badRequest, 'Run at least one AI meeting analysis for this project first.');
    }
    final sorted = [...analyses]
      ..sort((a, b) => (a.createdAt ?? DateTime(2000)).compareTo(b.createdAt ?? DateTime(2000)));
    final payload = [
      for (final a in sorted)
        {
          'date': a.createdAt?.toIso8601String().substring(0, 10) ?? '',
          'title': a.title,
          ...a.analysis.toMap()
            ..remove('title')
            ..remove('sentiment'),
        },
    ];
    if (_api != null) {
      final data = await _api.post('/ai/analyze', {
        'task': 'project_overview',
        'project': project,
        'analyses': payload,
      });
      final overview = asString(data['overview']).trim();
      if (overview.isEmpty) {
        throw const AiException(AiErrorKind.invalidResponse, 'The AI returned an empty overview.');
      }
      return overview.length > 20000 ? overview.substring(0, 20000) : overview;
    }
    final r = await _resolve();
    final userPrompt = payload.length >= 3
        ? await compute(_buildOverviewUserPrompt, (project: project, payload: payload))
        : _buildOverviewUserPrompt((project: project, payload: payload));
    final overviewModel = r.settings.analysisModel.trim().isEmpty
        ? r.settings.provider.defaultModel
        : r.settings.analysisModel;
    final text = await _completeText(
      settings: r.settings,
      key: r.key,
      model: overviewModel,
      system: AiPrompts.overviewSystem,
      user: userPrompt,
      temperature: 0.2,
      maxOutputTokens: 16384,
      timeout: const Duration(minutes: 5),
    );
    final cleaned = text.replaceAll(RegExp(r'\*\*|^#+\s*', multiLine: true), '').trim();
    return cleaned.length > 20000 ? cleaned.substring(0, 20000) : cleaned;
  }
}

String _base64EncodeBytes(Uint8List bytes) => base64Encode(bytes);

String _buildOverviewUserPrompt(({Map<String, dynamic> project, List<Map<String, dynamic>> payload}) args) {
  final payload = List<Map<String, dynamic>>.of(args.payload);
  var analysesJson = jsonEncode(payload);
  // Keep the request comfortably inside the context window.
  while (analysesJson.length > 400000 && payload.length > 1) {
    payload.removeAt(0);
    analysesJson = jsonEncode(payload);
  }
  return AiPrompts.overviewUser(projectJson: jsonEncode(args.project), analysesJson: analysesJson);
}
