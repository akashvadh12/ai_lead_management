import 'package:flutter/material.dart';

/// Brand palette ported from the web app's design tokens
/// (admin_web/src/app/globals.css, the single source of truth):
///   light :root  - ground #ECE9E2 · card #F5F3EF · ink #0B0F19 · accent #2563EB
///   dark  .dark  - ground #111114 · card #18181C · ink #F9FAFB · accent #3B82F6
/// The web's "brand" is the ink colour (primary buttons) and its "accent" is
/// blue (#2563EB: links, focus rings, logo tile, highlights). Because these
/// constants are used where a theme-independent colour is needed (icon badges,
/// progress, charts), [brand] here is the web accent blue; the ink colour
/// lives in the ColorScheme ([AppTheme]) as primary.
/// Status accents mirror the web badges / status dots (emerald, amber, red,
/// sky, indigo, slate); [StatusChip] lightens them on dark surfaces and
/// darkens light ones on light surfaces for readable text.
class AppPalette {
  const AppPalette._();

  // Brand (web tokens)
  static const Color background = Color(0xFFECE9E2); // --bg-ground (light)
  static const Color brand = Color(0xFF2563EB); // --accent (light)
  static const Color accent = Color(0xFF1D4ED8); // --accent-hover (light)
  static const Color muted = Color(0xFF94A3B8); // slate-400 (web neutral status dot)
  static const Color lavender = Color(0xFFDBEAFE); // --lavender (light)
  static const Color coral = Color(0xFFDC2626); // --coral (light)
  static const Color gold = Color(0xFFD97706); // --gold (light)

  /// High-contrast muted text on light surfaces (web --text-muted).
  static const Color mutedText = Color(0xFF3F4756);

  /// High-contrast muted text on dark surfaces (web .dark --text-muted).
  static const Color mutedTextDark = Color(0xFFB4BECD);

  /// Dark theme page colour (web .dark --bg-ground).
  static const Color night = Color(0xFF111114);

  // Semantic / status accents (web badge + status-dot colours)
  static const Color indigo = brand;
  static const Color violet = Color(0xFF6366F1); // indigo-500 (web "proposal")
  static const Color blue = Color(0xFF3B82F6); // .dark --accent
  static const Color sky = Color(0xFF0EA5E9); // sky-500
  static const Color teal = Color(0xFF2E8C88);
  static const Color green = Color(0xFF2E8B57); // web success badge
  static const Color amber = gold;
  static const Color orange = Color(0xFFC77C3A);
  static const Color red = Color(0xFFD42A4F); // web danger badge
  static const Color slate = muted;

  static const Color success = green;
  static const Color warning = gold;
  static const Color danger = red;
  static const Color info = blue;
  static const Color neutral = muted;

  /// Web .logo-gradient is a flat accent fill; kept as a gradient type so
  /// existing call sites keep working.
  static const LinearGradient logoGradient = LinearGradient(
    begin: Alignment.topRight,
    end: Alignment.bottomLeft,
    colors: [brand, brand],
  );

  /// Web .brand-gradient (solid accent, white text).
  static const LinearGradient actionGradient = LinearGradient(
    colors: [brand, brand],
  );

  /// Recording indicator.
  static const Color recording = Color(0xFFD23C5A);
}
