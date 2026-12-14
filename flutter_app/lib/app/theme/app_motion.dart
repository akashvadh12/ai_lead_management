import 'package:flutter/material.dart';

/// Motion tokens ported from the web app (admin_web/src/app/globals.css and
/// components/ui): the same durations and easing curves, so both apps move
/// at one pace.
///   duration-150 buttons / colours · duration-200 switches, toggles
///   300ms sliding tabs · 420ms theme palette swap · 460ms ai-section-in
///   cubic-bezier(0.22, 1, 0.36, 1) tabs / theme · (0.16, 1, 0.3, 1) reveals
///   cubic-bezier(0.4, 0, 0.2, 1) shimmer · (0.4, 0, 0.6, 1) animate-pulse
class AppMotion {
  const AppMotion._();

  /// Press feedback, colour changes (web duration-150).
  static const Duration fast = Duration(milliseconds: 150);

  /// Small state changes (web duration-200).
  static const Duration base = Duration(milliseconds: 200);

  /// Page transitions (web sliding tabs, duration-300).
  static const Duration page = Duration(milliseconds: 300);

  /// List item / card entrance (shorter than the web's 460ms for phones).
  static const Duration reveal = Duration(milliseconds: 320);

  /// Delay between staggered list items.
  static const Duration staggerStep = Duration(milliseconds: 40);

  /// Only the first items of a list are staggered; the rest appear instantly.
  static const int maxStagger = 8;

  /// Skeleton pulse (web animate-pulse, 2s).
  static const Duration pulse = Duration(milliseconds: 2000);

  /// Web tabs / theme-transition curve.
  static const Curve emphasized = Cubic(0.22, 1, 0.36, 1);

  /// Web ai-section-in / ai-stream-reveal curve.
  static const Curve decelerate = Cubic(0.16, 1, 0.3, 1);

  /// Web animate-pulse curve.
  static const Curve pulseCurve = Cubic(0.4, 0, 0.6, 1);

  /// Honours the OS "remove animations" setting.
  static bool reduced(BuildContext context) => MediaQuery.disableAnimationsOf(context);
}
