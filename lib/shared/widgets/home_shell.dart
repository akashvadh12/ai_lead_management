import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:liquid_glass_bar/liquid_glass_bar.dart';

/// Bottom navigation: Home, Meetings, Leads, Projects, Profile.
/// Uses [LiquidGlassBar] for a liquid-glass bar with smooth slide/drag animation.
class HomeShell extends StatelessWidget {
  const HomeShell({super.key, required this.shell});

  final StatefulNavigationShell shell;

  /// Matches [LiquidGlassBarStyle.height] below.
  static const double _barHeight = 64;

  /// Inner `padding: EdgeInsets.all(6)` around the bar content in the package.
  static const double _barInnerPad = 12;

  /// Space under the glass above the home indicator / screen edge.
  static const double _barBottomGap = 8;

  /// Extra clearance so nested-scaffold FABs sit above the glass.
  static const double _fabClearance = 12;

  static const _items = [
    LiquidGlassBarItem(iconData: Icons.home_rounded, label: 'Home'),
    LiquidGlassBarItem(iconData: Icons.graphic_eq_rounded, label: 'Meetings'),
    LiquidGlassBarItem(iconData: Icons.people_alt_rounded, label: 'Leads'),
    LiquidGlassBarItem(iconData: Icons.folder_rounded, label: 'Projects'),
    LiquidGlassBarItem(iconData: Icons.person_rounded, label: 'Profile'),
  ];

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final isDark = scheme.brightness == Brightness.dark;
    final padding = MediaQuery.paddingOf(context);
    final viewPadding = MediaQuery.viewPaddingOf(context);
    final keyboardOpen = MediaQuery.viewInsetsOf(context).bottom > 0;

    // Nested branch Scaffolds (FAB) don't see this shell's bottomNavigationBar.
    // Inflate bottom padding so FABs / lists clear the glass + SafeArea.
    const barBlock = _barHeight + _barInnerPad + _barBottomGap + _fabClearance;
    // The bar hides while typing so it doesn't ride up above the keyboard.
    final bodyBottom = keyboardOpen ? 0.0 : padding.bottom + barBlock;

    return Scaffold(
      extendBody: true,
      // Nested screens' own Scaffolds resize for the keyboard.
      resizeToAvoidBottomInset: false,
      body: MediaQuery(
        data: MediaQuery.of(context).copyWith(
          padding: padding.copyWith(bottom: bodyBottom),
          viewPadding: viewPadding.copyWith(bottom: bodyBottom),
        ),
        child: shell,
      ),
      bottomNavigationBar: keyboardOpen
          ? null
          : SafeArea(
              top: false,
              left: false,
              right: false,
              minimum: const EdgeInsets.only(bottom: _barBottomGap),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                child: RepaintBoundary(
                  child: LiquidGlassBar(
                    items: _items,
                    currentIndex: shell.currentIndex,
                    onTap: (index) => shell.goBranch(
                      index,
                      initialLocation: index == shell.currentIndex,
                    ),
                    style: LiquidGlassBarStyle(
                      activeColor: scheme.primary,
                      inactiveColor: scheme.onSurfaceVariant,
                      borderRadius: 28,
                      height: _barHeight,
                      padding: EdgeInsets.zero,
                      animationDuration: const Duration(milliseconds: 320),
                      animationCurve: Curves.easeOutCubic,
                      selectedIconScale: 1.18,
                      liquidGlassSettings: LiquidGlassSettings(
                        thickness: 22,
                        blur: 18,
                        glassColor: isDark
                            ? const Color(0x992A2766)
                            : const Color(0xCCFFFFFF),
                        lightIntensity: isDark ? 0.45 : 0.65,
                        refractiveIndex: 1.5,
                      ),
                    ),
                  ),
                ),
              ),
            ),
    );
  }
}
