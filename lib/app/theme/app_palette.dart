import 'package:flutter/material.dart';

/// Brand palette (Resiliencesoft) and semantic colours derived from it.
///   #FAFBFB background · #413E90 primary indigo · #A74BAF accent purple
///   #9AA0B2 muted grey · #CAAFE5 soft lavender tint · #D5A852 gold
/// Status accents are mid-tones; [StatusChip] lightens them on dark surfaces
/// and darkens light ones (gold, grey) on light surfaces for readable text.
class AppPalette {
  const AppPalette._();

  // Brand
  static const Color background = Color(0xFFFAFBFB);
  static const Color brand = Color(0xFF413E90);
  static const Color accent = Color(0xFFA74BAF);
  static const Color muted = Color(0xFF9AA0B2);
  static const Color lavender = Color(0xFFCAAFE5);
  static const Color gold = Color(0xFFD5A852);

  /// Muted text on light surfaces (#9AA0B2 darkened for 4.5:1 contrast).
  static const Color mutedText = Color(0xFF5D6276);

  /// Deep indigo surfaces for the dark theme, derived from [brand].
  static const Color night = Color(0xFF121128);

  // Semantic / status accents (brand first, then neutral semantics)
  static const Color indigo = brand;
  static const Color violet = accent;
  static const Color blue = Color(0xFF5B57C7); // lighter brand indigo
  static const Color sky = Color(0xFF3F7FBF);
  static const Color teal = Color(0xFF2E8C88);
  static const Color green = Color(0xFF2E8B57);
  static const Color amber = gold;
  static const Color orange = Color(0xFFC77C3A);
  static const Color red = Color(0xFFC8364B);
  static const Color slate = muted;

  static const Color success = green;
  static const Color warning = gold;
  static const Color danger = red;
  static const Color info = blue;
  static const Color neutral = muted;

  /// Recording indicator.
  static const Color recording = Color(0xFFD23C5A);
}
