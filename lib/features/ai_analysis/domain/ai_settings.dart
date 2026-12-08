import 'package:equatable/equatable.dart';

/// AI providers the app can talk to. Only Gemini is implemented; the enum,
/// settings and service interfaces are shaped so another provider can be
/// added without touching the screens.
enum AiProvider {
  gemini('gemini', 'Google Gemini');

  const AiProvider(this.key, this.label);
  final String key;
  final String label;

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
class ActiveAiKey extends Equatable {
  const ActiveAiKey({required this.key, required this.source});

  const ActiveAiKey.none() : key = '', source = AiKeySource.none;

  final String key;
  final AiKeySource source;

  bool get isConfigured => key.isNotEmpty;

  /// e.g. `AQ.A…WsRw`. Never show the raw key in UI or logs.
  String get masked => maskApiKey(key);

  @override
  List<Object?> get props => [key, source];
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
    this.transcriptionModel = defaultModel,
    this.analysisModel = defaultModel,
  });

  /// Stable, multimodal (audio) and structured-output capable.
  static const String defaultModel = 'gemini-2.5-flash';

  /// Shown when the models list cannot be fetched.
  static const List<String> fallbackModels = [
    'gemini-2.5-flash',
    'gemini-2.5-pro',
    'gemini-2.5-flash-lite',
    'gemini-flash-latest',
    'gemini-pro-latest',
  ];

  final AiProvider provider;
  final String transcriptionModel;
  final String analysisModel;

  AiSettings copyWith({AiProvider? provider, String? transcriptionModel, String? analysisModel}) => AiSettings(
        provider: provider ?? this.provider,
        transcriptionModel: transcriptionModel ?? this.transcriptionModel,
        analysisModel: analysisModel ?? this.analysisModel,
      );

  @override
  List<Object?> get props => [provider, transcriptionModel, analysisModel];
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
