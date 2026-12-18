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
                        Expanded(child: Text('Organization Gemini keys', style: theme.textTheme.titleMedium)),
                        StatusChip(
                          label: key.isConfigured
                              ? '${key.keyCount} ${key.keyCount == 1 ? 'key' : 'keys'}'
                              : 'Not set',
                          color: key.isConfigured ? AppPalette.success : AppPalette.warning,
                          icon: key.isConfigured ? Icons.check_circle_outline : Icons.error_outline,
                        ),
                      ]),
                      const SizedBox(height: 12),
                      Text(
                        key.isConfigured
                            ? 'API keys are shared across your active organization and tried in priority order across web and mobile. Use arrows to move keys up or down.'
                            : 'Add a Gemini API key for your active organization to enable transcription and analysis for all team members on web and mobile.',
                        style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                      ),
                      if (key.maskedKeys.isNotEmpty) ...[
                        const SizedBox(height: 14),
                        Column(
                          children: [
                            for (var i = 0; i < key.maskedKeys.length; i++) ...[
                              if (i > 0) const SizedBox(height: 8),
                              _ApiKeyTile(
                                index: i,
                                masked: key.maskedKeys[i],
                                totalManageable: key.manageableKeyCount,
                                busy: state.mutatingKey,
                                onMoveUp: i > 0 && i < key.manageableKeyCount
                                    ? () => runGuarded(
                                          context,
                                          () => cubit.moveKeyUp(i),
                                          successMessage: 'Moved key up',
                                        )
                                    : null,
                                onMoveDown: i < key.manageableKeyCount - 1
                                    ? () => runGuarded(
                                          context,
                                          () => cubit.moveKeyDown(i),
                                          successMessage: 'Moved key down',
                                        )
                                    : null,
                                onRemove: i < key.manageableKeyCount
                                    ? () async {
                                        final ok = await confirmDialog(
                                          context,
                                          title: 'Remove API key?',
                                          message: key.manageableKeyCount == 1
                                              ? 'Removing the last key will disable AI features for your organization until a new key is added.'
                                              : 'Remove ${key.maskedKeys[i]} from your organization?',
                                          confirmLabel: 'Remove',
                                          destructive: true,
                                        );
                                        if (ok && context.mounted) {
                                          await runGuarded(
                                            context,
                                            () => cubit.removeKeyAt(i),
                                            successMessage: 'Gemini API key removed',
                                          );
                                        }
                                      }
                                    : null,
                              ),
                            ],
                          ],
                        ),
                      ],
                      const SizedBox(height: 16),
                      AppButton(
                        key: const Key('gemini-key-button'),
                        variant: key.isConfigured ? AppButtonVariant.secondary : AppButtonVariant.primary,
                        onPressed: state.mutatingKey ? null : () => _editKey(context),
                        icon: Icons.add_rounded,
                        label: key.isConfigured ? 'Add backup API key' : 'Add API key',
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
                              onPressed: state.mutatingKey
                                  ? null
                                  : () async {
                                      final ok = await confirmDialog(
                                        context,
                                        title: 'Remove all Gemini API keys?',
                                        message: 'Gemini features will stop working for your organization until another key is configured.',
                                        confirmLabel: 'Remove all',
                                        destructive: true,
                                      );
                                      if (ok && context.mounted) {
                                        await runGuarded(context, cubit.removeUserKey, successMessage: 'All Gemini API keys removed');
                                      }
                                    },
                              icon: const Icon(Icons.delete_outline, size: 20),
                              label: const Text('Remove all'),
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
        title: const Text('Add Gemini API key'),
        content: SizedBox(
          width: 420,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Paste the key from Google AI Studio. It is encrypted on the server and shared with your active organization.',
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
            child: const Text('Add key'),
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

class _ApiKeyTile extends StatelessWidget {
  const _ApiKeyTile({
    required this.index,
    required this.masked,
    required this.totalManageable,
    required this.busy,
    this.onMoveUp,
    this.onMoveDown,
    this.onRemove,
  });

  final int index;
  final String masked;
  final int totalManageable;
  final bool busy;
  final VoidCallback? onMoveUp;
  final VoidCallback? onMoveDown;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final isPrimary = index == 0;

    return Container(
      padding: const EdgeInsets.fromLTRB(12, 10, 6, 10),
      decoration: BoxDecoration(
        color: scheme.surfaceContainerHigh,
        borderRadius: BorderRadius.circular(AppRadius.sm),
        border: Border.all(
          color: isPrimary
              ? scheme.primary.withValues(alpha: 0.35)
              : scheme.outlineVariant.withValues(alpha: 0.45),
        ),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
            decoration: BoxDecoration(
              color: isPrimary
                  ? scheme.primary.withValues(alpha: 0.14)
                  : scheme.surfaceContainerHighest,
              borderRadius: BorderRadius.circular(999),
            ),
            child: Text(
              isPrimary ? 'Primary' : 'Backup ${index + 1}',
              style: theme.textTheme.labelSmall?.copyWith(
                color: isPrimary ? scheme.primary : scheme.onSurfaceVariant,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              masked,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.bodyMedium?.copyWith(
                fontFamily: 'monospace',
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
          ),
          if (totalManageable > 1) ...[
            IconButton(
              tooltip: 'Move up',
              visualDensity: VisualDensity.compact,
              onPressed: busy ? null : onMoveUp,
              icon: const Icon(Icons.arrow_upward_rounded, size: 18),
            ),
            IconButton(
              tooltip: 'Move down',
              visualDensity: VisualDensity.compact,
              onPressed: busy ? null : onMoveDown,
              icon: const Icon(Icons.arrow_downward_rounded, size: 18),
            ),
          ],
          if (onRemove != null)
            IconButton(
              tooltip: 'Remove key',
              visualDensity: VisualDensity.compact,
              onPressed: busy ? null : onRemove,
              icon: Icon(Icons.delete_outline_rounded, size: 18, color: scheme.error),
            ),
        ],
      ),
    );
  }
}
