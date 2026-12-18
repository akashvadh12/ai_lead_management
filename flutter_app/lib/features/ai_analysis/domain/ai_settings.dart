import 'package:equatable/equatable.dart';

enum AiProvider {
  gemini(
    'gemini',
    'Google Gemini',
    defaultModel: 'gemini-3.8-flash',
    keyHelpUrl: 'https://aistudio.google.com/apikey',
    fallbackModels: ['gemini-3.5-transcribe', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'],
  );

  const AiProvider(this.key, this.label, {required this.defaultModel, required this.keyHelpUrl, required this.fallbackModels});

  final String key;
  final String label;
  final String defaultModel;
  final String keyHelpUrl;
  final List<String> fallbackModels;
  static AiProvider fromKey(String? _) => AiProvider.gemini;
}

enum AiKeySource {
  user('Saved securely on server'),
  none('No Gemini API key');

  const AiKeySource(this.label);
  final String label;
}

class ActiveAiKey extends Equatable {
  const ActiveAiKey({
    required this.key,
    required this.source,
    this.maskedOverride,
    this.maskedKeys = const [],
    this.manageableKeyCount = 0,
    this.organizationId,
  });

  const ActiveAiKey.none()
      : key = '',
        source = AiKeySource.none,
        maskedOverride = null,
        maskedKeys = const [],
        manageableKeyCount = 0,
        organizationId = null;

  ActiveAiKey.configuredMasked({
    required String masked,
    List<String>? maskedKeys,
    int? manageableKeyCount,
    this.organizationId,
    this.source = AiKeySource.user,
  })  : key = '',
        maskedOverride = masked,
        maskedKeys = maskedKeys != null && maskedKeys.isNotEmpty
            ? List<String>.unmodifiable(maskedKeys)
            : (masked.isNotEmpty ? [masked] : const []),
        manageableKeyCount = manageableKeyCount ??
            (maskedKeys != null && maskedKeys.isNotEmpty
                ? maskedKeys.length
                : (masked.isNotEmpty ? 1 : 0));

  final String key;
  final AiKeySource source;
  final String? maskedOverride;
  final List<String> maskedKeys;
  final int manageableKeyCount;
  final String? organizationId;

  bool get isConfigured =>
      maskedKeys.isNotEmpty || (maskedOverride != null && maskedOverride!.isNotEmpty);
  String get masked => maskedOverride ?? (maskedKeys.isNotEmpty ? maskedKeys.first : '');
  int get keyCount => maskedKeys.isNotEmpty ? maskedKeys.length : (isConfigured ? 1 : 0);

  @override
  List<Object?> get props => [key, source, maskedOverride, maskedKeys, manageableKeyCount, organizationId];
}

class AiSettings extends Equatable {
  const AiSettings({
    this.provider = AiProvider.gemini,
    this.transcriptionModel = 'gemini-3.5-transcribe',
    this.analysisModel = 'gemini-3.8-flash',
  });

  static const String defaultTranscriptionModel = 'gemini-3.5-transcribe';
  static const String defaultAnalysisModel = 'gemini-3.8-flash';
  static List<String> get fallbackModels => AiProvider.gemini.fallbackModels;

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
  final bool analysisTried;
  final int? analysisMs;
  final String? analysisError;
  final bool speechTried;
  final int? speechMs;
  final String? speechError;
  bool get analysisOk => analysisMs != null;
  bool get speechOk => speechMs != null;

  @override
  List<Object?> get props => [model, analysisTried, analysisMs, analysisError, speechTried, speechMs, speechError];
}

class AiModelInfo extends Equatable {
  const AiModelInfo({required this.id, required this.displayName, this.description = '', this.inputTokenLimit});
  final String id;
  final String displayName;
  final String description;
  final int? inputTokenLimit;

  @override
  List<Object?> get props => [id, displayName, description, inputTokenLimit];
}
