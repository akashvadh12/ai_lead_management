import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../app/theme/app_palette.dart';
import '../../../app/theme/app_tokens.dart';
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
              maxWidth: AppSizes.formMaxWidth,
              child: RefreshIndicator(
                onRefresh: cubit.load,
                child: ListView(
                padding: scrollPadding(context, AppSpacing.pagePadding),
                children: [
                  SectionCard(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                      Row(children: [
                        const IconBadge(icon: Icons.key_rounded, size: 40),
                        const SizedBox(width: 12),
                        Expanded(child: Text('Gemini API key', style: theme.textTheme.titleMedium)),
                        StatusChip(
                          label: key.isConfigured ? 'Connected' : 'Not set',
                          color: key.isConfigured ? AppPalette.success : AppPalette.warning,
                          icon: key.isConfigured ? Icons.check_circle_outline : Icons.error_outline,
                        ),
                      ]),
                      const SizedBox(height: 12),
                      Text(
                        key.isConfigured
                            ? 'A Gemini key is configured for your account. It is stored securely on the server and shared by the Flutter app and web admin panel.'
                            : 'Add a Gemini API key to enable transcription and meeting analysis across the Flutter app and web admin panel.',
                        style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                      ),
                      if (key.isConfigured) ...[
                        const SizedBox(height: 12),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                          decoration: BoxDecoration(
                            color: theme.colorScheme.surfaceContainerHigh,
                            borderRadius: BorderRadius.circular(AppRadius.sm),
                          ),
                          child: Row(children: [
                            Icon(Icons.lock_outline_rounded, size: 18, color: theme.colorScheme.onSurfaceVariant),
                            const SizedBox(width: 8),
                            Text('Saved key', style: theme.textTheme.labelMedium),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                key.masked,
                                textAlign: TextAlign.end,
                                overflow: TextOverflow.ellipsis,
                                style: theme.textTheme.bodyMedium?.copyWith(
                                  fontFamily: 'monospace',
                                  fontFeatures: const [FontFeature.tabularFigures()],
                                ),
                              ),
                            ),
                          ]),
                        ),
                      ],
                      const SizedBox(height: 16),
                      AppButton(
                        key: const Key('gemini-key-button'),
                        variant: key.isConfigured ? AppButtonVariant.secondary : AppButtonVariant.primary,
                        onPressed: () => _editKey(context),
                        icon: key.isConfigured ? Icons.edit_outlined : Icons.add_rounded,
                        label: key.isConfigured ? 'Replace API key' : 'Add API key',
                      ),
                      if (key.isConfigured) ...[
                        const SizedBox(height: 12),
                        Row(children: [
                          Expanded(
                            child: AppButton.secondary(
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
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: OutlinedButton.icon(
                              style: OutlinedButton.styleFrom(
                                foregroundColor: theme.colorScheme.error,
                                side: BorderSide(color: theme.colorScheme.error.withValues(alpha: 0.5)),
                              ),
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
                              icon: const Icon(Icons.delete_outline, size: 20),
                              label: const Text('Remove key'),
                            ),
                          ),
                        ]),
                      ],
                      const SizedBox(height: 4),
                      Align(
                        alignment: Alignment.center,
                        child: TextButton.icon(
                          onPressed: () => launchUrl(Uri.parse(AiProvider.gemini.keyHelpUrl), mode: LaunchMode.externalApplication),
                          icon: const Icon(Icons.open_in_new_rounded, size: 18),
                          label: const Text('Get a Gemini API key'),
                        ),
                      ),
                    ]),
                  ),
                  const SizedBox(height: 16),
                  SectionCard(
                    title: 'Models',
                    icon: Icons.memory_rounded,
                    trailing: IconButton(
                      tooltip: 'Reload models',
                      icon: state.loadingModels
                          ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                          : const Icon(Icons.refresh),
                      onPressed: key.isConfigured && !state.loadingModels ? cubit.refreshModels : null,
                    ),
                    child: !key.isConfigured
                        ? Text('Add a Gemini API key to configure models.', style: theme.textTheme.bodySmall)
                        : Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                            if (state.modelsError != null) ...[
                              InfoBanner(
                                color: theme.colorScheme.error,
                                icon: Icons.error_outline,
                                message: state.modelsError!,
                              ),
                              const SizedBox(height: 16),
                            ],
                            _modelPicker(
                              label: 'Transcription',
                              helper: 'Gemini 3.5 Transcribe converts meeting audio to text.',
                              value: state.settings.transcriptionModel,
                              models: state.speechModels,
                              onChanged: cubit.setTranscriptionModel,
                            ),
                            const SizedBox(height: 16),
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
      isExpanded: true,
      items: [for (final id in ids) DropdownMenuItem(value: id, child: Text(id, overflow: TextOverflow.ellipsis))],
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
        content: SizedBox(
          width: 420,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Paste the key from Google AI Studio. It is saved on the server, never on this device.',
                style: Theme.of(dialogContext).textTheme.bodySmall,
              ),
              const SizedBox(height: 16),
              AppTextField(
                controller: controller,
                autofocus: true,
                password: true,
                label: 'API key',
                hint: 'Paste your Gemini API key',
                icon: Icons.key_rounded,
                textInputAction: TextInputAction.done,
                onSubmitted: (value) => Navigator.pop(dialogContext, value.trim()),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(minimumSize: const Size(88, 40)),
            onPressed: () => Navigator.pop(dialogContext, controller.text.trim()),
            child: const Text('Save key'),
          ),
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
