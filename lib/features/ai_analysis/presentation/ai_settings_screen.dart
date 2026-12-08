import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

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

    return Scaffold(
      appBar: AppBar(title: const Text('AI management')),
      body: !state.loaded
          ? const Center(child: CircularProgressIndicator())
          : ContentWidth(
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  SectionCard(
                    title: 'AI provider',
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      DropdownButtonFormField<AiProvider>(
                        initialValue: state.settings.provider,
                        decoration: const InputDecoration(labelText: 'Provider'),
                        items: [
                          for (final p in AiProvider.values) DropdownMenuItem(value: p, child: Text(p.label)),
                        ],
                        onChanged: (p) => p == null ? null : cubit.setProvider(p),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Used for transcripts, voice analysis, meeting intelligence and project overviews.',
                        style: theme.textTheme.bodySmall,
                      ),
                    ]),
                  ),
                  const SizedBox(height: 16),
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
                        'Get a Gemini key at aistudio.google.com/apikey.',
                        style: theme.textTheme.bodySmall,
                      ),
                    ]),
                  ),
                  const SizedBox(height: 16),
                  SectionCard(
                    title: 'Models',
                    trailing: state.loadingModels
                        ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                        : IconButton(
                            tooltip: 'Reload models',
                            icon: const Icon(Icons.refresh),
                            onPressed: cubit.refreshModels,
                          ),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      _ModelPicker(
                        label: 'Transcription model (audio → transcript, voice analysis)',
                        value: state.settings.transcriptionModel,
                        models: state.models,
                        onChanged: cubit.setTranscriptionModel,
                      ),
                      const SizedBox(height: 16),
                      _ModelPicker(
                        label: 'Analysis model (meeting intelligence, overviews)',
                        value: state.settings.analysisModel,
                        models: state.models,
                        onChanged: cubit.setAnalysisModel,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        state.modelsFromProvider
                            ? '${state.models.length} models available to your key.'
                            : 'Showing default models${state.modelsError == null ? '' : ' — ${state.modelsError}'}',
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: state.modelsError == null ? null : theme.colorScheme.error,
                        ),
                      ),
                    ]),
                  ),
                ],
              ),
            ),
    );
  }

  Future<void> _editKey(BuildContext context) async {
    final cubit = context.read<AiSettingsCubit>();
    final controller = TextEditingController();
    var obscure = true;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (dialogContext, setState) => AlertDialog(
          title: Text('${cubit.state.settings.provider.label} API key'),
          content: SizedBox(
            width: 420,
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
              TextField(
                controller: controller,
                obscureText: obscure,
                autocorrect: false,
                enableSuggestions: false,
                decoration: InputDecoration(
                  labelText: 'API key',
                  suffixIcon: IconButton(
                    tooltip: obscure ? 'Show' : 'Hide',
                    icon: Icon(obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                    onPressed: () => setState(() => obscure = !obscure),
                  ),
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'The key is checked with the provider before it is saved.',
                style: Theme.of(dialogContext).textTheme.bodySmall,
              ),
            ]),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.of(dialogContext).pop(), child: const Text('Cancel')),
            BusyButton(
              label: 'Verify & save',
              onPressed: () async {
                try {
                  final message = await cubit.saveUserKey(controller.text);
                  if (dialogContext.mounted) Navigator.of(dialogContext).pop();
                  if (context.mounted) showSnack(context, 'Key saved. $message');
                } catch (e) {
                  if (dialogContext.mounted) showSnack(dialogContext, describeError(e), isError: true);
                }
              },
            ),
          ],
        ),
      ),
    );
    controller.dispose();
  }
}

class _ModelPicker extends StatelessWidget {
  const _ModelPicker({required this.label, required this.value, required this.models, required this.onChanged});

  final String label;
  final String value;
  final List<AiModelInfo> models;
  final ValueChanged<String> onChanged;

  static const _custom = '__custom__';

  @override
  Widget build(BuildContext context) {
    final ids = [for (final m in models) m.id];
    final options = [if (!ids.contains(value)) value, ...ids];
    return DropdownButtonFormField<String>(
      key: ValueKey('$label|$value|${ids.length}'),
      initialValue: value,
      isExpanded: true,
      decoration: InputDecoration(labelText: label),
      items: [
        for (final id in options)
          DropdownMenuItem(
            value: id,
            child: Text(
              id == AiSettings.defaultModel ? '$id (recommended)' : id,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        const DropdownMenuItem(value: _custom, child: Text('Custom model ID…')),
      ],
      onChanged: (v) async {
        if (v == null) return;
        if (v != _custom) return onChanged(v);
        final custom = await _askCustom(context, value);
        if (custom != null && custom.isNotEmpty) onChanged(custom);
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
          decoration: const InputDecoration(labelText: 'Model ID', hintText: 'e.g. gemini-2.5-pro'),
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
