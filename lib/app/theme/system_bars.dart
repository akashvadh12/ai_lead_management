import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// System bar (status + navigation) styling that follows the theme: the bars
/// take the app's page background colour instead of the platform's white/black scrim,
/// with icons that stay readable on it.
SystemUiOverlayStyle systemBarsFor(
  ColorScheme scheme, {
  required Color background,
  Color? navigationColor,
  bool lightStatusIcons = false,
}) {
  final dark = scheme.brightness == Brightness.dark;
  final navColor = navigationColor ?? background;
  final navDark =
      ThemeData.estimateBrightnessForColor(navColor) == Brightness.dark;
  final statusLight = lightStatusIcons || dark;
  return SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: statusLight ? Brightness.light : Brightness.dark,
    statusBarBrightness: statusLight
        ? Brightness.dark
        : Brightness.light, // iOS expresses it inversely
    systemNavigationBarColor: navColor,
    systemNavigationBarIconBrightness: navDark
        ? Brightness.light
        : Brightness.dark,
    systemNavigationBarDividerColor: Colors.transparent,
    systemNavigationBarContrastEnforced: false,
    systemStatusBarContrastEnforced: false,
  );
}

/// Applies [systemBarsFor] to everything below it.
class AppSystemBars extends StatelessWidget {
  const AppSystemBars({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => AnnotatedRegion<SystemUiOverlayStyle>(
    value: systemBarsFor(
      Theme.of(context).colorScheme,
      background: Theme.of(context).scaffoldBackgroundColor,
    ),
    child: child,
  );
}
