import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../core/errors/app_exception.dart';
import '../../../shared/widgets/common.dart';
import '../data/ai_service.dart';
import '../data/ai_settings_repository.dart';
import '../domain/ai_settings.dart';
import 'ai_settings_cubit.dart';

/// Settings → AI management: provider, models and the API key.
class AiSettingsScreen extends StatelessWidget {
  const AiSettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (c) => AiSettingsCubit(c.read<AiSettingsRepository>(), c.read<AiService>()),
      child: const _AiSettingsView(),
    );
  }
}

class _AiSettingsView extends StatelessWidget {
  const _AiSettingsView();

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AiSettingsCubit>().state;
    final cubit = context.read<AiSettingsCubit>();
    final theme = Theme.of(context);
    final key = state.activeKey;
    final provider = state.settings.provider;

    return Scaffold(
      appBar: AppBar(title: const Text('AI management')),
      body: !state.loaded
          ? const Center(child: CircularProgressIndicator())
          : ContentWidth(
              child: ListView(
                padding: scrollPadding(context, const EdgeInsets.all(16)),
                children: [
                  SectionCard(
                    title: 'AI provider',
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      DropdownButtonFormField<AiProvider>(
                        key: ValueKey(provider),
                        initialValue: provider,
                        decoration: const InputDecoration(labelText: 'Provider'),
                        items: [
                          for (final p in AiProvider.values) DropdownMenuItem(value: p, child: Text(p.label)),
                        ],
                        // Defer: rebuild while dropdown overlay closes → InheritedGoRouter element assert.
                        onChanged: (p) {
                          if (p == null) return;
                          WidgetsBinding.instance.addPostFrameCallback((_) {
                            if (context.mounted) cubit.setProvider(p);
                          });
                        },
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Used for meeting intelligence and project overviews, and for audio transcription '
                        '(OpenAI and Groq use Whisper, Gemini listens directly).',
                        style: theme.textTheme.bodySmall,
                      ),
                      if (provider == AiProvider.custom) ...[
                        const SizedBox(height: 16),
                        _CustomBaseUrlField(
                          key: ValueKey(state.settings.customBaseUrl),
                          initial: state.settings.customBaseUrl,
                          onSave: cubit.setCustomBaseUrl,
                        ),
                      ],
                    ]),
                  ),
                  const SizedBox(height: 16),
                  if (!provider.canTranscribeAudio) ...[
                    SectionCard(
                      title: 'Gemini key for audio transcription',
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(
                          state.geminiKeySet
                              ? 'A Gemini key is saved. Audio transcription will use it.'
                              : '${provider.label} has no audio transcription. Add a Gemini key just for turning recordings into text, or switch the provider above to OpenAI, Groq, Gemini or Custom.',
                          style: theme.textTheme.bodyMedium,
                        ),
                        const SizedBox(height: 12),
                        Wrap(spacing: 8, runSpacing: 8, children: [
                          FilledButton.icon(
                            key: const Key('gemini-key-button'),
                            onPressed: () => _editGeminiKey(context),
                            icon: const Icon(Icons.key_rounded),
                            label: Text(state.geminiKeySet ? 'Change Gemini key' : 'Add Gemini key'),
                          ),
                          TextButton(
                            onPressed: () => launchUrl(Uri.parse(AiProvider.gemini.keyHelpUrl), mode: LaunchMode.externalApplication),
                            child: const Text('Get a Gemini API key'),
                          ),
                        ]),
                      ]),
                    ),
                    const SizedBox(height: 16),
                  ],
                  SectionCard(
                    title: 'API key',
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        leading: Icon(
                          key.isConfigured ? Icons.vpn_key_outlined : Icons.key_off_outlined,
                          color: key.isConfigured ? theme.colorScheme.primary : theme.colorScheme.error,
                        ),
                        title: Text(key.source.label),
                        subtitle: Text(key.isConfigured ? key.masked : 'Add a key to use AI features.'),
                      ),
                      if (state.hasUserKey && state.hasEnvironmentKey)
                        Text('Your key overrides the app default key.', style: theme.textTheme.bodySmall),
                      const SizedBox(height: 8),
                      Wrap(spacing: 8, runSpacing: 8, children: [
                        FilledButton.tonalIcon(
                          onPressed: () => _editKey(context),
                          icon: const Icon(Icons.edit_outlined),
                          label: Text(state.hasUserKey ? 'Replace your key' : 'Add your API key'),
                        ),
                        if (state.hasUserKey)
                          OutlinedButton.icon(
                            onPressed: () async {
                              final ok = await confirmDialog(
                                context,
                                title: 'Remove your API key?',
                                message: state.hasEnvironmentKey
                                    ? 'The app default key will be used instead.'
                                    : 'AI features will stop working until a key is added.',
                                confirmLabel: 'Remove',
                                destructive: true,
                              );
                              if (ok && context.mounted) {
                                await runGuarded(context, cubit.removeUserKey, successMessage: 'Your API key was removed');
                              }
                            },
                            icon: const Icon(Icons.delete_outline),
                            label: const Text('Remove your key'),
                          ),
                        if (key.isConfigured)
                          BusyButton(
                            outlined: true,
                            icon: Icons.wifi_tethering,
                            label: 'Test connection',
                            onPressed: () async {
                              try {
                                final message = await cubit.testConnection();
                                if (context.mounted) showSnack(context, message);
                              } catch (e) {
                                if (context.mounted) showSnack(context, describeError(e), isError: true);
                              }
                            },
                          ),
                      ]),
                      const SizedBox(height: 12),
                      Text(
                        'Your key is stored only on this device (secure storage) and is never shared with your organization. '
                        'Settings (provider, models, base URL) are stored in local Hive storage.',
                        style: theme.textTheme.bodySmall,
                      ),
                      if (provider.keyHelpUrl.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        TextButton(
                          onPressed: () => launchUrl(Uri.parse(provider.keyHelpUrl), mode: LaunchMode.externalApplication),
                          child: Text('Get a ${provider.label} API key'),
                        ),
                      ],
                    ]),
                  ),
                  const SizedBox(height: 16),
                  SectionCard(
                    title: 'Models',
                    trailing: state.loadingModels || state.testingModels
                        ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                        : Row(mainAxisSize: MainAxisSize.min, children: [
                            if (key.isConfigured && (state.models.isNotEmpty || state.speechModels.isNotEmpty))
                              IconButton(
                                key: const Key('recheck-models'),
                                tooltip: 'Re-check best models in background',
                                icon: const Icon(Icons.auto_awesome_outlined),
                                onPressed: cubit.startBackgroundModelCheck,
                              ),
                            IconButton(
                              tooltip: 'Reload models',
                              icon: const Icon(Icons.refresh),
                              onPressed: key.isConfigured ? cubit.refreshModels : null,
                            ),
                          ]),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      if (!key.isConfigured)
                        Text(
                          'Add an API key first. Models are loaded from the provider for that key — nothing is pre-selected.',
                          style: theme.textTheme.bodySmall,
                        )
                      else if (state.models.isEmpty && state.speechModels.isEmpty && !state.loadingModels)
                        Text(
                          state.modelsError ?? 'No models loaded yet. Tap refresh or re-save your API key.',
                          style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.error),
                        )
                      else ...[
                        if (state.testingModels) ...[
                          const LinearProgressIndicator(minHeight: 2),
                          const SizedBox(height: 8),
                          Text(
                            'Finding best working models in background… Showing available models in the meantime.',
                            style: theme.textTheme.bodySmall,
                          ),
                          const SizedBox(height: 12),
                        ] else if (state.autoSelectedAnalysis || state.autoSelectedSpeech) ...[
                          Row(children: [
                            Icon(Icons.auto_awesome, size: 16, color: theme.colorScheme.primary),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(
                                'Best working models auto-selected. You can change them below.',
                                style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.primary),
                              ),
                            ),
                          ]),
                          const SizedBox(height: 12),
                        ],
                        if (provider.supportsAudioTranscription)
                          _ModelPicker(
                            label: 'Transcription model (audio → transcript, voice analysis)',
                            value: state.settings.transcriptionModel,
                            models: state.availableSpeechModels,
                            recommended: provider.defaultModel,
                            helperText:
                                '${state.availableSpeechModels.length} available for transcription${state.autoSelectedSpeech ? ' • Best auto-selected' : ''}',
                            onChanged: cubit.setTranscriptionModel,
                          )
                        else ...[
                          Text(
                            provider.speechToTextModel == null
                                ? 'Audio transcription uses your Gemini key (see above).'
                                : 'Audio is transcribed with ${state.settings.effectiveSpeechModel}; the analysis model below rewrites it into English, Hindi or Hinglish.',
                            style: theme.textTheme.bodySmall,
                          ),
                          if (provider.speechToTextModel != null) ...[
                            const SizedBox(height: 12),
                            if (state.availableSpeechModels.isNotEmpty)
                              _ModelPicker(
                                label: 'Transcription model (speech-to-text)',
                                value: state.settings.effectiveSpeechModel,
                                models: state.availableSpeechModels,
                                recommended: provider.speechToTextModel,
                                helperText:
                                    '${state.availableSpeechModels.length} available for transcription${state.autoSelectedSpeech ? ' • Best auto-selected' : ''}',
                                onChanged: cubit.setSpeechModel,
                              )
                            else
                              _SpeechModelField(
                                key: ValueKey('${provider.key}-${state.settings.speechModel}'),
                                initial: state.settings.speechModel,
                                hint: provider.speechToTextModel!,
                                onSave: cubit.setSpeechModel,
                              ),
                          ],
                          if (!provider.canTranscribeAudio && state.geminiKeySet && state.availableSpeechModels.isNotEmpty) ...[
                            const SizedBox(height: 12),
                            _ModelPicker(
                              label: 'Transcription model (Gemini audio)',
                              value: state.settings.transcriptionModel,
                              models: state.availableSpeechModels,
                              recommended: AiProvider.gemini.defaultModel,
                              helperText:
                                  '${state.availableSpeechModels.length} available for transcription${state.autoSelectedSpeech ? ' • Best auto-selected' : ''}',
                              onChanged: cubit.setTranscriptionModel,
                            ),
                          ] else if (state.settings.transcriptionModel.isNotEmpty && provider.speechToTextModel == null) ...[
                            const SizedBox(height: 8),
                            Text('Current transcription model: ${state.settings.transcriptionModel}', style: theme.textTheme.bodySmall),
                          ],
                        ],
                        const SizedBox(height: 16),
                        _ModelPicker(
                          label: 'Analysis model (meeting intelligence, overviews)',
                          value: state.settings.analysisModel,
                          models: state.availableAnalysisModels,
                          recommended: provider.defaultModel,
                          helperText:
                              '${state.availableAnalysisModels.length} available for analysis${state.autoSelectedAnalysis ? ' • Best auto-selected' : ''}',
                          onChanged: cubit.setAnalysisModel,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          state.modelsFromProvider
                              ? (provider.canTranscribeAudio || (state.geminiKeySet && state.availableSpeechModels.isNotEmpty)
                                  ? '${state.availableSpeechModels.length} for transcription • ${state.availableAnalysisModels.length} for analysis'
                                  : '${state.availableAnalysisModels.length} models available for analysis')
                              : (state.modelsError ?? ''),
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: state.modelsError == null ? null : theme.colorScheme.error,
                          ),
                        ),
                      ],
                    ]),
                  ),
                ],
              ),
            ),
    );
  }

  Future<void> _editGeminiKey(BuildContext context) async {
    final cubit = context.read<AiSettingsCubit>();
    final message = await showDialog<String>(
      context: context,
      builder: (dialogContext) => _ApiKeyDialog(providerLabel: AiProvider.gemini.label, onSave: cubit.saveGeminiKey),
    );
    if (message != null && context.mounted) showSnack(context, message);
  }

  Future<void> _editKey(BuildContext context) async {
    final cubit = context.read<AiSettingsCubit>();
    final message = await showDialog<String>(
      context: context,
      builder: (dialogContext) => _ApiKeyDialog(
        providerLabel: cubit.state.settings.provider.label,
        onSave: cubit.saveUserKey,
      ),
    );
    if (message != null && context.mounted) showSnack(context, message);
  }
}

/// Owns its [TextEditingController] so Cancel / IME dismiss cannot use a disposed controller.
class _ApiKeyDialog extends StatefulWidget {
  const _ApiKeyDialog({required this.providerLabel, required this.onSave});

  final String providerLabel;
  final Future<String> Function(String key) onSave;

  @override
  State<_ApiKeyDialog> createState() => _ApiKeyDialogState();
}

class _ApiKeyDialogState extends State<_ApiKeyDialog> {
  final _controller = TextEditingController();
  var _obscure = true;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text('${widget.providerLabel} API key'),
      content: SizedBox(
        width: 420,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              TextField(
                controller: _controller,
                obscureText: _obscure,
                autofocus: true,
                autocorrect: false,
                enableSuggestions: false,
                decoration: InputDecoration(
                  labelText: 'API key',
                  suffixIcon: IconButton(
                    tooltip: _obscure ? 'Show' : 'Hide',
                    icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                    onPressed: () => setState(() => _obscure = !_obscure),
                  ),
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Models are fetched for this key first. After saving, best working models for transcription and analysis are selected automatically in the background.',
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ],
          ),
        ),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Cancel')),
        BusyButton(
          label: 'Verify & save',
          onPressed: () async {
            try {
              final message = await widget.onSave(_controller.text);
              if (context.mounted) Navigator.of(context).pop(message);
            } catch (e) {
              if (context.mounted) showSnack(context, describeError(e), isError: true);
            }
          },
        ),
      ],
    );
  }
}

class _SpeechModelField extends StatefulWidget {
  const _SpeechModelField({super.key, required this.initial, required this.hint, required this.onSave});

  final String initial;
  final String hint;
  final ValueChanged<String> onSave;

  @override
  State<_SpeechModelField> createState() => _SpeechModelFieldState();
}

class _SpeechModelFieldState extends State<_SpeechModelField> {
  late final TextEditingController _controller = TextEditingController(text: widget.initial);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: _controller,
      decoration: InputDecoration(
        labelText: 'Speech-to-text model',
        hintText: widget.hint,
        helperText: 'Leave empty to use ${widget.hint}. Set the exact model your endpoint serves.',
      ),
      autocorrect: false,
      onEditingComplete: () => widget.onSave(_controller.text),
      onSubmitted: widget.onSave,
    );
  }
}

class _CustomBaseUrlField extends StatefulWidget {
  const _CustomBaseUrlField({super.key, required this.initial, required this.onSave});

  final String initial;
  final ValueChanged<String> onSave;

  @override
  State<_CustomBaseUrlField> createState() => _CustomBaseUrlFieldState();
}

class _CustomBaseUrlFieldState extends State<_CustomBaseUrlField> {
  late final TextEditingController _controller = TextEditingController(text: widget.initial);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: _controller,
      decoration: const InputDecoration(
        labelText: 'Base URL',
        hintText: 'https://api.example.com/v1',
        helperText: 'OpenAI-compatible endpoint (Ollama, vLLM, LiteLLM, …)',
      ),
      autocorrect: false,
      keyboardType: TextInputType.url,
      onEditingComplete: () => widget.onSave(_controller.text),
      onSubmitted: widget.onSave,
    );
  }
}

class _ModelPicker extends StatelessWidget {
  const _ModelPicker({
    required this.label,
    required this.value,
    required this.models,
    required this.onChanged,
    this.recommended,
    this.helperText,
  });

  final String label;
  final String value;
  final List<AiModelInfo> models;
  final ValueChanged<String> onChanged;
  final String? recommended;
  final String? helperText;

  static const _custom = '__custom__';

  @override
  Widget build(BuildContext context) {
    final ids = [
      for (final m in models) m.id,
      if (value.isNotEmpty && !models.any((m) => m.id == value)) value,
    ];
    final selected = value.isNotEmpty && ids.contains(value)
        ? value
        : (ids.contains(recommended) ? recommended : (ids.isNotEmpty ? ids.first : null));
    return DropdownButtonFormField<String>(
      key: ValueKey('$label|$selected|${ids.length}'),
      initialValue: selected,
      isExpanded: true,
      decoration: InputDecoration(labelText: label, helperText: helperText),
      items: [
        for (final id in ids)
          DropdownMenuItem(
            value: id,
            child: Text(
              id == recommended ? '$id (recommended)' : id,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        const DropdownMenuItem(value: _custom, child: Text('Custom model ID…')),
      ],
      onChanged: models.isEmpty
          ? null
          : (v) async {
              if (v == null) return;
              if (v == _custom) {
                final custom = await _askCustom(context, value);
                if (custom != null && custom.isNotEmpty && context.mounted) onChanged(custom);
                return;
              }
              WidgetsBinding.instance.addPostFrameCallback((_) {
                if (context.mounted) onChanged(v);
              });
            },
    );
  }

  Future<String?> _askCustom(BuildContext context, String current) async {
    final controller = TextEditingController(text: current);
    final result = await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Custom model ID'),
        content: TextField(
          controller: controller,
          autofocus: true,
          decoration: const InputDecoration(labelText: 'Model ID', hintText: 'e.g. gpt-4o-mini'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(), child: const Text('Cancel')),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(controller.text.trim().replaceFirst('models/', '')),
            child: const Text('Use model'),
          ),
        ],
      ),
    );
    controller.dispose();
    return result;
  }
}
