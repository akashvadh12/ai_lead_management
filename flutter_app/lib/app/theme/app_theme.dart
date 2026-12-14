import 'package:flutter/material.dart';

import 'app_palette.dart';
import 'app_tokens.dart';

/// Material 3 light and dark themes for the app.
///
/// Uses the original brand colours from [AppPalette] (violet primary, magenta
/// accent, lavender tints, gold highlights) with the new structure: a fixed
/// type scale, 50dp buttons, outlined inputs and 1px hairline card borders.
/// All components share the radius scale in [AppRadius].
class AppTheme {
  const AppTheme._();

  static const double radiusSm = AppRadius.sm;
  static const double radiusMd = AppRadius.md;
  static const double radiusLg = AppRadius.lg;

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
      onSurface: const Color(0xFF0B0F19),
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
      onSurface: const Color(0xFFF9FAFB),
      onSurfaceVariant: AppPalette.mutedTextDark,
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

  /// Unified type scale matching web (`admin_web/src/app/globals.css`) in [AppFonts.family]
  /// (Fraunces variable font), with explicit [FontVariation.weight] and [FontVariation.opticalSize]
  /// because Flutter's Material TextTheme `fontWeight` alone does not drive variable font `wght` axes.
  static TextTheme _text(TextTheme base, ColorScheme scheme) {
    final isDark = scheme.brightness == Brightness.dark;
    final primary = scheme.onSurface;
    final secondary = scheme.onSurfaceVariant;
    final bodyWeight = isDark ? 450.0 : 400.0;
    final darkTrack = isDark ? 0.08 : 0.0;

    TextStyle? s(
      TextStyle? b,
      double size,
      FontWeight w,
      double wght, {
      double h = 1.35,
      double ls = 0,
      Color? c,
    }) =>
        b?.copyWith(
          fontSize: size,
          fontWeight: w,
          height: h,
          letterSpacing: ls + darkTrack,
          color: c ?? primary,
          fontVariations: <FontVariation>[
            FontVariation.weight(wght),
            FontVariation.opticalSize(size),
            const FontVariation('SOFT', 20),
          ],
        );

    return base.copyWith(
      displaySmall: s(base.displaySmall, 32, FontWeight.w700, 700, h: 1.18, ls: -0.7),
      headlineLarge: s(base.headlineLarge, 28, FontWeight.w700, 700, h: 1.2, ls: -0.6),
      headlineMedium: s(base.headlineMedium, 26, FontWeight.w700, 700, h: 1.2, ls: -0.5),
      headlineSmall: s(base.headlineSmall, 20, FontWeight.w700, 700, h: 1.25, ls: -0.35),
      titleLarge: s(base.titleLarge, 18, FontWeight.w700, 700, h: 1.3, ls: -0.25),
      titleMedium: s(base.titleMedium, 16.5, FontWeight.w600, 600, h: 1.35, ls: -0.15),
      titleSmall: s(base.titleSmall, 15, FontWeight.w600, 600, h: 1.38, ls: -0.05),
      bodyLarge: s(base.bodyLarge, 16, FontWeight.w400, bodyWeight, h: 1.55),
      bodyMedium: s(base.bodyMedium, 14.5, FontWeight.w400, bodyWeight, h: 1.52),
      bodySmall: s(base.bodySmall, 13.5, FontWeight.w500, 480, h: 1.45, c: secondary),
      labelLarge: s(base.labelLarge, 14, FontWeight.w600, 600, h: 1.3, ls: 0.05),
      labelMedium: s(base.labelMedium, 13, FontWeight.w600, 600, h: 1.3, c: secondary),
      labelSmall: s(base.labelSmall, 12, FontWeight.w500, 520, h: 1.35, ls: 0.15, c: secondary),
    ).apply(fontFamily: AppFonts.family, fontFamilyFallback: AppFonts.fallback);
  }

  static ThemeData _build(ColorScheme scheme) {
    final isDark = scheme.brightness == Brightness.dark;
    final baseText = (isDark ? ThemeData.dark() : ThemeData.light()).textTheme;
    final text = _text(baseText, scheme);
    const sm = AppRadius.smAll;
    const md = AppRadius.mdAll;
    const lg = AppRadius.lgAll;
    // One colour for the page, the app bar and the system bars.
    final page = isDark ? scheme.surface : const Color(0xFFEDEDF5);
    final card = isDark ? scheme.surfaceContainerLow : Colors.white;
    final inputFill = isDark ? scheme.surfaceContainer : Colors.white;
    const buttonSize = Size(64, AppSizes.buttonHeight);
    const buttonPadding = EdgeInsets.symmetric(horizontal: 20);
    final buttonText = text.labelLarge?.copyWith(fontSize: 15, fontWeight: FontWeight.w600);

    OutlineInputBorder border(Color color, [double width = 1]) => OutlineInputBorder(
      borderRadius: sm,
      borderSide: BorderSide(color: color, width: width),
    );

    return ThemeData(
      useMaterial3: true,
      brightness: scheme.brightness,
      colorScheme: scheme,
      fontFamily: AppFonts.family,
      fontFamilyFallback: AppFonts.fallback,
      textTheme: text,
      scaffoldBackgroundColor: page,
      canvasColor: scheme.surface,
      splashFactory: InkRipple.splashFactory,
      visualDensity: VisualDensity.standard,
      materialTapTargetSize: MaterialTapTargetSize.padded,
      dividerTheme: DividerThemeData(color: scheme.outlineVariant, thickness: 1, space: 1),
      appBarTheme: AppBarTheme(
        centerTitle: false,
        elevation: 0,
        scrolledUnderElevation: 0,
        toolbarHeight: 60,
        backgroundColor: page,
        surfaceTintColor: Colors.transparent,
        foregroundColor: scheme.onSurface,
        titleSpacing: AppSpacing.md,
        titleTextStyle: text.titleLarge,
        iconTheme: IconThemeData(color: scheme.onSurface, size: AppSizes.iconLg),
        actionsIconTheme: IconThemeData(color: scheme.onSurfaceVariant, size: AppSizes.iconLg),
        shape: Border(bottom: BorderSide(color: scheme.outlineVariant)),
      ),
      cardTheme: CardThemeData(
        elevation: 0,
        margin: EdgeInsets.zero,
        color: card,
        surfaceTintColor: Colors.transparent,
        shadowColor: Colors.transparent,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: md,
          side: BorderSide(color: scheme.outlineVariant),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: inputFill,
        isDense: false,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 15),
        border: border(scheme.outline),
        enabledBorder: border(scheme.outline),
        disabledBorder: border(scheme.outlineVariant),
        focusedBorder: border(scheme.primary, 1.6),
        errorBorder: border(scheme.error),
        focusedErrorBorder: border(scheme.error, 1.6),
        labelStyle: text.bodyMedium?.copyWith(color: scheme.onSurfaceVariant),
        floatingLabelStyle: WidgetStateTextStyle.resolveWith(
          (s) => (text.bodyMedium ?? const TextStyle()).copyWith(
            color: s.contains(WidgetState.error)
                ? scheme.error
                : s.contains(WidgetState.focused)
                ? scheme.primary
                : scheme.onSurfaceVariant,
            fontWeight: FontWeight.w500,
          ),
        ),
        hintStyle: text.bodyMedium?.copyWith(color: scheme.onSurfaceVariant.withValues(alpha: 0.88)),
        helperStyle: text.bodySmall,
        errorStyle: text.bodySmall?.copyWith(color: scheme.error),
        errorMaxLines: 3,
        prefixIconColor: scheme.onSurfaceVariant,
        suffixIconColor: scheme.onSurfaceVariant,
        alignLabelWithHint: true,
      ),
      textSelectionTheme: TextSelectionThemeData(
        cursorColor: scheme.primary,
        selectionHandleColor: scheme.primary,
        selectionColor: scheme.primary.withValues(alpha: 0.25),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: buttonSize,
          padding: buttonPadding,
          elevation: 0,
          shape: const RoundedRectangleBorder(borderRadius: sm),
          textStyle: buttonText,
          disabledBackgroundColor: scheme.onSurface.withValues(alpha: 0.08),
          disabledForegroundColor: scheme.onSurface.withValues(alpha: 0.38),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          minimumSize: buttonSize,
          padding: buttonPadding,
          elevation: 0,
          backgroundColor: card,
          foregroundColor: scheme.onSurface,
          shape: RoundedRectangleBorder(
            borderRadius: sm,
            side: BorderSide(color: scheme.outline),
          ),
          textStyle: buttonText,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: buttonSize,
          padding: buttonPadding,
          foregroundColor: scheme.onSurface,
          backgroundColor: card,
          side: BorderSide(color: scheme.outline),
          shape: const RoundedRectangleBorder(borderRadius: sm),
          textStyle: buttonText,
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: scheme.primary,
          minimumSize: const Size(48, 44),
          padding: const EdgeInsets.symmetric(horizontal: 12),
          shape: const RoundedRectangleBorder(borderRadius: sm),
          textStyle: text.labelLarge,
        ),
      ),
      iconButtonTheme: IconButtonThemeData(
        style: IconButton.styleFrom(
          foregroundColor: scheme.onSurfaceVariant,
          minimumSize: const Size(AppSizes.minTouch, AppSizes.minTouch),
        ),
      ),
      floatingActionButtonTheme: FloatingActionButtonThemeData(
        backgroundColor: scheme.primary,
        foregroundColor: scheme.onPrimary,
        elevation: 2,
        focusElevation: 2,
        hoverElevation: 3,
        highlightElevation: 3,
        extendedTextStyle: buttonText,
        extendedPadding: const EdgeInsets.symmetric(horizontal: 20),
        shape: const RoundedRectangleBorder(borderRadius: md),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: card,
        selectedColor: scheme.primaryContainer,
        disabledColor: scheme.surfaceContainerHigh,
        side: BorderSide(color: scheme.outline),
        labelStyle: text.labelMedium?.copyWith(color: scheme.onSurface),
        secondaryLabelStyle: text.labelMedium?.copyWith(color: scheme.onPrimaryContainer),
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(AppRadius.xs + 2))),
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        showCheckmark: false,
      ),
      segmentedButtonTheme: SegmentedButtonThemeData(
        style: SegmentedButton.styleFrom(
          minimumSize: const Size(0, 44),
          backgroundColor: card,
          selectedBackgroundColor: scheme.primaryContainer,
          selectedForegroundColor: scheme.onPrimaryContainer,
          side: BorderSide(color: scheme.outline),
          shape: const RoundedRectangleBorder(borderRadius: sm),
          textStyle: text.labelLarge,
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        height: 66,
        elevation: 0,
        backgroundColor: card,
        surfaceTintColor: Colors.transparent,
        shadowColor: Colors.transparent,
        indicatorColor: scheme.primaryContainer,
        indicatorShape: const RoundedRectangleBorder(borderRadius: sm),
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        iconTheme: WidgetStateProperty.resolveWith(
          (s) => IconThemeData(
            size: AppSizes.iconLg,
            color: s.contains(WidgetState.selected) ? scheme.primary : scheme.onSurfaceVariant,
          ),
        ),
        labelTextStyle: WidgetStateProperty.resolveWith(
          (s) => text.labelMedium?.copyWith(
            color: s.contains(WidgetState.selected) ? scheme.primary : scheme.onSurfaceVariant,
            fontWeight: s.contains(WidgetState.selected) ? FontWeight.w600 : FontWeight.w500,
          ),
        ),
      ),
      tabBarTheme: TabBarThemeData(
        labelColor: scheme.primary,
        unselectedLabelColor: scheme.onSurfaceVariant,
        indicatorColor: scheme.primary,
        indicatorSize: TabBarIndicatorSize.tab,
        dividerColor: scheme.outlineVariant,
        labelStyle: text.labelLarge,
        unselectedLabelStyle: text.labelLarge?.copyWith(fontWeight: FontWeight.w500),
      ),
      listTileTheme: ListTileThemeData(
        contentPadding: const EdgeInsets.symmetric(horizontal: AppSpacing.md),
        minVerticalPadding: 10,
        minLeadingWidth: 24,
        horizontalTitleGap: AppSpacing.sm,
        iconColor: scheme.onSurfaceVariant,
        titleTextStyle: text.bodyLarge?.copyWith(fontWeight: FontWeight.w500, fontSize: 15),
        subtitleTextStyle: text.bodySmall,
        shape: const RoundedRectangleBorder(borderRadius: sm),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: card,
        surfaceTintColor: Colors.transparent,
        elevation: 4,
        shape: const RoundedRectangleBorder(borderRadius: lg),
        titleTextStyle: text.titleLarge,
        contentTextStyle: text.bodyMedium?.copyWith(color: scheme.onSurfaceVariant),
        actionsPadding: const EdgeInsets.fromLTRB(AppSpacing.xl, 0, AppSpacing.xl, AppSpacing.md),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: card,
        surfaceTintColor: Colors.transparent,
        modalBackgroundColor: card,
        showDragHandle: true,
        dragHandleColor: scheme.outline,
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(AppRadius.lg))),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: scheme.inverseSurface,
        contentTextStyle: text.bodyMedium?.copyWith(color: scheme.onInverseSurface),
        actionTextColor: scheme.inversePrimary,
        shape: const RoundedRectangleBorder(borderRadius: sm),
        insetPadding: const EdgeInsets.fromLTRB(AppSpacing.md, 0, AppSpacing.md, AppSpacing.md),
      ),
      popupMenuTheme: PopupMenuThemeData(
        color: card,
        surfaceTintColor: Colors.transparent,
        elevation: 8,
        menuPadding: const EdgeInsets.symmetric(vertical: 6),
        textStyle: text.bodyMedium,
        shape: RoundedRectangleBorder(
          borderRadius: md,
          side: BorderSide(color: scheme.outlineVariant),
        ),
      ),
      menuTheme: MenuThemeData(
        style: MenuStyle(
          backgroundColor: WidgetStatePropertyAll(card),
          surfaceTintColor: const WidgetStatePropertyAll(Colors.transparent),
          shape: WidgetStatePropertyAll(
            RoundedRectangleBorder(
              borderRadius: sm,
              side: BorderSide(color: scheme.outlineVariant),
            ),
          ),
        ),
      ),
      dropdownMenuTheme: DropdownMenuThemeData(
        textStyle: text.bodyLarge,
        menuStyle: MenuStyle(
          backgroundColor: WidgetStatePropertyAll(card),
          surfaceTintColor: const WidgetStatePropertyAll(Colors.transparent),
          elevation: const WidgetStatePropertyAll(8),
          padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(vertical: 6)),
          shape: WidgetStatePropertyAll(
            RoundedRectangleBorder(
              borderRadius: md,
              side: BorderSide(color: scheme.outlineVariant),
            ),
          ),
        ),
      ),
      progressIndicatorTheme: ProgressIndicatorThemeData(
        color: scheme.primary,
        linearTrackColor: scheme.surfaceContainerHighest,
        circularTrackColor: Colors.transparent,
        linearMinHeight: 6,
      ),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? scheme.onPrimary : null),
        trackColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? scheme.primary : null),
        trackOutlineColor: WidgetStateProperty.resolveWith(
          (s) => s.contains(WidgetState.selected) ? Colors.transparent : scheme.outline,
        ),
      ),
      checkboxTheme: CheckboxThemeData(
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(4))),
        side: BorderSide(color: scheme.outline, width: 1.5),
      ),
      expansionTileTheme: ExpansionTileThemeData(
        shape: const RoundedRectangleBorder(side: BorderSide.none),
        collapsedShape: const RoundedRectangleBorder(side: BorderSide.none),
        tilePadding: const EdgeInsets.symmetric(horizontal: AppSpacing.md),
        iconColor: scheme.primary,
        collapsedIconColor: scheme.onSurfaceVariant,
        textColor: scheme.onSurface,
        collapsedTextColor: scheme.onSurface,
      ),
      tooltipTheme: TooltipThemeData(
        decoration: BoxDecoration(
          color: scheme.inverseSurface,
          borderRadius: const BorderRadius.all(Radius.circular(AppRadius.xs)),
        ),
        textStyle: text.bodySmall?.copyWith(color: scheme.onInverseSurface),
      ),
      badgeTheme: BadgeThemeData(backgroundColor: scheme.error, textColor: scheme.onError),
    );
  }
}
