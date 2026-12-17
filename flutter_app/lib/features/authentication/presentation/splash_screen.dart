import 'package:flutter/material.dart';
import 'package:liquid_glass_bar/liquid_glass_bar.dart';

import '../../../app/app_config.dart';
import 'auth_layout.dart';

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      body: Stack(
        fit: StackFit.expand,
        children: [
          const _GlassWarmUp(),
          ColoredBox(
            color: theme.scaffoldBackgroundColor,
            child: Center(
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
          ),
        ],
      ),
    );
  }
}

/// The bottom bar's glass stays empty, icons included, for up to a second the
/// first time the phone draws it. This draws one behind the splash, where it is
/// painted but never seen, so the bar on the next screen is ready.
class _GlassWarmUp extends StatelessWidget {
  const _GlassWarmUp();

  static const _items = [
    LiquidGlassBarItem(iconData: Icons.circle, label: ''),
    LiquidGlassBarItem(iconData: Icons.circle, label: ''),
  ];

  @override
  Widget build(BuildContext context) => Align(
    alignment: Alignment.bottomCenter,
    child: ExcludeSemantics(
      child: IgnorePointer(
        child: LiquidGlassBar(items: _items, currentIndex: 0, onTap: (_) {}),
      ),
    ),
  );
}
