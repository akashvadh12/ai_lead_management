import 'package:flutter/material.dart';

import 'app_palette.dart';

/// Material 3 light and dark themes built from the brand palette in
/// [AppPalette]: violet primary, magenta accent, lavender tints, gold
/// highlights; near-white surfaces (light) and deep violet-black surfaces (dark). Components
/// share one radius scale (12 inputs/buttons, 16 cards, 24 sheets).
class AppTheme {
  const AppTheme._();

  static const double radiusSm = 12;
  static const double radiusMd = 16;
  static const double radiusLg = 24;

  static ThemeData light() => _build(_lightScheme());
  static ThemeData dark() => _build(_darkScheme());

  static ColorScheme _lightScheme() {
    final base = ColorScheme.fromSeed(seedColor: AppPalette.brand);
    return base.copyWith(
      primary: AppPalette.brand,
      onPrimary: Colors.white,
      primaryContainer: const Color(0xFFEEE6FD), // #CAAFE5 tint
      onPrimaryContainer: const Color(0xFF2A0F6B),
      secondary: AppPalette.accent,
      onSecondary: Colors.white,
      secondaryContainer: const Color(0xFFF9E3F5),
      onSecondaryContainer: const Color(0xFF5E0F52),
      tertiary: const Color(0xFF8A6420), // gold, darkened for text
      onTertiary: Colors.white,
      tertiaryContainer: const Color(0xFFF7ECD6),
      onTertiaryContainer: const Color(0xFF5C4313),
      error: AppPalette.red,
      onError: Colors.white,
      errorContainer: const Color(0xFFFDE3E8),
      onErrorContainer: const Color(0xFF6E1228),
      surface: AppPalette.background,
      onSurface: const Color(0xFF1B1428),
      onSurfaceVariant: AppPalette.mutedText,
      surfaceContainerLowest: Colors.white,
      surfaceContainerLow: Colors.white,
      surfaceContainer: const Color(0xFFF4F1FA),
      surfaceContainerHigh: const Color(0xFFECE8F6),
      surfaceContainerHighest: const Color(0xFFE4DFF1),
      outline: AppPalette.muted,
      outlineVariant: const Color(0xFFE7E4EF),
      inverseSurface: const Color(0xFF241A3A),
      onInverseSurface: const Color(0xFFF4F0FB),
      inversePrimary: AppPalette.lavender,
      surfaceTint: Colors.transparent,
    );
  }

  static ColorScheme _darkScheme() {
    final base = ColorScheme.fromSeed(seedColor: AppPalette.brand, brightness: Brightness.dark);
    return base.copyWith(
      primary: AppPalette.lavender,
      onPrimary: const Color(0xFF2A0F6B),
      primaryContainer: AppPalette.brand,
      onPrimaryContainer: const Color(0xFFF1EAFE),
      secondary: const Color(0xFFF0A0E3), // magenta lifted for dark
      onSecondary: const Color(0xFF4D0F43),
      secondaryContainer: const Color(0xFF5E1A52),
      onSecondaryContainer: const Color(0xFFFBE1F6),
      tertiary: AppPalette.gold,
      onTertiary: const Color(0xFF3B2A08),
      tertiaryContainer: const Color(0xFF4A3814),
      onTertiaryContainer: const Color(0xFFF6E3BC),
      error: const Color(0xFFF58A9E),
      onError: const Color(0xFF4D0B1B),
      errorContainer: const Color(0xFF5A1A2B),
      onErrorContainer: const Color(0xFFFDD9E2),
      surface: AppPalette.night,
      onSurface: const Color(0xFFEEEAF7),
      onSurfaceVariant: AppPalette.muted,
      surfaceContainerLowest: const Color(0xFF0A0712),
      surfaceContainerLow: const Color(0xFF181226),
      surfaceContainer: const Color(0xFF1E1730),
      surfaceContainerHigh: const Color(0xFF261E3B),
      surfaceContainerHighest: const Color(0xFF2F2646),
      outline: const Color(0xFF6A5F8C),
      outlineVariant: const Color(0xFF2E2547),
      inverseSurface: const Color(0xFFEEEAF7),
      onInverseSurface: const Color(0xFF181226),
      inversePrimary: AppPalette.brand,
      surfaceTint: Colors.transparent,
    );
  }

  static TextTheme _text(TextTheme base, ColorScheme scheme) {
    TextStyle? t(TextStyle? s, {FontWeight? w, double? ls, double? h}) =>
        s?.copyWith(fontWeight: w, letterSpacing: ls, height: h, color: scheme.onSurface);
    return base.copyWith(
      displaySmall: t(base.displaySmall, w: FontWeight.w700, ls: -0.8),
      headlineMedium: t(base.headlineMedium, w: FontWeight.w700, ls: -0.6),
      headlineSmall: t(base.headlineSmall, w: FontWeight.w700, ls: -0.4),
      titleLarge: t(base.titleLarge, w: FontWeight.w700, ls: -0.2),
      titleMedium: t(base.titleMedium, w: FontWeight.w600, ls: -0.1),
      titleSmall: t(base.titleSmall, w: FontWeight.w600, ls: 0),
      bodyLarge: t(base.bodyLarge, h: 1.45),
      bodyMedium: t(base.bodyMedium, h: 1.45),
      bodySmall: base.bodySmall?.copyWith(color: scheme.onSurfaceVariant, height: 1.4),
      labelLarge: t(base.labelLarge, w: FontWeight.w600, ls: 0.1),
      labelMedium: base.labelMedium?.copyWith(fontWeight: FontWeight.w600, color: scheme.onSurfaceVariant),
      labelSmall: base.labelSmall?.copyWith(fontWeight: FontWeight.w500, color: scheme.onSurfaceVariant, letterSpacing: 0.2),
    );
  }

  static ThemeData _build(ColorScheme scheme) {
    final isDark = scheme.brightness == Brightness.dark;
    final baseText = (isDark ? ThemeData.dark() : ThemeData.light()).textTheme;
    final text = _text(baseText, scheme);
    final sm = BorderRadius.circular(radiusSm);
    final md = BorderRadius.circular(radiusMd);
    final cardColor = scheme.surfaceContainerLow;
    final inputFill = isDark ? scheme.surfaceContainer : Colors.white;
    // One colour for the page, the app bar and the system bars.
    final bodyColor = isDark ? scheme.surface : const Color(0xFFEDEDF5);

    OutlineInputBorder border(Color color, [double width = 1]) =>
        OutlineInputBorder(borderRadius: sm, borderSide: BorderSide(color: color, width: width));

    return ThemeData(
      useMaterial3: true,
      brightness: scheme.brightness,
      colorScheme: scheme,
      textTheme: text,
      // Soft neumorph reads best on a slightly inset canvas.
      scaffoldBackgroundColor: bodyColor,
      canvasColor: scheme.surface,
      splashFactory: InkSparkle.splashFactory,
      visualDensity: VisualDensity.standard,
      dividerTheme: DividerThemeData(color: scheme.outlineVariant, thickness: 1, space: 1),
      appBarTheme: AppBarTheme(
        centerTitle: false,
        elevation: 0,
        scrolledUnderElevation: 0,
        backgroundColor: bodyColor,
        surfaceTintColor: Colors.transparent,
        foregroundColor: scheme.onSurface,
        titleTextStyle: text.titleLarge?.copyWith(fontSize: 20),
        iconTheme: IconThemeData(color: scheme.onSurface),
      ),
      cardTheme: CardThemeData(
        elevation: 0,
        margin: EdgeInsets.zero,
        color: cardColor,
        surfaceTintColor: Colors.transparent,
        shadowColor: Colors.black.withValues(alpha: 0.06),
        shape: RoundedRectangleBorder(
          borderRadius: md,
          side: BorderSide(color: scheme.outlineVariant),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: inputFill,
        isDense: false,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        border: border(scheme.outlineVariant),
        enabledBorder: border(isDark ? scheme.outlineVariant : scheme.outline.withValues(alpha: 0.55)),
        focusedBorder: border(scheme.primary, 1.6),
        errorBorder: border(scheme.error),
        focusedErrorBorder: border(scheme.error, 1.6),
        labelStyle: TextStyle(color: scheme.onSurfaceVariant),
        hintStyle: TextStyle(color: scheme.onSurfaceVariant.withValues(alpha: 0.8)),
        prefixIconColor: scheme.onSurfaceVariant,
        suffixIconColor: scheme.onSurfaceVariant,
        helperStyle: text.bodySmall,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size(64, 52),
          padding: const EdgeInsets.symmetric(horizontal: 22),
          shape: RoundedRectangleBorder(borderRadius: sm),
          textStyle: text.labelLarge?.copyWith(fontSize: 15),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          minimumSize: const Size(64, 52),
          elevation: 0,
          shape: RoundedRectangleBorder(borderRadius: sm),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(64, 52),
          padding: const EdgeInsets.symmetric(horizontal: 20),
          foregroundColor: scheme.onSurface,
          side: BorderSide(color: isDark ? scheme.outline : scheme.outline.withValues(alpha: 0.7)),
          shape: RoundedRectangleBorder(borderRadius: sm),
          textStyle: text.labelLarge?.copyWith(fontSize: 15),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: scheme.primary,
          shape: RoundedRectangleBorder(borderRadius: sm),
          textStyle: text.labelLarge,
        ),
      ),
      iconButtonTheme: IconButtonThemeData(
        style: IconButton.styleFrom(foregroundColor: scheme.onSurfaceVariant),
      ),
      floatingActionButtonTheme: FloatingActionButtonThemeData(
        backgroundColor: scheme.primary,
        foregroundColor: scheme.onPrimary,
        elevation: 2,
        focusElevation: 2,
        hoverElevation: 3,
        highlightElevation: 3,
        extendedTextStyle: text.labelLarge?.copyWith(fontSize: 15),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(radiusMd)),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: scheme.surfaceContainer,
        selectedColor: scheme.primaryContainer,
        side: BorderSide(color: scheme.outlineVariant),
        labelStyle: text.labelMedium?.copyWith(color: scheme.onSurface),
        secondaryLabelStyle: text.labelMedium?.copyWith(color: scheme.onPrimaryContainer),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        showCheckmark: false,
      ),
      segmentedButtonTheme: SegmentedButtonThemeData(
        style: SegmentedButton.styleFrom(
          selectedBackgroundColor: scheme.primaryContainer,
          selectedForegroundColor: scheme.onPrimaryContainer,
          side: BorderSide(color: scheme.outlineVariant),
          shape: RoundedRectangleBorder(borderRadius: sm),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        height: 68,
        elevation: 0,
        backgroundColor: isDark ? scheme.surfaceContainerLow : Colors.white,
        surfaceTintColor: Colors.transparent,
        indicatorColor: scheme.primaryContainer,
        indicatorShape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(radiusSm)),
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        iconTheme: WidgetStateProperty.resolveWith(
          (s) => IconThemeData(
            size: 24,
            color: s.contains(WidgetState.selected) ? scheme.onPrimaryContainer : scheme.onSurfaceVariant,
          ),
        ),
        labelTextStyle: WidgetStateProperty.resolveWith(
          (s) => text.labelMedium?.copyWith(
            color: s.contains(WidgetState.selected) ? scheme.onSurface : scheme.onSurfaceVariant,
            fontWeight: s.contains(WidgetState.selected) ? FontWeight.w700 : FontWeight.w500,
          ),
        ),
      ),
      tabBarTheme: TabBarThemeData(
        labelColor: scheme.primary,
        unselectedLabelColor: scheme.onSurfaceVariant,
        indicatorColor: scheme.primary,
        indicatorSize: TabBarIndicatorSize.label,
        dividerColor: scheme.outlineVariant,
        labelStyle: text.labelLarge,
        unselectedLabelStyle: text.labelLarge?.copyWith(fontWeight: FontWeight.w500),
      ),
      listTileTheme: ListTileThemeData(
        contentPadding: const EdgeInsets.symmetric(horizontal: 16),
        iconColor: scheme.onSurfaceVariant,
        titleTextStyle: text.bodyLarge?.copyWith(fontWeight: FontWeight.w500),
        subtitleTextStyle: text.bodySmall,
        shape: RoundedRectangleBorder(borderRadius: sm),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: scheme.surfaceContainerLow,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(radiusLg)),
        titleTextStyle: text.titleLarge,
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: scheme.surfaceContainerLow,
        surfaceTintColor: Colors.transparent,
        showDragHandle: true,
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(radiusLg))),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: scheme.inverseSurface,
        contentTextStyle: text.bodyMedium?.copyWith(color: scheme.onInverseSurface),
        shape: RoundedRectangleBorder(borderRadius: sm),
      ),
      popupMenuTheme: PopupMenuThemeData(
        color: scheme.surfaceContainerLow,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: sm, side: BorderSide(color: scheme.outlineVariant)),
      ),
      progressIndicatorTheme: ProgressIndicatorThemeData(
        color: scheme.primary,
        linearTrackColor: scheme.primaryContainer,
        circularTrackColor: Colors.transparent,
      ),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? scheme.onPrimary : null),
        trackColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? scheme.primary : null),
      ),
      expansionTileTheme: ExpansionTileThemeData(
        shape: const RoundedRectangleBorder(side: BorderSide.none),
        collapsedShape: const RoundedRectangleBorder(side: BorderSide.none),
        iconColor: scheme.primary,
        textColor: scheme.onSurface,
        collapsedTextColor: scheme.onSurface,
      ),
    );
  }
}
