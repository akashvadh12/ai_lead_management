import 'package:equatable/equatable.dart';

/// AI providers the app can talk to.
enum AiProvider {
  openai(
    'openai',
    'OpenAI',
    defaultModel: 'gpt-4o-mini',
    defaultBaseUrl: 'https://api.openai.com/v1',
    keyHelpUrl: 'https://platform.openai.com/api-keys',
    fallbackModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'o3-mini'],
  ),
  gemini(
    'gemini',
    'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    defaultBaseUrl: '',
    keyHelpUrl: 'https://aistudio.google.com/apikey',
    fallbackModels: [
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-2.5-flash-lite',
      'gemini-flash-latest',
      'gemini-pro-latest',
    ],
  ),
  anthropic(
    'anthropic',
    'Anthropic (Claude)',
    defaultModel: 'claude-sonnet-4-20250514',
    defaultBaseUrl: 'https://api.anthropic.com',
    keyHelpUrl: 'https://console.anthropic.com/settings/keys',
    fallbackModels: [
      'claude-sonnet-4-20250514',
      'claude-3-5-haiku-latest',
      'claude-3-5-sonnet-latest',
      'claude-3-opus-latest',
    ],
  ),
  groq(
    'groq',
    'Groq',
    defaultModel: 'llama-3.3-70b-versatile',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    keyHelpUrl: 'https://console.groq.com/keys',
    fallbackModels: [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'openai/gpt-oss-20b',
      'qwen/qwen3-32b',
    ],
  ),
  grok(
    'grok',
    'Grok (xAI)',
    defaultModel: 'grok-2-latest',
    defaultBaseUrl: 'https://api.x.ai/v1',
    keyHelpUrl: 'https://console.x.ai/',
    fallbackModels: ['grok-2-latest', 'grok-2', 'grok-beta'],
  ),
  custom(
    'custom',
    'Custom (OpenAI-compatible)',
    defaultModel: 'gpt-4o-mini',
    defaultBaseUrl: '',
    keyHelpUrl: '',
    fallbackModels: ['gpt-4o-mini', 'llama3.2', 'qwen2.5'],
  );

  const AiProvider(
    this.key,
    this.label, {
    required this.defaultModel,
    required this.defaultBaseUrl,
    required this.keyHelpUrl,
    required this.fallbackModels,
  });

  final String key;
  final String label;
  final String defaultModel;
  final String defaultBaseUrl;
  final String keyHelpUrl;
  final List<String> fallbackModels;

  /// OpenAI-compatible chat/completions HTTP API.
  bool get usesOpenAiCompat => this == openai || this == groq || this == grok || this == custom;

  /// Gemini multimodal transcription (speaker labels, voice analysis, model picker).
  bool get supportsAudioTranscription => this == gemini;

  /// Speech-to-text model on the OpenAI-compatible `/audio/transcriptions`
  /// endpoint, or null when the provider has no audio API (Anthropic, Grok).
  String? get speechToTextModel => switch (this) {
        openai || custom => 'whisper-1',
        groq => 'whisper-large-v3-turbo',
        _ => null,
      };

  /// This provider's own key can transcribe audio (Gemini, or a Whisper endpoint).
  bool get canTranscribeAudio => supportsAudioTranscription || speechToTextModel != null;

  static AiProvider fromKey(String? key) =>
      AiProvider.values.firstWhere((p) => p.key == key, orElse: () => AiProvider.gemini);
}

/// Where the API key in use comes from.
enum AiKeySource {
  /// Added by the user in Settings → AI management (stored on this device).
  user('Your API key'),

  /// Default key compiled in from `.env` (`--dart-define-from-file=.env`).
  environment('App default key (.env)'),

  /// No key configured.
  none('No API key');

  const AiKeySource(this.label);
  final String label;
}

/// The key the AI layer will use, after applying precedence (user > env).
/// After Phase 6, clients usually only hold a server-provided [maskedOverride]
/// (plaintext stays server-side).
class ActiveAiKey extends Equatable {
  const ActiveAiKey({required this.key, required this.source, this.maskedOverride});

  const ActiveAiKey.none()
      : key = '',
        source = AiKeySource.none,
        maskedOverride = null;

  const ActiveAiKey.configuredMasked({required String masked, required this.source})
      : key = '',
        maskedOverride = masked;

  final String key;
  final AiKeySource source;

  /// Server-masked display string when plaintext is not available on device.
  final String? maskedOverride;

  bool get isConfigured => key.isNotEmpty || (maskedOverride != null && maskedOverride!.isNotEmpty);

  /// e.g. `AQ.A…WsRw`. Never show the raw key in UI or logs.
  String get masked => (maskedOverride != null && maskedOverride!.isNotEmpty) ? maskedOverride! : maskApiKey(key);

  @override
  List<Object?> get props => [key, source, maskedOverride];
}

/// Masks an API key for display: first 4 and last 4 characters only.
String maskApiKey(String key) {
  final k = key.trim();
  if (k.isEmpty) return '';
  if (k.length <= 10) return '•' * k.length;
  return '${k.substring(0, 4)}••••••${k.substring(k.length - 4)}';
}

/// Device-local AI preferences (no secrets).
class AiSettings extends Equatable {
  const AiSettings({
    this.provider = AiProvider.gemini,
    this.transcriptionModel = '',
    this.analysisModel = '',
    this.customBaseUrl = '',
    this.speechModel = '',
  });

  /// Stable Gemini multimodal default (STT always Gemini).
  static const String defaultModel = 'gemini-2.5-flash';

  /// Shown when the models list cannot be fetched (Gemini-oriented legacy alias).
  static List<String> get fallbackModels => AiProvider.gemini.fallbackModels;

  final AiProvider provider;
  final String transcriptionModel;
  final String analysisModel;

  /// Required when [provider] is [AiProvider.custom] (OpenAI-compatible base).
  final String customBaseUrl;

  /// Speech-to-text model for Whisper-style providers; empty uses the provider default.
  final String speechModel;

  /// The speech-to-text model that will actually be sent.
  String get effectiveSpeechModel =>
      speechModel.trim().isNotEmpty ? speechModel.trim() : (provider.speechToTextModel ?? '');

  AiSettings copyWith({
    AiProvider? provider,
    String? transcriptionModel,
    String? analysisModel,
    String? customBaseUrl,
    String? speechModel,
  }) =>
      AiSettings(
        provider: provider ?? this.provider,
        transcriptionModel: transcriptionModel ?? this.transcriptionModel,
        analysisModel: analysisModel ?? this.analysisModel,
        customBaseUrl: customBaseUrl ?? this.customBaseUrl,
        speechModel: speechModel ?? this.speechModel,
      );

  @override
  List<Object?> get props => [provider, transcriptionModel, analysisModel, customBaseUrl, speechModel];
}

/// Outcome of the quick check of one model (tiny analysis + silent-audio call).
class ModelTestResult extends Equatable {
  const ModelTestResult({
    required this.model,
    this.analysisTried = true,
    this.analysisMs,
    this.analysisError,
    this.speechTried = false,
    this.speechMs,
    this.speechError,
  });

  final String model;

  /// False when this model is speech-only (shown as "–" in the analysis column).
  final bool analysisTried;

  /// Milliseconds for a tiny analysis call; null when it failed.
  final int? analysisMs;
  final String? analysisError;

  /// False when this model is not a speech model (shown as "–").
  final bool speechTried;
  final int? speechMs;
  final String? speechError;

  bool get analysisOk => analysisMs != null;
  bool get speechOk => speechMs != null;

  @override
  List<Object?> get props => [model, analysisTried, analysisMs, analysisError, speechTried, speechMs, speechError];
}

/// A model offered by the provider's list-models endpoint.
class AiModelInfo extends Equatable {
  const AiModelInfo({required this.id, required this.displayName, this.description = '', this.inputTokenLimit});

  /// Model id without the `models/` prefix, e.g. `gemini-2.5-flash`.
  final String id;
  final String displayName;
  final String description;
  final int? inputTokenLimit;

  @override
  List<Object?> get props => [id, displayName, description, inputTokenLimit];
}
