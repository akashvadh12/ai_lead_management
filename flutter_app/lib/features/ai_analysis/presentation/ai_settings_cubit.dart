import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/errors/app_exception.dart';
import '../data/ai_service.dart';
import '../data/ai_settings_repository.dart';
import '../domain/ai_settings.dart';

class AiSettingsState extends Equatable {
  const AiSettingsState({
    this.settings = const AiSettings(),
    this.activeKey = const ActiveAiKey.none(),
    this.loaded = false,
    this.models = const [],
    this.loadingModels = false,
    this.modelsError,
    this.testingModels = false,
    this.autoSelectedAnalysis = false,
    this.autoSelectedSpeech = false,
    this.modelTests = const [],
    this.geminiSpeechTests = const [],
  });

  final AiSettings settings;
  final ActiveAiKey activeKey;
  final bool loaded;
  final List<AiModelInfo> models;
  final bool loadingModels;
  final String? modelsError;
  final bool testingModels;
  final bool autoSelectedAnalysis;
  final bool autoSelectedSpeech;
  final List<ModelTestResult> modelTests;
  final List<ModelTestResult> geminiSpeechTests;

  bool get hasUserKey => activeKey.isConfigured;
  bool get geminiKeySet => activeKey.isConfigured;
  bool get hasEnvironmentKey => false;
  bool get modelsFromProvider => models.isNotEmpty;
  List<AiModelInfo> get speechModels => models.where((m) => m.id.contains('transcribe')).toList();
  List<AiModelInfo> get geminiModels => models;
  List<AiModelInfo> get availableAnalysisModels => models.where((m) => m.id.contains('flash')).toList();
  List<AiModelInfo> get availableSpeechModels => speechModels;

  AiSettingsState copyWith({
    AiSettings? settings,
    ActiveAiKey? activeKey,
    bool? loaded,
    List<AiModelInfo>? models,
    List<AiModelInfo>? speechModels,
    List<AiModelInfo>? geminiModels,
    bool? loadingModels,
    String? Function()? modelsError,
    bool? testingModels,
    bool? autoSelectedAnalysis,
    bool? autoSelectedSpeech,
    List<ModelTestResult>? modelTests,
    List<ModelTestResult>? geminiSpeechTests,
    bool? hasEnvironmentKey,
    bool? geminiKeySet,
    bool? modelsFromProvider,
  }) =>
      AiSettingsState(
        settings: settings ?? this.settings,
        activeKey: activeKey ?? this.activeKey,
        loaded: loaded ?? this.loaded,
        models: models ?? this.models,
        loadingModels: loadingModels ?? this.loadingModels,
        modelsError: modelsError != null ? modelsError() : this.modelsError,
        testingModels: testingModels ?? this.testingModels,
        autoSelectedAnalysis: autoSelectedAnalysis ?? this.autoSelectedAnalysis,
        autoSelectedSpeech: autoSelectedSpeech ?? this.autoSelectedSpeech,
        modelTests: modelTests ?? this.modelTests,
        geminiSpeechTests: geminiSpeechTests ?? this.geminiSpeechTests,
      );

  @override
  List<Object?> get props => [settings, activeKey, loaded, models, loadingModels, modelsError, testingModels, autoSelectedAnalysis, autoSelectedSpeech, modelTests, geminiSpeechTests];
}

class AiSettingsCubit extends Cubit<AiSettingsState> {
  AiSettingsCubit(this._repository, this._service) : super(const AiSettingsState()) { load(); }

  final AiSettingsRepository _repository;
  final AiService _service;
  Future<void>? get pendingModelCheck => Future<void>.value();

  Future<void> load() async {
    ActiveAiKey key;
    try {
      key = await _repository.activeKey(AiProvider.gemini, forceRefresh: true);
    } catch (_) {
      key = const ActiveAiKey.none();
    }
    final settings = _repository.loadSettings();
    if (isClosed) return;
    emit(state.copyWith(settings: settings, activeKey: key, loaded: true));
    await refreshModels();
  }

  Future<void> refreshModels({bool align = false}) async {
    if (!state.activeKey.isConfigured) {
      emit(state.copyWith(models: const [], loadingModels: false, modelsError: () => 'Add a Gemini API key to load models.'));
      return;
    }
    emit(state.copyWith(loadingModels: true, modelsError: () => null));
    try {
      final models = AiService.usableModels(await _service.listModels());
      if (isClosed) return;
      emit(state.copyWith(models: models, loadingModels: false, modelsError: () => models.isEmpty ? 'No Gemini models are available.' : null));
    } catch (error) {
      if (!isClosed) emit(state.copyWith(models: const [], loadingModels: false, modelsError: () => error.toString()));
    }
  }

  Future<void> _save(AiSettings settings) async {
    await _repository.saveSettings(settings);
    if (!isClosed) emit(state.copyWith(settings: settings));
  }

  Future<void> setTranscriptionModel(String model) => _save(state.settings.copyWith(transcriptionModel: model));
  Future<void> setAnalysisModel(String model) => _save(state.settings.copyWith(analysisModel: model));
  Future<void> setProvider(AiProvider _) async {}
  Future<void> setCustomBaseUrl(String _) async {}
  Future<void> setSpeechModel(String _) async {}
  void startBackgroundModelCheck() {}

  Future<String> saveUserKey(String key) => saveGeminiKey(key);

  Future<String> saveGeminiKey(String key) async {
    final value = key.trim();
    if (value.isEmpty) throw const AppException('Enter a Gemini API key.');
    final result = await _service.testConnection(apiKey: value);
    await _repository.saveUserKey(AiProvider.gemini, value);
    final next = state.settings.copyWith(
      analysisModel: result.modelId.isEmpty ? state.settings.analysisModel : result.modelId,
    );
    await _repository.saveSettings(next);
    await load();
    return 'Gemini API key saved securely. ${result.message}';
  }

  Future<void> removeUserKey() async {
    await _repository.removeUserKey(AiProvider.gemini);
    if (!isClosed) emit(state.copyWith(activeKey: const ActiveAiKey.none(), models: const []));
  }

  Future<String> testConnection() async => (await _service.testConnection()).message;
  Future<String> testAllModels() => testConnection();
}
