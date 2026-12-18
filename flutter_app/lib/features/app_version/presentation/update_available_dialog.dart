import 'package:flutter/material.dart';

import '../data/app_version_service.dart';
import '../domain/app_version_info.dart';

/// Shows the update popup on Dashboard.
/// - Normal update: dismissible with "Later" and "Update" buttons.
/// - Force update: non-dismissible (`PopScope(canPop: false)` + `barrierDismissible: false`)
///   with only "Update Now" so it stays open until the user updates the app.
Future<void> showUpdateAvailableDialog(
  BuildContext context, {
  required AppVersionInfo info,
  required AppVersionService service,
}) async {
  if (!info.updateAvailable) return;
  if (!info.forceUpdate && service.isLaterDismissed) return;
  if (service.isDialogShowing) return;

  service.setDialogShowing(true);
  try {
    await showDialog<void>(
      context: context,
      barrierDismissible: !info.forceUpdate,
      builder: (dialogContext) {
        final theme = Theme.of(dialogContext);
        final scheme = theme.colorScheme;
        final isForce = info.forceUpdate;

        return PopScope(
          canPop: !isForce,
          child: AlertDialog(
            icon: Icon(
              isForce ? Icons.system_update_rounded : Icons.new_releases_outlined,
              size: 32,
              color: isForce ? scheme.error : scheme.primary,
            ),
            title: Text(isForce ? 'Update Required' : 'New Version Available'),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    isForce
                        ? 'A required update is available. Please update the app to continue.'
                        : 'A newer version of the app is ready on the store.',
                    style: theme.textTheme.bodyMedium,
                  ),
                  const SizedBox(height: 12),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                      color: scheme.surfaceContainerHighest.withValues(alpha: 0.6),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      'v${info.currentVersion}  →  v${info.latestVersion}',
                      style: theme.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600),
                      textAlign: TextAlign.center,
                    ),
                  ),
                  if (info.releaseNotes.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    Text(
                      "What's new",
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: scheme.onSurfaceVariant,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(info.releaseNotes, style: theme.textTheme.bodySmall),
                  ],
                ],
              ),
            ),
            actions: [
              if (!isForce)
                TextButton(
                  onPressed: () {
                    service.markLaterDismissed();
                    Navigator.of(dialogContext).pop();
                  },
                  child: const Text('Later'),
                ),
              FilledButton.icon(
                onPressed: () async {
                  await service.openStore(info.storeUrl);
                  if (!isForce && dialogContext.mounted) {
                    Navigator.of(dialogContext).pop();
                  }
                },
                icon: const Icon(Icons.open_in_new_rounded, size: 18),
                label: Text(isForce ? 'Update Now' : 'Update'),
              ),
            ],
          ),
        );
      },
    );
  } finally {
    service.setDialogShowing(false);
  }
}
