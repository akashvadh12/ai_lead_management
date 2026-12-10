import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/errors/app_exception.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/scroll_padding.dart';
import '../data/ai_service.dart';
import '../data/ai_settings_repository.dart';
import '../domain/ai_settings.dart';
import 'ai_settings_cubit.dart';

/// Gemini configuration shared with the web admin panel.
class AiSettingsScreen extends StatelessWidget {
  const AiSettingsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (c) => AiSettingsCubit(c.read<AiSettingsRepository>(), c.read<AiService>()),
        child: const _AiSettingsView(),
      );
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
      appBar: AppBar(
        title: const Text('Gemini AI settings'),
        actions: [
          IconButton(
            tooltip: 'Sync from server',
            icon: const Icon(Icons.sync),
            onPressed: cubit.load,
          ),
        ],
      ),
      body: !state.loaded
          ? const Center(child: CircularProgressIndicator())
          : ContentWidth(
              child: RefreshIndicator(
                onRefresh: cubit.load,
                child: ListView(
                padding: scrollPadding(context, const EdgeInsets.all(16)),
                children: [
                  SectionCard(
                    title: 'Gemini API key',
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(
                        key.isConfigured
                            ? 'A Gemini key is configured for your account. It is stored securely on the server and shared by the Flutter app and web admin panel.'
                            : 'Add a Gemini API key to enable transcription and meeting analysis across the Flutter app and web admin panel.',
                        style: theme.textTheme.bodyMedium,
                      ),
                      const SizedBox(height: 12),
                      Wrap(spacing: 8, runSpacing: 8, children: [
                        FilledButton.tonalIcon(
                          key: const Key('gemini-key-button'),
                          onPressed: () => _editKey(context),
                          icon: const Icon(Icons.key_rounded),
                          label: Text(key.isConfigured ? 'Replace API key' : 'Add API key'),
                        ),
                        if (key.isConfigured)
                          OutlinedButton.icon(
                            onPressed: () async {
                              final ok = await confirmDialog(
                                context,
                                title: 'Remove Gemini API key?',
                                message: 'Gemini features will stop working until another key is configured.',
                                confirmLabel: 'Remove',
                                destructive: true,
                              );
                              if (ok && context.mounted) {
                                await runGuarded(context, cubit.removeUserKey, successMessage: 'Gemini API key removed');
                              }
                            },
                            icon: const Icon(Icons.delete_outline),
                            label: const Text('Remove key'),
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
                        TextButton(
                          onPressed: () => launchUrl(Uri.parse(AiProvider.gemini.keyHelpUrl), mode: LaunchMode.externalApplication),
                          child: const Text('Get a Gemini API key'),
                        ),
                      ]),
                      if (key.isConfigured) ...[
                        const SizedBox(height: 8),
                        Text('Saved key: ${key.masked}', style: theme.textTheme.bodySmall),
                      ],
                    ]),
                  ),
                  const SizedBox(height: 16),
                  SectionCard(
                    title: 'Models',
                    trailing: IconButton(
                      tooltip: 'Reload models',
                      icon: state.loadingModels
                          ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                          : const Icon(Icons.refresh),
                      onPressed: key.isConfigured && !state.loadingModels ? cubit.refreshModels : null,
                    ),
                    child: !key.isConfigured
                        ? Text('Add a Gemini API key to configure models.', style: theme.textTheme.bodySmall)
                        : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            if (state.modelsError != null)
                              Text(state.modelsError!, style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.error)),
                            _modelPicker(
                              label: 'Transcription',
                              helper: 'Gemini 3.5 Transcribe converts meeting audio to text.',
                              value: state.settings.transcriptionModel,
                              models: state.speechModels,
                              onChanged: cubit.setTranscriptionModel,
                            ),
                            const SizedBox(height: 12),
                            _modelPicker(
                              label: 'Analysis',
                              helper: 'Flash models summarize transcripts and extract meeting actions.',
                              value: state.settings.analysisModel,
                              models: state.availableAnalysisModels,
                              onChanged: cubit.setAnalysisModel,
                            ),
                          ]),
                  ),
                ],
                ),
              ),
            ),
    );
  }

  Widget _modelPicker({
    required String label,
    required String helper,
    required String value,
    required List<AiModelInfo> models,
    required ValueChanged<String> onChanged,
  }) {
    final ids = <String>{value, ...models.map((m) => m.id)}.toList();
    return DropdownButtonFormField<String>(
      key: ValueKey('$label-$value'),
      initialValue: value,
      decoration: InputDecoration(labelText: label, helperText: helper),
      items: [for (final id in ids) DropdownMenuItem(value: id, child: Text(id))],
      onChanged: (next) {
        if (next != null) onChanged(next);
      },
    );
  }

  Future<void> _editKey(BuildContext context) async {
    final controller = TextEditingController();
    final key = await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Gemini API key'),
        content: TextField(
          controller: controller,
          autofocus: true,
          obscureText: true,
          decoration: const InputDecoration(labelText: 'API key', hintText: 'Paste your Gemini API key'),
          onSubmitted: (value) => Navigator.pop(dialogContext, value.trim()),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(dialogContext, controller.text.trim()), child: const Text('Save')),
        ],
      ),
    );
    controller.dispose();
    if (key == null || key.isEmpty || !context.mounted) return;
    try {
      final message = await context.read<AiSettingsCubit>().saveGeminiKey(key);
      if (context.mounted) showSnack(context, message);
    } on AppException catch (e) {
      if (context.mounted) showSnack(context, e.message, isError: true);
    } catch (e) {
      if (context.mounted) showSnack(context, describeError(e), isError: true);
    }
  }
}
