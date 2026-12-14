import 'package:flutter/widgets.dart';

/// Spacing scale (4 / 8 pt grid). Use these instead of ad-hoc numbers so
/// every screen shares the same rhythm.
class AppSpacing {
  const AppSpacing._();

  static const double xxs = 4;
  static const double xs = 8;
  static const double sm = 12;
  static const double md = 16;
  static const double lg = 20;
  static const double xl = 24;
  static const double xxl = 32;
  static const double xxxl = 40;

  /// Horizontal page gutter for phone layouts.
  static const double page = 16;

  /// Standard page padding for scrollable content.
  static const EdgeInsets pagePadding = EdgeInsets.fromLTRB(page, md, page, xl);

  /// Padding inside cards and panels.
  static const EdgeInsets cardPadding = EdgeInsets.all(md);

  static const SizedBox gapXxs = SizedBox(width: xxs, height: xxs);
  static const SizedBox gapXs = SizedBox(width: xs, height: xs);
  static const SizedBox gapSm = SizedBox(width: sm, height: sm);
  static const SizedBox gapMd = SizedBox(width: md, height: md);
  static const SizedBox gapLg = SizedBox(width: lg, height: lg);
  static const SizedBox gapXl = SizedBox(width: xl, height: xl);
  static const SizedBox gapXxl = SizedBox(width: xxl, height: xxl);
}

/// Corner radius scale.
class AppRadius {
  const AppRadius._();

  /// Chips, badges, small tiles.
  static const double xs = 6;

  /// Inputs and buttons (web rounded-xl).
  static const double sm = 12;

  /// Cards, list panels and dialogs (web rounded-2xl).
  static const double md = 16;

  /// Sheets and hero panels (web rounded-[20px]).
  static const double lg = 20;

  static const BorderRadius smAll = BorderRadius.all(Radius.circular(sm));
  static const BorderRadius mdAll = BorderRadius.all(Radius.circular(md));
  static const BorderRadius lgAll = BorderRadius.all(Radius.circular(lg));
}

/// Fixed component sizes.
class AppSizes {
  const AppSizes._();

  /// Height of every primary / secondary button.
  static const double buttonHeight = 50;

  /// Compact button height (inline actions, dialogs).
  static const double buttonHeightSm = 40;

  /// Minimum touch target (Material / WCAG).
  static const double minTouch = 48;

  /// Max width of a form column on tablets / web.
  static const double formMaxWidth = 520;

  /// Max width of auth forms.
  static const double authMaxWidth = 440;

  /// Max width of list / detail content.
  static const double contentMaxWidth = 760;

  static const double iconSm = 18;
  static const double icon = 20;
  static const double iconLg = 24;
}

/// App-wide type: Fraunces (bundled variable font) for all UI text.
///
/// Devanagari text (Hindi) has no glyphs in Fraunces, so it falls back to
/// [fallback]. Noto Sans Devanagari is listed first for when it is registered
/// as an app font; otherwise the platform's Devanagari font is used.
class AppFonts {
  const AppFonts._();

  /// Font family registered in pubspec.yaml.
  static const String family = 'Fraunces';

  /// Families tried, in order, for glyphs missing from [family].
  static const List<String> fallback = <String>['Noto Sans Devanagari', 'serif'];
}
