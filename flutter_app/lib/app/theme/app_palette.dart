import 'package:flutter/material.dart';

/// Brand palette taken from the Resiliencesoft logo (coral → magenta → violet
/// on black) and semantic colours derived from it.
///   #6A2DE0 violet (primary) · #BD2DA6 magenta (accent) · #FF3855 coral
///   #FBFAFD background · #9A96AD muted · #D9C7FA lavender tint · #D5A852 gold
/// Status accents are mid-tones; [StatusChip] lightens them on dark surfaces
/// and darkens light ones (gold, grey) on light surfaces for readable text.
class AppPalette {
  const AppPalette._();

  // Brand
  static const Color background = Color(0xFFFBFAFD);
  static const Color brand = Color(0xFF6A2DE0);
  static const Color accent = Color(0xFFBD2DA6);
  static const Color muted = Color(0xFF9A96AD);
  static const Color lavender = Color(0xFFD9C7FA);
  static const Color coral = Color(0xFFFF3855);
  static const Color gold = Color(0xFFD5A852);

  /// High-contrast muted text on light surfaces (WCAG AAA ≥ 8:1 on white, matching web --text-muted).
  static const Color mutedText = Color(0xFF3F4756);

  /// High-contrast muted text on dark surfaces (WCAG AAA ≥ 8.5:1 on dark card, matching web .dark --text-muted).
  static const Color mutedTextDark = Color(0xFFB4BECD);

  /// Deep indigo surfaces for the dark theme, derived from [brand].
  static const Color night = Color(0xFF0E0A18);

  // Semantic / status accents (brand first, then neutral semantics)
  static const Color indigo = brand;
  static const Color violet = accent;
  static const Color blue = Color(0xFF8A5CF0); // lighter brand violet
  static const Color sky = Color(0xFF3F7FBF);
  static const Color teal = Color(0xFF2E8C88);
  static const Color green = Color(0xFF2E8B57);
  static const Color amber = gold;
  static const Color orange = Color(0xFFC77C3A);
  static const Color red = Color(0xFFD42A4F);
  static const Color slate = muted;

  static const Color success = green;
  static const Color warning = gold;
  static const Color danger = red;
  static const Color info = blue;
  static const Color neutral = muted;

  /// Logo gradient (coral → magenta → violet), used for hero surfaces.
  static const LinearGradient logoGradient = LinearGradient(
    begin: Alignment.topRight,
    end: Alignment.bottomLeft,
    colors: [Color(0xFFE8285F), accent, brand],
    stops: [0.0, 0.5, 1.0],
  );

  /// Horizontal gradient for primary pill buttons (white text stays >= 4.5:1).
  static const LinearGradient actionGradient = LinearGradient(
    colors: [brand, accent, Color(0xFFD42A75)],
  );

  /// Recording indicator.
  static const Color recording = Color(0xFFD23C5A);
}
