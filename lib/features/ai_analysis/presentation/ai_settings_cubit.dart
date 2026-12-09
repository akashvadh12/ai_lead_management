import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:flutter/foundation.dart';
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
    this.modelTests = const [],
    this.geminiSpeechTests = const [],
    this.testingModels = false,
    this.autoSelectedAnalysis = false,
    this.autoSelectedSpeech = false,
    this.loaded = false,
    this.models = const [],
    this.speechModels = const [],
    this.geminiModels = const [],
    this.modelsFromProvider = false,
    this.loadingModels = false,
    this.modelsError,
  });

  final AiSettings settings;
  final ActiveAiKey activeKey;
  final bool hasEnvironmentKey;

  /// A Gemini key is stored; audio transcription needs it whatever the provider.
  final bool geminiKeySet;

  /// Results of the last background model check (used for selection/filtering).
  final List<ModelTestResult> modelTests;

  /// Results of background Gemini speech check when using Anthropic/Grok.
  final List<ModelTestResult> geminiSpeechTests;
  final bool testingModels;
  final bool autoSelectedAnalysis;
  final bool autoSelectedSpeech;
  final bool loaded;

  /// All usable analysis/chat models returned by the provider.
  final List<AiModelInfo> models;

  /// All speech-to-text models for OpenAI-compat providers.
  final List<AiModelInfo> speechModels;

  /// Gemini models available when another provider borrows Gemini for audio transcription.
  final List<AiModelInfo> geminiModels;

  /// True when [models] came from the provider, false when empty / error.
  final bool modelsFromProvider;
  final bool loadingModels;
  final String? modelsError;

  bool get hasUserKey => activeKey.source == AiKeySource.user;

  /// Models available for analysis: filtered to verified working ones once
  /// background testing finishes (or all loaded models in the meantime).
  List<AiModelInfo> get availableAnalysisModels {
    if (modelTests.isEmpty) return models;
    final ok = {for (final r in modelTests) if (r.analysisOk) r.model};
    if (ok.isEmpty) return models;
    return [for (final m in models) if (ok.contains(m.id)) m];
  }

  /// Models available for transcription: filtered to verified working ones once
  /// background testing finishes (or all candidate speech models in the meantime).
  List<AiModelInfo> get availableSpeechModels {
    if (settings.provider.supportsAudioTranscription) {
      if (modelTests.isEmpty) return models;
      final ok = {for (final r in modelTests) if (r.speechOk) r.model};
      return ok.isEmpty ? models : [for (final m in models) if (ok.contains(m.id)) m];
    }
    if (settings.provider.speechToTextModel != null) {
      if (modelTests.isEmpty) return speechModels;
      final ok = {for (final r in modelTests) if (r.speechOk) r.model};
      return ok.isEmpty ? speechModels : [for (final m in speechModels) if (ok.contains(m.id)) m];
    }
    if (geminiKeySet) {
      if (geminiSpeechTests.isEmpty) return geminiModels;
      final ok = {for (final r in geminiSpeechTests) if (r.speechOk) r.model};
      return ok.isEmpty ? geminiModels : [for (final m in geminiModels) if (ok.contains(m.id)) m];
    }
    return const [];
  }

  AiSettingsState copyWith({
    AiSettings? settings,
    ActiveAiKey? activeKey,
    bool? hasEnvironmentKey,
    bool? geminiKeySet,
    List<ModelTestResult>? modelTests,
    List<ModelTestResult>? geminiSpeechTests,
    bool? testingModels,
    bool? autoSelectedAnalysis,
    bool? autoSelectedSpeech,
    bool? loaded,
    List<AiModelInfo>? models,
    List<AiModelInfo>? speechModels,
    List<AiModelInfo>? geminiModels,
    bool? modelsFromProvider,
    bool? loadingModels,
    String? Function()? modelsError,
  }) =>
      AiSettingsState(
        settings: settings ?? this.settings,
        activeKey: activeKey ?? this.activeKey,
        hasEnvironmentKey: hasEnvironmentKey ?? this.hasEnvironmentKey,
        geminiKeySet: geminiKeySet ?? this.geminiKeySet,
        modelTests: modelTests ?? this.modelTests,
        geminiSpeechTests: geminiSpeechTests ?? this.geminiSpeechTests,
        testingModels: testingModels ?? this.testingModels,
        autoSelectedAnalysis: autoSelectedAnalysis ?? this.autoSelectedAnalysis,
        autoSelectedSpeech: autoSelectedSpeech ?? this.autoSelectedSpeech,
        loaded: loaded ?? this.loaded,
        models: models ?? this.models,
        speechModels: speechModels ?? this.speechModels,
        geminiModels: geminiModels ?? this.geminiModels,
        modelsFromProvider: modelsFromProvider ?? this.modelsFromProvider,
        loadingModels: loadingModels ?? this.loadingModels,
        modelsError: modelsError != null ? modelsError() : this.modelsError,
      );

  @override
  List<Object?> get props => [
        settings,
        activeKey,
        hasEnvironmentKey,
        geminiKeySet,
        modelTests,
        geminiSpeechTests,
        testingModels,
        autoSelectedAnalysis,
        autoSelectedSpeech,
        loaded,
        models,
        speechModels,
        geminiModels,
        modelsFromProvider,
        loadingModels,
        modelsError,
      ];
}

/// Settings → AI management.
class AiSettingsCubit extends Cubit<AiSettingsState> {
  AiSettingsCubit(this._repository, this._service) : super(const AiSettingsState()) {
    load();
  }

  final AiSettingsRepository _repository;
  final AiService _service;

  int _checkGeneration = 0;
  Future<void>? _pendingModelCheck;
  bool _manualAnalysisOverride = false;
  bool _manualSpeechOverride = false;

  /// Exposed for tests to await the background model check after saving a key.
  @visibleForTesting
  Future<void>? get pendingModelCheck => _pendingModelCheck;

  @override
  Future<void> close() {
    _checkGeneration++;
    return super.close();
  }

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
    final provider = settings.provider;
    final needsAutoTest = key.isConfigured &&
        (settings.analysisModel.isEmpty ||
            (provider.canTranscribeAudio &&
                (provider.supportsAudioTranscription
                    ? settings.transcriptionModel.isEmpty
                    : settings.speechModel.isEmpty)));
    await refreshModels();
    if (isClosed) return;
    if (needsAutoTest && (state.models.isNotEmpty || state.speechModels.isNotEmpty)) {
      startBackgroundModelCheck();
    }
  }

  Future<void> refreshModels({bool align = true}) async {
    final provider = state.settings.provider;
    if (provider == AiProvider.custom && state.settings.customBaseUrl.trim().isEmpty) {
      emit(state.copyWith(
        models: const [],
        speechModels: const [],
        modelsFromProvider: false,
        loadingModels: false,
        modelsError: () => 'Enter a Base URL to load models from your custom provider.',
      ));
      return;
    }
    if (!state.activeKey.isConfigured) {
      emit(state.copyWith(
        models: const [],
        speechModels: const [],
        modelsFromProvider: false,
        loadingModels: false,
        modelsError: () => 'Add an API key to load models for this provider.',
      ));
      return;
    }
    emit(state.copyWith(loadingModels: true, modelsError: () => null));
    try {
      final raw = await _service.listModels(provider: provider);
      final models = AiService.usableModels(raw, provider: provider);
      final speechModels = AiService.speechModels(raw, provider: provider);
      var geminiModels = const <AiModelInfo>[];
      if (!provider.canTranscribeAudio && state.geminiKeySet) {
        final rawGemini = await _service.listModels(provider: AiProvider.gemini).catchError((_) => <AiModelInfo>[]);
        geminiModels = AiService.usableModels(rawGemini, provider: AiProvider.gemini);
      }
      if (isClosed) return;
      if (align) await _alignSelectedModels(models, provider);
      if (isClosed) return;
      emit(state.copyWith(
        models: models,
        speechModels: speechModels,
        geminiModels: geminiModels,
        modelsFromProvider: models.isNotEmpty || speechModels.isNotEmpty,
        loadingModels: false,
        modelsError: () => models.isEmpty && speechModels.isEmpty ? 'No usable models for this key.' : null,
      ));
    } catch (e) {
      if (isClosed) return;
      emit(state.copyWith(
        models: const [],
        speechModels: const [],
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
    if (!isClosed) emit(state.copyWith(settings: next));
  }

  Future<void> _save(AiSettings settings) async {
    await _repository.saveSettings(settings);
    if (!isClosed) emit(state.copyWith(settings: settings));
  }

  Future<void> setProvider(AiProvider provider) async {
    _checkGeneration++;
    _manualAnalysisOverride = false;
    _manualSpeechOverride = false;
    emit(state.copyWith(
      modelTests: const [],
      geminiSpeechTests: const [],
      testingModels: false,
      autoSelectedAnalysis: false,
      autoSelectedSpeech: false,
      models: const [],
      speechModels: const [],
      geminiModels: const [],
      modelsError: () => null,
    ));
    await _repository.setProvider(provider);
    await load();
  }

  Future<void> setCustomBaseUrl(String url) async {
    await _save(state.settings.copyWith(customBaseUrl: url.trim()));
    await refreshModels();
  }

  Future<void> setTranscriptionModel(String model) {
    _manualSpeechOverride = true;
    emit(state.copyWith(autoSelectedSpeech: false));
    return _save(state.settings.copyWith(transcriptionModel: model));
  }

  Future<void> setSpeechModel(String model) {
    _manualSpeechOverride = true;
    emit(state.copyWith(autoSelectedSpeech: false));
    return _save(state.settings.copyWith(speechModel: model));
  }

  Future<void> setAnalysisModel(String model) {
    _manualAnalysisOverride = true;
    emit(state.copyWith(autoSelectedAnalysis: false));
    return _save(state.settings.copyWith(analysisModel: model));
  }

  /// Launches a concurrent background check of all models for the active
  /// provider without blocking the UI. Auto-selects the fastest working models
  /// unless the user manually picks one while the check is running.
  void startBackgroundModelCheck() {
    final key = state.activeKey.key;
    if (key.isEmpty) return;
    if (state.models.isEmpty && state.speechModels.isEmpty) return;
    final gen = ++_checkGeneration;
    _manualAnalysisOverride = false;
    _manualSpeechOverride = false;
    emit(state.copyWith(testingModels: true));
    _pendingModelCheck = _runBackgroundModelCheck(
      gen: gen,
      provider: state.settings.provider,
      apiKey: key,
      models: state.models,
      speechModels: state.speechModels,
    );
    unawaited(_pendingModelCheck);
  }

  Future<void> _runBackgroundModelCheck({
    required int gen,
    required AiProvider provider,
    required String apiKey,
    required List<AiModelInfo> models,
    required List<AiModelInfo> speechModels,
  }) async {
    try {
      final results = await _service.testModels(
        provider: provider,
        apiKey: apiKey,
        models: models,
        speechModels: speechModels,
      );
      if (isClosed || gen != _checkGeneration) return;
      final bestA = AiService.bestAnalysis(results);
      final bestS = AiService.bestSpeech(results);

      var next = state.settings;
      var autoA = state.autoSelectedAnalysis;
      var autoS = state.autoSelectedSpeech;
      if (!_manualAnalysisOverride && bestA != null) {
        next = next.copyWith(analysisModel: bestA);
        autoA = true;
      }
      if (!_manualSpeechOverride && bestS != null) {
        next = provider.supportsAudioTranscription
            ? next.copyWith(transcriptionModel: bestS)
            : next.copyWith(speechModel: bestS);
        autoS = true;
      }
      await _repository.saveSettings(next);
      if (isClosed || gen != _checkGeneration) return;
      emit(state.copyWith(
        settings: next,
        modelTests: results,
        testingModels: false,
        autoSelectedAnalysis: autoA,
        autoSelectedSpeech: autoS,
      ));
    } catch (_) {
      if (!isClosed && gen == _checkGeneration) {
        emit(state.copyWith(testingModels: false));
      }
    }
  }

  /// Runs the background check and awaits its completion, returning a summary.
  Future<String> testAllModels() async {
    final key = state.activeKey.key;
    if (key.isEmpty) throw const AppException('Add an API key first.');
    if (state.models.isEmpty && state.speechModels.isEmpty) {
      throw const AppException('No models loaded yet. Refresh the list first.');
    }
    startBackgroundModelCheck();
    await _pendingModelCheck;
    final results = state.modelTests;
    final analysis = AiService.bestAnalysis(results);
    final speech = AiService.bestSpeech(results);
    final passed = results.where((r) => r.analysisOk).length;
    return 'Checked ${results.length} models ($passed worked for analysis). '
        'Best analysis: ${analysis ?? 'none worked'}'
        '${state.settings.provider.canTranscribeAudio ? '; transcription: ${speech ?? 'none worked'}' : ''}.';
  }

  /// Verifies [key], saves it immediately with initial available models, and
  /// checks all models concurrently in the background to auto-select the best.
  Future<String> saveUserKey(String key) async {
    final trimmed = key.trim();
    if (trimmed.isEmpty) throw const AppException('Enter an API key.');
    final provider = state.settings.provider;
    if (provider == AiProvider.custom && state.settings.customBaseUrl.trim().isEmpty) {
      throw const AppException('Enter a Base URL for the custom provider first.');
    }

    final raw = await _service.listModels(apiKey: trimmed, provider: provider);
    final analysisModels = AiService.usableModels(raw, provider: provider);
    final speechModels = AiService.speechModels(raw, provider: provider);
    if (analysisModels.isEmpty && speechModels.isEmpty) {
      throw const AppException('No usable models were returned for this API key. Check the key and provider.');
    }

    // Anthropic's curated list makes no HTTP call, so verify the key quickly first.
    if (provider == AiProvider.anthropic) {
      await _service.testConnection(apiKey: trimmed);
    }

    await _repository.saveUserKey(provider, trimmed);

    final initialAnalysis = analysisModels.isNotEmpty ? AiService.pickModelId(analysisModels, provider) : '';
    final initialTranscription = provider.supportsAudioTranscription && analysisModels.isNotEmpty
        ? AiService.pickModelId(analysisModels, provider, preferred: initialAnalysis)
        : state.settings.transcriptionModel;
    final initialSpeech = provider.speechToTextModel != null
        ? (speechModels.isNotEmpty ? speechModels.first.id : provider.speechToTextModel!)
        : state.settings.speechModel;

    final next = state.settings.copyWith(
      analysisModel: initialAnalysis,
      transcriptionModel: initialTranscription,
      speechModel: initialSpeech,
    );
    await _repository.saveSettings(next);

    final totalCount = {
      for (final m in analysisModels) m.id,
      for (final m in speechModels) m.id,
    }.length;
    final message = 'Key saved ($totalCount models). Finding best models in background…';
    if (isClosed) return message;
    emit(state.copyWith(
      settings: next,
      activeKey: ActiveAiKey(key: trimmed, source: AiKeySource.user),
      geminiKeySet: provider == AiProvider.gemini ? true : state.geminiKeySet,
      models: analysisModels,
      speechModels: speechModels,
      modelTests: const [],
      autoSelectedAnalysis: false,
      autoSelectedSpeech: false,
      modelsFromProvider: true,
      modelsError: () => null,
    ));
    startBackgroundModelCheck();
    return message;
  }

  /// Stores a Gemini key for audio transcription while another provider is
  /// selected, then checks Gemini models in the background to auto-select the
  /// fastest working transcription model.
  Future<String> saveGeminiKey(String key) async {
    final trimmed = key.trim();
    if (trimmed.isEmpty) throw const AppException('Enter an API key.');
    final raw = await _service.listModels(apiKey: trimmed, provider: AiProvider.gemini);
    final geminiUsable = AiService.usableModels(raw, provider: AiProvider.gemini);
    if (geminiUsable.isEmpty) {
      throw const AppException('No models were returned for this Gemini key. Check the key.');
    }
    await _repository.saveUserKey(AiProvider.gemini, trimmed);
    final initial = state.settings.transcriptionModel.isNotEmpty
        ? state.settings.transcriptionModel
        : AiService.pickModelId(geminiUsable, AiProvider.gemini);
    final next = state.settings.copyWith(transcriptionModel: initial);
    await _repository.saveSettings(next);

    final gen = ++_checkGeneration;
    _manualSpeechOverride = false;
    if (!isClosed) {
      emit(state.copyWith(
        geminiKeySet: true,
        geminiModels: geminiUsable,
        geminiSpeechTests: const [],
        settings: next,
        testingModels: true,
        autoSelectedSpeech: false,
      ));
      _pendingModelCheck = _runBackgroundGeminiSpeechCheck(
        gen: gen,
        apiKey: trimmed,
        geminiModels: geminiUsable,
      );
      unawaited(_pendingModelCheck);
    }
    return 'Gemini key verified (${geminiUsable.length} models). Checking best transcription model in background…';
  }

  Future<void> _runBackgroundGeminiSpeechCheck({
    required int gen,
    required String apiKey,
    required List<AiModelInfo> geminiModels,
  }) async {
    try {
      final results = await _service.testModels(
        provider: AiProvider.gemini,
        apiKey: apiKey,
        models: geminiModels,
      );
      if (isClosed || gen != _checkGeneration) return;
      final bestSpeech = AiService.bestSpeech(results);
      var next = state.settings;
      var autoS = state.autoSelectedSpeech;
      if (!_manualSpeechOverride && bestSpeech != null) {
        next = next.copyWith(transcriptionModel: bestSpeech);
        autoS = true;
      }
      await _repository.saveSettings(next);
      if (isClosed || gen != _checkGeneration) return;
      emit(state.copyWith(
        settings: next,
        geminiSpeechTests: results,
        testingModels: false,
        autoSelectedSpeech: autoS,
      ));
    } catch (_) {
      if (!isClosed && gen == _checkGeneration) {
        emit(state.copyWith(testingModels: false));
      }
    }
  }

  Future<void> removeUserKey() async {
    _checkGeneration++;
    final provider = state.settings.provider;
    await _repository.removeUserKey(provider);
    final cleared = state.settings.copyWith(
      analysisModel: '',
      transcriptionModel: provider.supportsAudioTranscription ? '' : state.settings.transcriptionModel,
      speechModel: provider.speechToTextModel != null ? '' : state.settings.speechModel,
    );
    await _repository.saveSettings(cleared);
    if (!isClosed) {
      emit(state.copyWith(
        modelTests: const [],
        testingModels: false,
        autoSelectedAnalysis: false,
        autoSelectedSpeech: false,
      ));
    }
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
