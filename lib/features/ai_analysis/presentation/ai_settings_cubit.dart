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
    this.loaded = false,
    this.models = const [],
    this.modelsFromProvider = false,
    this.loadingModels = false,
    this.modelsError,
  });

  final AiSettings settings;
  final ActiveAiKey activeKey;
  final bool hasEnvironmentKey;
  final bool loaded;

  /// Model ids offered in the pickers.
  final List<AiModelInfo> models;

  /// True when [models] came from the provider, false for the fallback list.
  final bool modelsFromProvider;
  final bool loadingModels;
  final String? modelsError;

  bool get hasUserKey => activeKey.source == AiKeySource.user;

  AiSettingsState copyWith({
    AiSettings? settings,
    ActiveAiKey? activeKey,
    bool? hasEnvironmentKey,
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
        loaded: loaded ?? this.loaded,
        models: models ?? this.models,
        modelsFromProvider: modelsFromProvider ?? this.modelsFromProvider,
        loadingModels: loadingModels ?? this.loadingModels,
        modelsError: modelsError != null ? modelsError() : this.modelsError,
      );

  @override
  List<Object?> get props =>
      [settings, activeKey, hasEnvironmentKey, loaded, models, modelsFromProvider, loadingModels, modelsError];
}

/// Settings → AI management.
class AiSettingsCubit extends Cubit<AiSettingsState> {
  AiSettingsCubit(this._repository, this._service) : super(const AiSettingsState()) {
    load();
  }

  final AiSettingsRepository _repository;
  final AiService _service;

  static List<AiModelInfo> get _fallback =>
      [for (final id in AiSettings.fallbackModels) AiModelInfo(id: id, displayName: id)];

  Future<void> load() async {
    final settings = _repository.loadSettings();
    final key = await _repository.activeKey(settings.provider);
    if (isClosed) return;
    emit(state.copyWith(
      settings: settings,
      activeKey: key,
      hasEnvironmentKey: _repository.environmentKey(settings.provider).isNotEmpty,
      loaded: true,
      models: state.models.isEmpty ? _fallback : state.models,
    ));
    await refreshModels();
  }

  Future<void> refreshModels() async {
    if (!state.activeKey.isConfigured) {
      emit(state.copyWith(
        models: _fallback,
        modelsFromProvider: false,
        modelsError: () => 'Add an API key to load the models available to you.',
      ));
      return;
    }
    emit(state.copyWith(loadingModels: true, modelsError: () => null));
    try {
      final models = AiService.usableModels(await _service.listModels());
      if (isClosed) return;
      emit(state.copyWith(
        models: models.isEmpty ? _fallback : models,
        modelsFromProvider: models.isNotEmpty,
        loadingModels: false,
      ));
    } catch (e) {
      if (isClosed) return;
      emit(state.copyWith(
        models: _fallback,
        modelsFromProvider: false,
        loadingModels: false,
        modelsError: () => describeError(e),
      ));
    }
  }

  Future<void> _save(AiSettings settings) async {
    await _repository.saveSettings(settings);
    emit(state.copyWith(settings: settings));
  }

  Future<void> setProvider(AiProvider provider) async {
    await _repository.saveSettings(state.settings.copyWith(provider: provider));
    await load();
  }

  Future<void> setTranscriptionModel(String model) => _save(state.settings.copyWith(transcriptionModel: model));

  Future<void> setAnalysisModel(String model) => _save(state.settings.copyWith(analysisModel: model));

  /// Verifies [key] with the provider, then stores it on this device.
  Future<String> saveUserKey(String key) async {
    final trimmed = key.trim();
    if (trimmed.isEmpty) throw const AppException('Enter an API key.');
    final message = await _service.testConnection(apiKey: trimmed, model: state.settings.analysisModel);
    await _repository.saveUserKey(state.settings.provider, trimmed);
    await load();
    return message;
  }

  Future<void> removeUserKey() async {
    await _repository.removeUserKey(state.settings.provider);
    await load();
  }

  Future<String> testConnection() => _service.testConnection();
}
