import 'package:flutter/material.dart';

import 'app_theme.dart';

/// Flat card helpers. The app used soft neumorphism; the classic product look
/// uses a white surface with a 1px hairline border and an almost invisible
/// shadow. The names are kept so existing call sites keep working.
class Neo {
  const Neo._();

  static List<BoxShadow> softShadows(BuildContext context, {double blur = 12, double offset = 5}) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    if (isDark) return const [];
    return [
      BoxShadow(color: const Color(0xFF1B1428).withValues(alpha: 0.04), offset: const Offset(0, 1), blurRadius: 2),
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
      border: Border.all(color: scheme.outlineVariant),
      boxShadow: softShadows(context, blur: blur, offset: offset),
    );
  }
}

/// Bordered surface for list cards / section panels.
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
          borderRadius: radius,
          clipBehavior: Clip.antiAlias,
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
