import 'package:flutter/material.dart';

import 'app_theme.dart';

/// Soft neumorphism helpers (M3-friendly). Cards only — not inputs/nav.
class Neo {
  const Neo._();

  static List<BoxShadow> softShadows(BuildContext context, {double blur = 12, double offset = 5}) {
    final scheme = Theme.of(context).colorScheme;
    final isDark = scheme.brightness == Brightness.dark;
    final dark = Colors.black.withValues(alpha: isDark ? 0.55 : 0.10);
    final light = Colors.white.withValues(alpha: isDark ? 0.08 : 0.90);
    return [
      BoxShadow(color: dark, offset: Offset(offset, offset), blurRadius: blur),
      BoxShadow(color: light, offset: Offset(-offset, -offset), blurRadius: blur),
    ];
  }

  static BoxDecoration decoration(
    BuildContext context, {
    BorderRadius? borderRadius,
    Color? color,
    double blur = 12,
    double offset = 5,
  }) {
    final scheme = Theme.of(context).colorScheme;
    return BoxDecoration(
      color: color ?? scheme.surfaceContainerLow,
      borderRadius: borderRadius ?? BorderRadius.circular(AppTheme.radiusMd),
      boxShadow: softShadows(context, blur: blur, offset: offset),
    );
  }
}

/// Soft extruded surface for list cards / section panels.
class NeoCard extends StatelessWidget {
  const NeoCard({
    super.key,
    required this.child,
    this.onTap,
    this.padding,
    this.margin = EdgeInsets.zero,
    this.borderRadius,
    this.color,
  });

  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry? padding;
  final EdgeInsetsGeometry margin;
  final BorderRadius? borderRadius;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final radius = borderRadius ?? BorderRadius.circular(AppTheme.radiusMd);
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: margin,
      child: DecoratedBox(
        decoration: Neo.decoration(context, borderRadius: radius, color: color ?? scheme.surfaceContainerLow),
        child: Material(
          type: MaterialType.transparency,
          child: InkWell(
            onTap: onTap,
            borderRadius: radius,
            child: padding == null ? child : Padding(padding: padding!, child: child),
          ),
        ),
      ),
    );
  }
}
