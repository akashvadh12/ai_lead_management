import 'dart:convert';
import 'dart:typed_data';

import '../domain/ai_analysis_record.dart';
import '../domain/ai_exception.dart';
import '../domain/ai_settings.dart';
import '../domain/meeting_analysis.dart';
import '../domain/transcript.dart';
import 'ai_prompts.dart';
import 'ai_settings_repository.dart';
import 'gemini_client.dart';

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
  AiService({required this._settings, GeminiClient? gemini}) : _gemini = gemini ?? GeminiClient();

  final AiSettingsRepository _settings;
  final GeminiClient _gemini;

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

  /// Tried in order when the selected model is overloaded (HTTP 503).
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

  /// Models from the provider that are useful for transcription/analysis
  /// (drops image, TTS, embedding and similar special-purpose models).
  static List<AiModelInfo> usableModels(List<AiModelInfo> models) {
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

  Future<({AiSettings settings, ActiveAiKey key})> _resolve() async {
    final settings = _settings.loadSettings();
    final key = await _settings.activeKey(settings.provider);
    if (!key.isConfigured) {
      throw const AiException(
        AiErrorKind.missingKey,
        'No AI API key is configured. Add your key in Settings → AI management, or add GEMINI_API_KEY to .env.',
      );
    }
    return (settings: settings, key: key);
  }

  /// Runs [call] with [model]; when the provider reports it as overloaded
  /// (after the client's own retries), tries [overloadFallbackModels].
  Future<GeminiResponse> _withFallback(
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

  /// Lists models with [apiKey], or with the active key when omitted.
  Future<List<AiModelInfo>> listModels({String? apiKey}) async {
    final key = apiKey ?? (await _resolve()).key.key;
    return _gemini.listModels(key);
  }

  /// Verifies a key (the active one when [apiKey] is null) by listing models
  /// and running a one-word prompt on [model]. Returns a short status line.
  Future<String> testConnection({String? apiKey, String? model}) async {
    final resolved = apiKey == null ? await _resolve() : null;
    final key = apiKey ?? resolved!.key.key;
    final modelId = model ?? resolved?.settings.analysisModel ?? AiSettings.defaultModel;
    final models = usableModels(await _gemini.listModels(key));
    try {
      await _gemini.generateContent(
        apiKey: key,
        model: modelId,
        parts: [
          {'text': AiPrompts.pingUser},
        ],
        maxOutputTokens: 1024,
        timeout: const Duration(seconds: 60),
      );
    } on AiException catch (e) {
      // Thinking models may use the whole small budget; the call still worked.
      if (e.kind != AiErrorKind.responseTooLong) rethrow;
    }
    return 'Connected. $modelId responded; ${models.length} models available.';
  }

  /// Transcribes [audio] with timestamps and speaker labels, plus voice cues.
  Future<Transcript> transcribeAudio(
    AudioInput audio, {
    MeetingLanguage language = MeetingLanguage.auto,
    void Function(AiProgress progress)? onProgress,
  }) async {
    final r = await _resolve();
    final key = r.key.key;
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
          apiKey: key,
          bytes: audio.bytes,
          mimeType: audio.mimeType,
          displayName: audio.fileName,
        );
        onProgress?.call(AiProgress.processing);
        uploaded = await _gemini.waitUntilActive(key, uploaded);
        audioPart = {
          'fileData': {
            'mimeType': uploaded.mimeType.isEmpty ? audio.mimeType : uploaded.mimeType,
            'fileUri': uploaded.uri,
          },
        };
      }
      onProgress?.call(AiProgress.transcribing);
      final res = await _withFallback(
        r.settings.transcriptionModel,
        (model) => _gemini.generateContent(
          apiKey: key,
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
      return transcript;
    } finally {
      if (uploaded != null) await _gemini.deleteFile(key, uploaded.name);
    }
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
    final res = await _withFallback(
      r.settings.analysisModel,
      (model) => _gemini.generateContent(
        apiKey: r.key.key,
        model: model,
        systemInstruction: AiPrompts.analysisSystem,
        parts: [
          {
            'text': AiPrompts.analysisUser(
              transcript: transcript.toPromptText(),
              language: language,
              projectName: context.name,
              projectDescription: context.description,
              leadName: context.leadName,
              existingOverview: context.overview,
            ),
          },
        ],
        responseSchema: AiPrompts.analysisSchema,
        temperature: 0.2,
        maxOutputTokens: 32768,
        timeout: const Duration(minutes: 5),
      ),
      (m) => lastAnalysisModel = m,
    );
    final analysis = MeetingAnalysis.fromMap(decodeModelJson(res.text));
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
    final res = await _withFallback(
      r.settings.analysisModel,
      (model) => _gemini.generateContent(
        apiKey: r.key.key,
        model: model,
        systemInstruction: AiPrompts.overviewSystem,
        parts: [
          {'text': AiPrompts.overviewUser(projectJson: jsonEncode(project), analysesJson: analysesJson)},
        ],
        temperature: 0.2,
        maxOutputTokens: 16384,
        timeout: const Duration(minutes: 5),
      ),
      (_) {},
    );
    final text = res.text.replaceAll(RegExp(r'\*\*|^#+\s*', multiLine: true), '').trim();
    return text.length > 20000 ? text.substring(0, 20000) : text;
  }
}
