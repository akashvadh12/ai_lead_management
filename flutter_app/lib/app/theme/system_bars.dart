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
  final navDark = ThemeData.estimateBrightnessForColor(navColor) == Brightness.dark;
  final statusLight = lightStatusIcons || dark;
  return SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: statusLight ? Brightness.light : Brightness.dark,
    statusBarBrightness: statusLight ? Brightness.dark : Brightness.light, // iOS expresses it inversely
    systemNavigationBarColor: navColor,
    systemNavigationBarIconBrightness: navDark ? Brightness.light : Brightness.dark,
    systemNavigationBarDividerColor: Colors.transparent,
    systemNavigationBarContrastEnforced: false,
    systemStatusBarContrastEnforced: false,
  );
}

/// Applies [systemBarsFor] to everything below it.
///
/// Android 15 draws the app behind the system buttons, so this also paints the
/// page background there to stop page content showing through them.
class AppSystemBars extends StatelessWidget {
  const AppSystemBars({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    // Zero while the keyboard is open. iOS content scrolls under its home bar.
    final inset = theme.platform == TargetPlatform.android ? MediaQuery.paddingOf(context).bottom : 0.0;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: systemBarsFor(theme.colorScheme, background: theme.scaffoldBackgroundColor),
      child: Stack(
        fit: StackFit.expand,
        children: [
          child,
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            height: inset,
            child: IgnorePointer(child: ColoredBox(color: theme.scaffoldBackgroundColor)),
          ),
        ],
      ),
    );
  }
}
