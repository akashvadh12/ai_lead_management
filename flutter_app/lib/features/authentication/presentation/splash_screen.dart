import 'package:flutter/material.dart';

import '../../../app/app_config.dart';
import 'auth_layout.dart';

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const AuthLogo(size: 72),
            const SizedBox(height: 24),
            Text(AppConfig.appName, style: theme.textTheme.headlineSmall),
            const SizedBox(height: 6),
            Text(
              AppConfig.appTagline,
              style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 40),
            const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2.4)),
          ],
        ),
      ),
    );
  }
}
