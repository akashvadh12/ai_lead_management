import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../app/app_config.dart';
import '../../../app/theme/app_tokens.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/scroll_padding.dart';
import '../data/app_version_service.dart';
import '../domain/app_version_info.dart';

class AppVersionScreen extends StatefulWidget {
  const AppVersionScreen({super.key});

  @override
  State<AppVersionScreen> createState() => _AppVersionScreenState();
}

class _AppVersionScreenState extends State<AppVersionScreen> {
  String _installedVersion = '';
  AppVersionInfo? _info;
  bool _checking = true;
  bool _checkFailed = false;
  bool _openingStore = false;
  DateTime? _lastCheckedAt;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final service = context.read<AppVersionService>();
    setState(() {
      _checking = true;
      _checkFailed = false;
    });
    final installed = await service.getInstalledVersion();
    final info = await service.checkForUpdate();
    if (!mounted) return;
    setState(() {
      _installedVersion = installed;
      _info = info;
      _checking = false;
      _checkFailed = info == null && service.currentPlatform != null;
      if (!_checkFailed) {
        _lastCheckedAt = DateTime.now();
      }
    });
  }

  Future<void> _copyVersion() async {
    if (_installedVersion.isEmpty) return;
    await Clipboard.setData(ClipboardData(text: 'v$_installedVersion'));
    HapticFeedback.lightImpact();
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text('Copied v$_installedVersion to clipboard'),
          behavior: SnackBarBehavior.floating,
          duration: const Duration(seconds: 2),
        ),
      );
  }

  Future<void> _openStore(AppVersionService service, String storeUrl) async {
    if (_openingStore) return;
    setState(() => _openingStore = true);
    try {
      final opened = await service.openStore(storeUrl);
      if (!opened && mounted) {
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            const SnackBar(
              content: Text('Could not open the app store.'),
              behavior: SnackBarBehavior.floating,
            ),
          );
      }
    } finally {
      if (mounted) setState(() => _openingStore = false);
    }
  }

  String _formatTime(DateTime time) {
    final h = time.hour.toString().padLeft(2, '0');
    final m = time.minute.toString().padLeft(2, '0');
    return '$h:$m';
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final service = context.read<AppVersionService>();
    final info = _info;
    final hasUpdate = info != null && info.updateAvailable;
    final isForceUpdate = hasUpdate && info.forceUpdate;

    final Color accentColor = isForceUpdate
        ? scheme.error
        : hasUpdate
            ? scheme.primary
            : _checkFailed
                ? scheme.onSurfaceVariant
                : scheme.primary;

    return Scaffold(
      appBar: AppBar(title: const Text('App Version')),
      body: ContentWidth(
        child: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: scrollPadding(context, AppSpacing.pagePadding),
            children: [
              _HeroVersionCard(
                appName: AppConfig.appName,
                installedVersion: _installedVersion,
                accentColor: accentColor,
                onCopyVersion: _copyVersion,
              ),
              AppSpacing.gapMd,
              SectionCard(
                padding: const EdgeInsets.all(AppSpacing.lg),
                child: AnimatedSize(
                  duration: const Duration(milliseconds: 280),
                  curve: Curves.easeOutCubic,
                  alignment: Alignment.topCenter,
                  child: AnimatedSwitcher(
                    duration: const Duration(milliseconds: 240),
                    switchInCurve: Curves.easeOutCubic,
                    switchOutCurve: Curves.easeInCubic,
                    child: _buildStatusContent(
                      context: context,
                      theme: theme,
                      scheme: scheme,
                      service: service,
                      info: info,
                    ),
                  ),
                ),
              ),
              AppSpacing.gapMd,
              SizedBox(
                width: double.infinity,
                height: AppSizes.buttonHeight,
                child: OutlinedButton.icon(
                  onPressed: _checking ? null : _load,
                  icon: _checking
                      ? SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: scheme.onSurfaceVariant,
                          ),
                        )
                      : const Icon(Icons.refresh_rounded, size: AppSizes.iconSm),
                  label: Text(_checking ? 'Checking for updates…' : 'Check for updates'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStatusContent({
    required BuildContext context,
    required ThemeData theme,
    required ColorScheme scheme,
    required AppVersionService service,
    required AppVersionInfo? info,
  }) {
    if (_checking) {
      return Padding(
        key: const ValueKey('checking'),
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.lg),
        child: Column(
          children: [
            SizedBox(
              width: 26,
              height: 26,
              child: CircularProgressIndicator(
                strokeWidth: 2.6,
                color: scheme.primary,
              ),
            ),
            AppSpacing.gapSm,
            Text(
              'Checking for updates…',
              style: theme.textTheme.titleSmall,
            ),
            AppSpacing.gapXxs,
            Text(
              'Looking for the latest release',
              style: theme.textTheme.bodySmall?.copyWith(
                color: scheme.onSurfaceVariant,
              ),
            ),
          ],
        ),
      );
    }

    if (_checkFailed) {
      return Column(
        key: const ValueKey('failed'),
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _StatusIconBadge(
                icon: Icons.cloud_off_rounded,
                color: scheme.onSurfaceVariant,
              ),
              AppSpacing.gapSm,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Could not check for updates',
                      style: theme.textTheme.titleSmall,
                    ),
                    AppSpacing.gapXxs,
                    Text(
                      'Check your internet connection and try again.',
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      );
    }

    if (info != null && info.updateAvailable) {
      final accent = info.forceUpdate ? scheme.error : scheme.primary;
      return Column(
        key: ValueKey('update-${info.latestVersion}-${info.forceUpdate}'),
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _StatusIconBadge(
                icon: info.forceUpdate
                    ? Icons.warning_amber_rounded
                    : Icons.auto_awesome_rounded,
                color: accent,
              ),
              AppSpacing.gapSm,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      info.forceUpdate
                          ? 'Required update available'
                          : 'New version available',
                      style: theme.textTheme.titleMedium,
                    ),
                    AppSpacing.gapXxs,
                    Text(
                      _installedVersion.isNotEmpty
                          ? 'v$_installedVersion  →  v${info.latestVersion}'
                          : 'Version v${info.latestVersion}',
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: accent,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (info.releaseNotes.isNotEmpty) ...[
            AppSpacing.gapMd,
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(AppSpacing.sm),
              decoration: BoxDecoration(
                color: scheme.surfaceContainerHighest.withValues(alpha: 0.45),
                borderRadius: AppRadius.smAll,
                border: Border.all(
                  color: scheme.outlineVariant.withValues(alpha: 0.5),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    "What's new",
                    style: theme.textTheme.labelMedium?.copyWith(
                      color: scheme.onSurfaceVariant,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    info.releaseNotes,
                    style: theme.textTheme.bodyMedium?.copyWith(height: 1.45),
                  ),
                ],
              ),
            ),
          ],
          AppSpacing.gapMd,
          SizedBox(
            width: double.infinity,
            height: AppSizes.buttonHeight,
            child: FilledButton.icon(
              style: info.forceUpdate
                  ? FilledButton.styleFrom(
                      backgroundColor: scheme.error,
                      foregroundColor: scheme.onError,
                    )
                  : null,
              onPressed: _openingStore
                  ? null
                  : () => _openStore(service, info.storeUrl),
              icon: _openingStore
                  ? SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: info.forceUpdate ? scheme.onError : scheme.onPrimary,
                      ),
                    )
                  : const Icon(Icons.download_rounded, size: AppSizes.icon),
              label: Text(info.forceUpdate ? 'Update Now' : 'Update App'),
            ),
          ),
        ],
      );
    }

    return Row(
      key: const ValueKey('up-to-date'),
      children: [
        _StatusIconBadge(
          icon: Icons.verified_rounded,
          color: scheme.primary,
        ),
        AppSpacing.gapSm,
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                "You're up to date",
                style: theme.textTheme.titleSmall,
              ),
              AppSpacing.gapXxs,
              Text(
                _lastCheckedAt != null
                    ? 'Running the latest version • Checked at ${_formatTime(_lastCheckedAt!)}'
                    : 'No newer version is available right now.',
                style: theme.textTheme.bodySmall?.copyWith(
                  color: scheme.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _HeroVersionCard extends StatelessWidget {
  const _HeroVersionCard({
    required this.appName,
    required this.installedVersion,
    required this.accentColor,
    required this.onCopyVersion,
  });

  final String appName;
  final String installedVersion;
  final Color accentColor;
  final VoidCallback onCopyVersion;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.lg,
        vertical: AppSpacing.xl,
      ),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            accentColor.withValues(alpha: 0.12),
            scheme.surfaceContainerLow,
          ],
        ),
        borderRadius: AppRadius.lgAll,
        border: Border.all(
          color: accentColor.withValues(alpha: 0.2),
        ),
      ),
      child: Column(
        children: [
          Container(
            width: 80,
            height: 80,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: scheme.surface,
              borderRadius: BorderRadius.circular(22),
              border: Border.all(
                color: accentColor.withValues(alpha: 0.22),
                width: 1.2,
              ),
              boxShadow: [
                BoxShadow(
                  color: scheme.shadow.withValues(alpha: 0.06),
                  blurRadius: 12,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: const Center(child: AppLogo(size: 56)),
          ),
          AppSpacing.gapMd,
          Text(
            appName,
            style: theme.textTheme.titleLarge?.copyWith(
              fontWeight: FontWeight.w700,
            ),
            textAlign: TextAlign.center,
          ),
          AppSpacing.gapXs,
          InkWell(
            onTap: installedVersion.isEmpty ? null : onCopyVersion,
            borderRadius: BorderRadius.circular(999),
            child: Container(
              padding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.sm,
                vertical: 6,
              ),
              decoration: BoxDecoration(
                color: scheme.surface.withValues(alpha: 0.85),
                borderRadius: BorderRadius.circular(999),
                border: Border.all(
                  color: scheme.outlineVariant.withValues(alpha: 0.7),
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    installedVersion.isEmpty
                        ? 'Version …'
                        : 'v$installedVersion',
                    style: theme.textTheme.labelMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  if (installedVersion.isNotEmpty) ...[
                    const SizedBox(width: 6),
                    Icon(
                      Icons.copy_rounded,
                      size: 13,
                      color: scheme.onSurfaceVariant,
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _StatusIconBadge extends StatelessWidget {
  const _StatusIconBadge({
    required this.icon,
    required this.color,
  });

  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 44,
      height: 44,
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: AppRadius.smAll,
      ),
      child: Icon(icon, color: color, size: 22),
    );
  }
}
