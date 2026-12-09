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
    this.hasEnvironmentKey = false,
    this.geminiKeySet = false,
    this.loaded = false,
    this.models = const [],
    this.modelsFromProvider = false,
    this.loadingModels = false,
    this.modelsError,
  });

  final AiSettings settings;
  final ActiveAiKey activeKey;
  final bool hasEnvironmentKey;

  /// A Gemini key is stored; audio transcription needs it whatever the provider.
  final bool geminiKeySet;
  final bool loaded;

  /// Model ids offered in the pickers (empty until a key loads live models).
  final List<AiModelInfo> models;

  /// True when [models] came from the provider, false when empty / error.
  final bool modelsFromProvider;
  final bool loadingModels;
  final String? modelsError;

  bool get hasUserKey => activeKey.source == AiKeySource.user;

  AiSettingsState copyWith({
    AiSettings? settings,
    ActiveAiKey? activeKey,
    bool? hasEnvironmentKey,
    bool? geminiKeySet,
    bool? loaded,
    List<AiModelInfo>? models,
    bool? modelsFromProvider,
    bool? loadingModels,
    String? Function()? modelsError,
  }) =>
      AiSettingsState(
        settings: settings ?? this.settings,
        activeKey: activeKey ?? this.activeKey,
        hasEnvironmentKey: hasEnvironmentKey ?? this.hasEnvironmentKey,
        geminiKeySet: geminiKeySet ?? this.geminiKeySet,
        loaded: loaded ?? this.loaded,
        models: models ?? this.models,
        modelsFromProvider: modelsFromProvider ?? this.modelsFromProvider,
        loadingModels: loadingModels ?? this.loadingModels,
        modelsError: modelsError != null ? modelsError() : this.modelsError,
      );

  @override
  List<Object?> get props =>
      [settings, activeKey, hasEnvironmentKey, geminiKeySet, loaded, models, modelsFromProvider, loadingModels, modelsError];
}

/// Settings → AI management.
class AiSettingsCubit extends Cubit<AiSettingsState> {
  AiSettingsCubit(this._repository, this._service) : super(const AiSettingsState()) {
    load();
  }

  final AiSettingsRepository _repository;
  final AiService _service;

  Future<void> load() async {
    final settings = _repository.loadSettings();
    final key = await _repository.activeKey(settings.provider);
    final gemini = await _repository.activeKey(AiProvider.gemini);
    if (isClosed) return;
    emit(state.copyWith(
      settings: settings,
      activeKey: key,
      geminiKeySet: gemini.isConfigured,
      hasEnvironmentKey: _repository.environmentKey(settings.provider).isNotEmpty,
      loaded: true,
    ));
    await refreshModels();
  }

  Future<void> refreshModels() async {
    final provider = state.settings.provider;
    if (provider == AiProvider.custom && state.settings.customBaseUrl.trim().isEmpty) {
      emit(state.copyWith(
        models: const [],
        modelsFromProvider: false,
        loadingModels: false,
        modelsError: () => 'Enter a Base URL to load models from your custom provider.',
      ));
      return;
    }
    if (!state.activeKey.isConfigured) {
      emit(state.copyWith(
        models: const [],
        modelsFromProvider: false,
        loadingModels: false,
        modelsError: () => 'Add an API key to load models for this provider.',
      ));
      return;
    }
    emit(state.copyWith(loadingModels: true, modelsError: () => null));
    try {
      final models = AiService.usableModels(
        await _service.listModels(provider: provider),
        provider: provider,
      );
      if (isClosed) return;
      await _alignSelectedModels(models, provider);
      if (isClosed) return;
      emit(state.copyWith(
        models: models,
        modelsFromProvider: models.isNotEmpty,
        loadingModels: false,
        modelsError: () => models.isEmpty ? 'No usable models for this key.' : null,
      ));
    } catch (e) {
      if (isClosed) return;
      emit(state.copyWith(
        models: const [],
        modelsFromProvider: false,
        loadingModels: false,
        modelsError: () => describeError(e),
      ));
    }
  }

  /// If saved model ids are not in the live list, switch to one that is.
  Future<void> _alignSelectedModels(List<AiModelInfo> models, AiProvider provider) async {
    if (models.isEmpty) return;
    final s = state.settings;
    final analysis = AiService.pickModelId(models, provider, preferred: s.analysisModel);
    final transcription = provider.supportsAudioTranscription
        ? AiService.pickModelId(models, provider, preferred: s.transcriptionModel)
        : s.transcriptionModel;
    if (analysis == s.analysisModel && transcription == s.transcriptionModel) return;
    final next = s.copyWith(analysisModel: analysis, transcriptionModel: transcription);
    await _repository.saveSettings(next);
    emit(state.copyWith(settings: next));
  }

  Future<void> _save(AiSettings settings) async {
    await _repository.saveSettings(settings);
    emit(state.copyWith(settings: settings));
  }

  Future<void> setProvider(AiProvider provider) async {
    // Clear model picks until this provider's key loads live models.
    final next = state.settings.copyWith(
      provider: provider,
      analysisModel: '',
      transcriptionModel: provider.supportsAudioTranscription ? '' : state.settings.transcriptionModel,
    );
    await _repository.saveSettings(next);
    await load();
  }

  Future<void> setCustomBaseUrl(String url) async {
    await _save(state.settings.copyWith(customBaseUrl: url.trim()));
    await refreshModels();
  }

  Future<void> setTranscriptionModel(String model) => _save(state.settings.copyWith(transcriptionModel: model));

  Future<void> setAnalysisModel(String model) => _save(state.settings.copyWith(analysisModel: model));

  /// List models for [key] first, verify with a model from that list, then store the key.
  Future<String> saveUserKey(String key) async {
    final trimmed = key.trim();
    if (trimmed.isEmpty) throw const AppException('Enter an API key.');
    if (state.settings.provider == AiProvider.custom && state.settings.customBaseUrl.trim().isEmpty) {
      throw const AppException('Enter a Base URL for the custom provider first.');
    }
    // Do not pass a pre-selected model — testConnection picks from the live list.
    final result = await _service.testConnection(apiKey: trimmed);
    await _repository.saveUserKey(state.settings.provider, trimmed);

    final provider = state.settings.provider;
    final next = state.settings.copyWith(
      analysisModel: result.modelId,
      transcriptionModel: provider.supportsAudioTranscription ? result.modelId : state.settings.transcriptionModel,
    );
    await _repository.saveSettings(next);
    if (isClosed) return result.message;
    emit(state.copyWith(
      settings: next,
      activeKey: ActiveAiKey(key: trimmed, source: AiKeySource.user),
      models: result.models,
      modelsFromProvider: result.models.isNotEmpty,
      modelsError: () => null,
    ));
    return result.message;
  }

  /// Stores a Gemini key for audio transcription while another provider is
  /// selected. The key is checked against Gemini's model list first.
  Future<String> saveGeminiKey(String key) async {
    final trimmed = key.trim();
    if (trimmed.isEmpty) throw const AppException('Enter an API key.');
    final models = await _service.listModels(apiKey: trimmed, provider: AiProvider.gemini);
    if (models.isEmpty) throw const AppException('No models were returned for this Gemini key. Check the key.');
    await _repository.saveUserKey(AiProvider.gemini, trimmed);
    if (!isClosed) emit(state.copyWith(geminiKeySet: true));
    return 'Gemini key verified (${models.length} models).';
  }

  Future<void> removeUserKey() async {
    await _repository.removeUserKey(state.settings.provider);
    final cleared = state.settings.copyWith(analysisModel: '', transcriptionModel: state.settings.provider.supportsAudioTranscription ? '' : state.settings.transcriptionModel);
    await _repository.saveSettings(cleared);
    await load();
  }

  Future<String> testConnection() async {
    final result = await _service.testConnection();
    if (!isClosed && result.models.isNotEmpty) {
      await _alignSelectedModels(result.models, state.settings.provider);
      emit(state.copyWith(models: result.models, modelsFromProvider: true, modelsError: () => null));
    }
    return result.message;
  }
}
