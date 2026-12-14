import 'package:flutter/cupertino.dart' show CupertinoPageTransitionsBuilder;
import 'package:flutter/material.dart';

import 'app_page_transitions.dart';
import 'app_palette.dart';
import 'app_tokens.dart';

/// Material 3 light and dark themes for the app.
///
/// Colours, type and component styling follow the web app's design tokens
/// (admin_web/src/app/globals.css and components/ui): warm neutral surfaces,
/// ink primary buttons, blue accent for links / focus / progress, Fraunces
/// type, 12px buttons and inputs, 16px bordered cards with no shadow.
/// All components share the radius scale in [AppRadius].
class AppTheme {
  const AppTheme._();

  static const double radiusSm = AppRadius.sm;
  static const double radiusMd = AppRadius.md;
  static const double radiusLg = AppRadius.lg;

  static ThemeData light() => _build(_lightScheme());
  static ThemeData dark() => _build(_darkScheme());

  /// Light scheme from the web :root tokens. primary is the web "brand" ink
  /// (#0B0F19, filled buttons, selected states); secondary is the web accent
  /// blue (#2563EB, links, focus rings, progress).
  static ColorScheme _lightScheme() {
    final base = ColorScheme.fromSeed(seedColor: AppPalette.brand);
    return base.copyWith(
      primary: const Color(0xFF0B0F19), // --brand
      onPrimary: const Color(0xFFF5F3EF), // --bg-card
      primaryContainer: AppPalette.lavender, // --lavender
      onPrimaryContainer: AppPalette.accent, // badge brand text #1D4ED8
      secondary: AppPalette.brand, // --accent
      onSecondary: Colors.white,
      secondaryContainer: const Color(0xFFEFF6FF), // badge brand bg
      onSecondaryContainer: AppPalette.accent,
      tertiary: const Color(0xFFB45309), // --gold, darkened for text
      onTertiary: Colors.white,
      tertiaryContainer: const Color(0xFFF7ECD6), // badge warning bg
      onTertiaryContainer: const Color(0xFF705014),
      error: AppPalette.coral, // --coral
      onError: Colors.white,
      errorContainer: const Color(0xFFFDE3E8), // badge danger bg
      onErrorContainer: const Color(0xFF8D142F),
      surface: const Color(0xFFF5F3EF), // --bg-surface
      onSurface: const Color(0xFF0B0F19), // --text-primary
      onSurfaceVariant: AppPalette.mutedText, // --text-muted
      surfaceContainerLowest: const Color(0xFFF5F3EF),
      surfaceContainerLow: const Color(0xFFF5F3EF), // --bg-card
      surfaceContainer: const Color(0xFFE9E6DF), // --bg-elevated
      surfaceContainerHigh: const Color(0xFFDFDCD5), // --bg-muted
      surfaceContainerHighest: const Color(0xFFD6D2CA),
      outline: const Color(0xFFC8C3B9), // --border-strong
      outlineVariant: const Color(0xFFDFDCD5), // --border-subtle
      inverseSurface: const Color(0xFF0B0F19),
      onInverseSurface: const Color(0xFFF5F3EF),
      inversePrimary: const Color(0xFF93C5FD),
      surfaceTint: Colors.transparent,
    );
  }

  /// Dark scheme from the web .dark tokens.
  static ColorScheme _darkScheme() {
    final base = ColorScheme.fromSeed(seedColor: AppPalette.brand, brightness: Brightness.dark);
    return base.copyWith(
      primary: const Color(0xFFF9FAFB), // --brand
      onPrimary: const Color(0xFF18181C), // --bg-card
      primaryContainer: const Color(0xFF1E3A8A), // --lavender
      onPrimaryContainer: const Color(0xFFBFDBFE), // badge brand text
      secondary: AppPalette.blue, // --accent
      onSecondary: Colors.white,
      secondaryContainer: const Color(0xFF172554), // badge brand bg
      onSecondaryContainer: const Color(0xFFBFDBFE),
      tertiary: const Color(0xFFFBBF24), // --gold
      onTertiary: const Color(0xFF3B2A08),
      tertiaryContainer: const Color(0xFF3D2E12), // badge warning bg
      onTertiaryContainer: const Color(0xFFF0CD83),
      error: const Color(0xFFF87171), // --coral
      onError: const Color(0xFF450A0A),
      errorContainer: const Color(0xFF4F1625), // badge danger bg
      onErrorContainer: const Color(0xFFF89DAD),
      surface: const Color(0xFF18181C), // --bg-surface
      onSurface: const Color(0xFFF9FAFB), // --text-primary
      onSurfaceVariant: AppPalette.mutedTextDark, // --text-muted
      surfaceContainerLowest: AppPalette.night,
      surfaceContainerLow: const Color(0xFF18181C), // --bg-card
      surfaceContainer: const Color(0xFF222228), // --bg-elevated
      surfaceContainerHigh: const Color(0xFF2C2C33), // --bg-muted
      surfaceContainerHighest: const Color(0xFF36363E),
      outline: const Color(0xFF41414A), // --border-strong
      outlineVariant: const Color(0xFF2C2C33), // --border-subtle
      inverseSurface: const Color(0xFFF9FAFB),
      onInverseSurface: const Color(0xFF18181C),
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
    // One colour for the page, the app bar and the system bars (web --bg-ground).
    final page = isDark ? AppPalette.night : AppPalette.background;
    final card = scheme.surfaceContainerLow; // web --bg-card
    final inputFill = card; // web inputs sit on --bg-card
    const buttonSize = Size(64, AppSizes.buttonHeight);
    const buttonPadding = EdgeInsets.symmetric(horizontal: 20);
    // Web buttons: text-sm font-medium.
    final buttonText = text.labelLarge?.copyWith(
      fontSize: 14.5,
      fontWeight: FontWeight.w500,
      fontVariations: const <FontVariation>[
        FontVariation.weight(500),
        FontVariation.opticalSize(14.5),
        FontVariation('SOFT', 20),
      ],
    );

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
      // Short fade + slide on Android; native swipe-back transition on iOS / macOS.
      pageTransitionsTheme: const PageTransitionsTheme(
        builders: <TargetPlatform, PageTransitionsBuilder>{
          TargetPlatform.android: AppPageTransitionsBuilder(),
          TargetPlatform.fuchsia: AppPageTransitionsBuilder(),
          TargetPlatform.linux: AppPageTransitionsBuilder(),
          TargetPlatform.windows: AppPageTransitionsBuilder(),
          TargetPlatform.iOS: CupertinoPageTransitionsBuilder(),
          TargetPlatform.macOS: CupertinoPageTransitionsBuilder(),
        },
      ),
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
        focusedBorder: border(scheme.secondary, 1.6),
        errorBorder: border(scheme.error),
        focusedErrorBorder: border(scheme.error, 1.6),
        labelStyle: text.bodyMedium?.copyWith(color: scheme.onSurfaceVariant),
        floatingLabelStyle: WidgetStateTextStyle.resolveWith(
          (s) => (text.bodyMedium ?? const TextStyle()).copyWith(
            color: s.contains(WidgetState.error)
                ? scheme.error
                : s.contains(WidgetState.focused)
                ? scheme.secondary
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
        cursorColor: scheme.secondary,
        selectionHandleColor: scheme.secondary,
        selectionColor: scheme.secondary.withValues(alpha: 0.25),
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
          foregroundColor: scheme.secondary, // web links: --accent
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
        shape: const StadiumBorder(), // web pills / badges are rounded-full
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
        shape: RoundedRectangleBorder(borderRadius: md, side: BorderSide(color: scheme.outlineVariant)), // web modal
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
        color: scheme.secondary,
        linearTrackColor: scheme.surfaceContainerHighest,
        circularTrackColor: Colors.transparent,
        linearMinHeight: 6,
      ),
      switchTheme: SwitchThemeData(
        // Web switch: emerald-500 track when on, white thumb.
        thumbColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? Colors.white : null),
        trackColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? const Color(0xFF10B981) : null),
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
