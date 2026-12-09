import 'dart:convert';
import 'dart:typed_data';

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

/// Provider-independent AI operations used by the app. Resolves the active
/// provider, key (user key > `.env` default) and models from
/// [AiSettingsRepository] on every call, so Settings changes apply at once.
class AiService {
  AiService({
    required this._settings,
    GeminiClient? gemini,
    OpenAiCompatClient? openAiCompat,
    AnthropicClient? anthropic,
  })  : _gemini = gemini ?? GeminiClient(),
        _compat = openAiCompat ?? OpenAiCompatClient(),
        _anthropic = anthropic ?? AnthropicClient();

  final AiSettingsRepository _settings;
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
    const excluded = ['embed', 'whisper', 'tts', 'dall-e', 'moderation', 'realtime'];
    final list = models.where((m) => !excluded.any((e) => m.id.toLowerCase().contains(e))).toList()
      ..sort((a, b) => a.id.compareTo(b.id));
    return list;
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
      final res = await _anthropic.createMessage(
        apiKey: key.key,
        model: model,
        system: sys.isEmpty ? null : sys,
        user: user,
        temperature: temperature,
        maxTokens: maxOutputTokens ?? 8192,
        timeout: timeout,
      );
      return res.text;
    }

    final baseUrl = _settings.resolvedBaseUrl(settings);
    final sys = [
      if (system != null && system.isNotEmpty) system,
      if (responseSchema != null && !jsonObject) _jsonHint(responseSchema),
    ].join('\n\n');
    final res = await _compat.chatCompletions(
      apiKey: key.key,
      baseUrl: baseUrl,
      model: model,
      system: sys.isEmpty ? null : sys,
      user: user,
      jsonObject: jsonObject || responseSchema != null,
      temperature: temperature,
      maxTokens: maxOutputTokens,
      timeout: timeout,
    );
    return res.text;
  }

  /// Lists models with [apiKey], or with the active key when omitted.
  Future<List<AiModelInfo>> listModels({String? apiKey, AiProvider? provider}) async {
    final settings = _settings.loadSettings();
    final p = provider ?? settings.provider;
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
  Future<void> _pingModel({
    required AiSettings settings,
    required ActiveAiKey key,
    required String model,
  }) async {
    final provider = settings.provider;
    if (provider == AiProvider.gemini) {
      await _gemini.generateContent(
        apiKey: key.key,
        model: model,
        parts: [
          {'text': AiPrompts.pingUser},
        ],
        maxOutputTokens: 64,
        timeout: const Duration(seconds: 60),
      );
      return;
    }
    if (provider == AiProvider.anthropic) {
      await _anthropic.createMessage(
        apiKey: key.key,
        model: model,
        user: AiPrompts.pingUser,
        maxTokens: 64,
        timeout: const Duration(seconds: 60),
      );
      return;
    }
    await _compat.chatCompletions(
      apiKey: key.key,
      baseUrl: _settings.resolvedBaseUrl(settings),
      model: model,
      user: AiPrompts.pingUser,
      maxTokens: 64,
      timeout: const Duration(seconds: 60),
    );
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
    final resolved = apiKey == null ? await _resolve() : null;
    final key = ActiveAiKey(key: apiKey ?? resolved!.key.key, source: resolved?.key.source ?? AiKeySource.user);
    if (settings.provider == AiProvider.custom && settings.customBaseUrl.trim().isEmpty) {
      throw const AiException(AiErrorKind.badRequest, 'Enter a Base URL for the custom provider first.');
    }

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
        audioPart = {
          'inlineData': {'mimeType': audio.mimeType, 'data': base64Encode(audio.bytes)},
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
        final transcript = Transcript.fromMap(decodeModelJson(res.text));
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
      model: settings.provider.speechToTextModel!,
      bytes: audio.bytes,
      fileName: audio.fileName,
    );
    lastTranscriptionModel = settings.provider.speechToTextModel;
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
        final text = await _completeText(
          settings: r.settings,
          key: r.key,
          model: model,
          system: AiPrompts.transcriptRewriteSystem(language),
          user: jsonEncode([
            for (var i = 0; i < chunk.length; i++) {'i': i, 'text': chunk[i].text},
          ]),
          jsonObject: true,
          temperature: 0,
          maxOutputTokens: 16384,
          timeout: const Duration(minutes: 5),
          onUsed: (m) => lastAnalysisModel = m,
        );
        final byIndex = <int, String>{};
        for (final e in readMapList(decodeModelJson(text)['segments'])) {
          final i = (e['i'] as num?)?.toInt();
          final t = readString(e['text']);
          if (i != null && t.isNotEmpty) byIndex[i] = t;
        }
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

  /// Extracts meeting intelligence (spec §10) from a transcript.
  Future<MeetingAnalysis> analyzeTranscript(
    Transcript transcript, {
    MeetingLanguage language = MeetingLanguage.auto,
    ProjectAiContext context = const ProjectAiContext(),
  }) async {
    if (transcript.isEmpty) {
      throw const AiException(AiErrorKind.badRequest, 'The transcript is empty.');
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
    final analysis = MeetingAnalysis.fromMap(decodeModelJson(text));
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
    final r = await _resolve();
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
    var analysesJson = jsonEncode(payload);
    // Keep the request comfortably inside the context window.
    while (analysesJson.length > 400000 && payload.length > 1) {
      payload.removeAt(0);
      analysesJson = jsonEncode(payload);
    }
    final overviewModel = r.settings.analysisModel.trim().isEmpty
        ? r.settings.provider.defaultModel
        : r.settings.analysisModel;
    final text = await _completeText(
      settings: r.settings,
      key: r.key,
      model: overviewModel,
      system: AiPrompts.overviewSystem,
      user: AiPrompts.overviewUser(projectJson: jsonEncode(project), analysesJson: analysesJson),
      temperature: 0.2,
      maxOutputTokens: 16384,
      timeout: const Duration(minutes: 5),
    );
    final cleaned = text.replaceAll(RegExp(r'\*\*|^#+\s*', multiLine: true), '').trim();
    return cleaned.length > 20000 ? cleaned.substring(0, 20000) : cleaned;
  }
}
