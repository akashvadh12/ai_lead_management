import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../app/app_config.dart';
import '../../../shared/widgets/common.dart';

/// Shown when Firebase has not been configured for this build yet
/// (placeholder `lib/firebase_options.dart`, or initialisation failed).
class SetupRequiredScreen extends StatelessWidget {
  const SetupRequiredScreen({super.key, this.error});

  final String? error;

  static const _steps = [
    ('Create / choose a Firebase project', 'Firebase console → add project. Enable Email/Password sign-in, Firestore and Functions (Blaze plan).'),
    ('Connect the app', 'From the project folder run:\nflutterfire configure --project=<your-project-id>'),
    ('Deploy backend', 'firebase use --add <your-project-id>\nfirebase deploy --only firestore,storage,functions'),
    ('Or try locally', 'Start the emulators (scripts/emulators.sh) and run:\nflutter run --dart-define=USE_FIREBASE_EMULATOR=true'),
  ];

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 560),
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                const Center(child: IconBadge(icon: Icons.cloud_off_outlined, size: 64)),
                const SizedBox(height: 20),
                Text('Firebase setup required', style: theme.textTheme.headlineSmall, textAlign: TextAlign.center),
                const SizedBox(height: 8),
                Text(
                  '${AppConfig.appName} needs a Firebase project before you can sign in. '
                  'Follow these steps (details in README.md):',
                  style: theme.textTheme.bodyMedium,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 24),
                for (final (index, step) in _steps.indexed)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Card(
                      child: ListTile(
                        leading: CircleAvatar(
                          radius: 16,
                          backgroundColor: theme.colorScheme.primaryContainer,
                          foregroundColor: theme.colorScheme.onPrimaryContainer,
                          child: Text('${index + 1}', style: theme.textTheme.labelLarge?.copyWith(color: theme.colorScheme.onPrimaryContainer)),
                        ),
                        title: Text(step.$1),
                        subtitle: SelectableText(step.$2),
                        trailing: step.$2.contains('\n') || step.$2.startsWith('flutterfire')
                            ? IconButton(
                                tooltip: 'Copy command',
                                icon: const Icon(Icons.copy),
                                onPressed: () {
                                  final command = step.$2.split('\n').last;
                                  Clipboard.setData(ClipboardData(text: command));
                                  showSnack(context, 'Copied: $command');
                                },
                              )
                            : null,
                      ),
                    ),
                  ),
                if (error != null) ...[
                  const SizedBox(height: 8),
                  ExpansionTile(
                    title: const Text('Technical details'),
                    children: [Padding(padding: const EdgeInsets.all(12), child: SelectableText(error!))],
                  ),
                ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
