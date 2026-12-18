import 'package:flutter/material.dart';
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
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final service = context.read<AppVersionService>();
    final info = _info;

    return Scaffold(
      appBar: AppBar(title: const Text('App Version')),
      body: ContentWidth(
        child: ListView(
          padding: scrollPadding(context, AppSpacing.pagePadding),
          children: [
            SectionCard(
              child: Column(
                children: [
                  Container(
                    width: 64,
                    height: 64,
                    decoration: BoxDecoration(
                      color: scheme.primaryContainer.withValues(alpha: 0.6),
                      borderRadius: BorderRadius.circular(18),
                    ),
                    child: Icon(
                      Icons.system_update_rounded,
                      size: 32,
                      color: scheme.primary,
                    ),
                  ),
                  const SizedBox(height: 14),
                  Text(
                    AppConfig.appName,
                    style: theme.textTheme.titleLarge,
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 6),
                  Text(
                    _installedVersion.isEmpty
                        ? 'Current version: …'
                        : 'Current version: v$_installedVersion',
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: scheme.onSurfaceVariant,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),
            SectionCard(
              child: _checking
                  ? const Padding(
                      padding: EdgeInsets.symmetric(vertical: 20),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2.2),
                          ),
                          SizedBox(width: 12),
                          Text('Checking for updates…'),
                        ],
                      ),
                    )
                  : _checkFailed
                      ? Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Icon(Icons.cloud_off_rounded, color: scheme.onSurfaceVariant),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    'Could not check for updates right now.',
                                    style: theme.textTheme.titleSmall,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(
                              'Check your internet connection and try again.',
                              style: theme.textTheme.bodySmall?.copyWith(
                                color: scheme.onSurfaceVariant,
                              ),
                            ),
                          ],
                        )
                      : info != null && info.updateAvailable
                          ? Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Icon(
                                      info.forceUpdate
                                          ? Icons.warning_amber_rounded
                                          : Icons.new_releases_outlined,
                                      color: info.forceUpdate ? scheme.error : scheme.primary,
                                    ),
                                    const SizedBox(width: 10),
                                    Expanded(
                                      child: Text(
                                        info.forceUpdate
                                            ? 'Required update available'
                                            : 'New version available',
                                        style: theme.textTheme.titleMedium,
                                      ),
                                    ),
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 10,
                                        vertical: 4,
                                      ),
                                      decoration: BoxDecoration(
                                        color: (info.forceUpdate ? scheme.error : scheme.primary)
                                            .withValues(alpha: 0.12),
                                        borderRadius: BorderRadius.circular(999),
                                      ),
                                      child: Text(
                                        'v${info.latestVersion}',
                                        style: theme.textTheme.labelMedium?.copyWith(
                                          color: info.forceUpdate ? scheme.error : scheme.primary,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                if (info.releaseNotes.isNotEmpty) ...[
                                  const SizedBox(height: 12),
                                  Text(
                                    "What's new",
                                    style: theme.textTheme.labelMedium?.copyWith(
                                      color: scheme.onSurfaceVariant,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(info.releaseNotes, style: theme.textTheme.bodyMedium),
                                ],
                                const SizedBox(height: 16),
                                SizedBox(
                                  width: double.infinity,
                                  child: FilledButton.icon(
                                    onPressed: () async {
                                      final opened = await service.openStore(info.storeUrl);
                                      if (!opened && context.mounted) {
                                        ScaffoldMessenger.of(context).showSnackBar(
                                          const SnackBar(
                                            content: Text('Could not open the app store.'),
                                          ),
                                        );
                                      }
                                    },
                                    icon: const Icon(Icons.download_rounded, size: 20),
                                    label: Text(info.forceUpdate ? 'Update Now' : 'Update App'),
                                  ),
                                ),
                              ],
                            )
                          : Row(
                              children: [
                                Icon(Icons.check_circle_outline_rounded, color: scheme.primary),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        "You're up to date",
                                        style: theme.textTheme.titleSmall,
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        'No newer version is available right now.',
                                        style: theme.textTheme.bodySmall?.copyWith(
                                          color: scheme.onSurfaceVariant,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
            ),
            const SizedBox(height: 16),
            OutlinedButton.icon(
              onPressed: _checking ? null : _load,
              icon: const Icon(Icons.refresh_rounded, size: 18),
              label: const Text('Check for updates'),
            ),
          ],
        ),
      ),
    );
  }
}
