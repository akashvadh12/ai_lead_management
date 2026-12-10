import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:liquid_glass_bar/liquid_glass_bar.dart';

import '../../app/app_stage.dart';
import '../../app/theme/theme_cubit.dart';
import '../../core/permissions/app_permissions.dart';
import '../../features/authentication/presentation/session_cubit.dart';
import '../../features/organizations/presentation/organization_cubit.dart';
import 'common.dart';

/// Hamburger button placed in the AppBar `leading` of top-level tab screens
/// to open the shared [HomeShell] drawer.
class ShellMenuButton extends StatelessWidget {
  const ShellMenuButton({super.key});

  @override
  Widget build(BuildContext context) {
    return IconButton(
      tooltip: 'Open menu',
      icon: const Icon(Icons.menu_rounded),
      onPressed: () => HomeShell.openDrawer(context),
    );
  }
}

/// Bottom navigation: Home, Meetings, Leads, Projects, Profile.
/// Uses [LiquidGlassBar] for a liquid-glass bar with smooth slide/drag animation,
/// plus a shared slide-out navigation drawer.
class HomeShell extends StatefulWidget {
  const HomeShell({super.key, required this.shell});

  final StatefulNavigationShell shell;

  static void openDrawer(BuildContext context) {
    context.findAncestorStateOfType<_HomeShellState>()?._scaffoldKey.currentState?.openDrawer();
  }

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  final _scaffoldKey = GlobalKey<ScaffoldState>();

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

  void _selectTab(int index) {
    widget.shell.goBranch(
      index,
      initialLocation: index == widget.shell.currentIndex,
    );
  }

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
      key: _scaffoldKey,
      extendBody: true,
      // Nested screens' own Scaffolds resize for the keyboard.
      resizeToAvoidBottomInset: false,
      drawer: _AppDrawer(
        currentIndex: widget.shell.currentIndex,
        onSelectTab: (index) {
          Navigator.of(context).pop();
          _selectTab(index);
        },
      ),
      body: MediaQuery(
        data: MediaQuery.of(context).copyWith(
          padding: padding.copyWith(bottom: bodyBottom),
          viewPadding: viewPadding.copyWith(bottom: bodyBottom),
        ),
        child: widget.shell,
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
                    currentIndex: widget.shell.currentIndex,
                    onTap: _selectTab,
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

/// Slide-out navigation drawer structured like whatsapp_crm's CrmDrawer.
class _AppDrawer extends StatelessWidget {
  const _AppDrawer({required this.currentIndex, required this.onSelectTab});

  final int currentIndex;
  final ValueChanged<int> onSelectTab;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final orgState = context.watch<OrganizationCubit>().state;
    final session = context.watch<SessionCubit>().state;
    final themeMode = context.watch<ThemeCubit>().state;
    final p = orgState.permissions;

    Widget section(String label) => Padding(
          padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
          child: Text(
            label.toUpperCase(),
            style: theme.textTheme.labelSmall?.copyWith(
              letterSpacing: 0.8,
              fontWeight: FontWeight.w700,
              color: scheme.onSurfaceVariant,
            ),
          ),
        );

    Widget tabTile({required int index, required IconData icon, required String label}) {
      final selected = currentIndex == index;
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 2),
        child: ListTile(
          dense: true,
          selected: selected,
          selectedTileColor: scheme.primaryContainer.withValues(alpha: 0.65),
          selectedColor: scheme.primary,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          leading: Icon(icon, size: 21),
          title: Text(label, style: theme.textTheme.bodyMedium?.copyWith(fontWeight: selected ? FontWeight.w700 : FontWeight.w500)),
          onTap: () => onSelectTab(index),
        ),
      );
    }

    Widget routeTile({required IconData icon, required String label, required String route}) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 2),
          child: ListTile(
            dense: true,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            leading: Icon(icon, size: 21, color: scheme.onSurfaceVariant),
            title: Text(label, style: theme.textTheme.bodyMedium),
            trailing: Icon(Icons.chevron_right_rounded, size: 18, color: scheme.onSurfaceVariant),
            onTap: () {
              Navigator.of(context).pop();
              context.push(route);
            },
          ),
        );

    return Drawer(
      backgroundColor: scheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.horizontal(right: Radius.circular(24)),
      ),
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 12, 12),
              child: Row(
                children: [
                  const AppLogo(size: 40),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          orgState.organization?.name ?? 'Workspace',
                          style: theme.textTheme.titleMedium,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        const SizedBox(height: 2),
                        Text(
                          session.email ?? p.role.label,
                          style: theme.textTheme.bodySmall,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                  if (orgState.memberships.length > 1)
                    IconButton(
                      tooltip: 'Switch organization',
                      icon: const Icon(Icons.swap_horiz_rounded),
                      onPressed: () {
                        Navigator.of(context).pop();
                        context.go(AppRoutes.organizations);
                      },
                    ),
                ],
              ),
            ),
            const Divider(height: 1),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(12, 4, 12, 12),
                children: [
                  section('Main'),
                  tabTile(index: 0, icon: Icons.home_rounded, label: 'Home'),
                  tabTile(index: 1, icon: Icons.graphic_eq_rounded, label: 'Meetings'),
                  tabTile(index: 2, icon: Icons.people_alt_rounded, label: 'Leads'),
                  tabTile(index: 3, icon: Icons.folder_rounded, label: 'Projects'),
                  tabTile(index: 4, icon: Icons.person_rounded, label: 'Profile'),
                  section('Workspace'),
                  if (p.can(AppPermission.membersView))
                    routeTile(icon: Icons.group_outlined, label: 'Team members', route: AppRoutes.team),
                  if (p.can(AppPermission.rolesManage))
                    routeTile(icon: Icons.admin_panel_settings_outlined, label: 'Roles & permissions', route: AppRoutes.roles),
                  if (p.can(AppPermission.activityView))
                    routeTile(icon: Icons.history_rounded, label: 'Activity log', route: AppRoutes.activity),
                  routeTile(icon: Icons.auto_awesome_outlined, label: 'AI settings', route: AppRoutes.aiSettings),
                  routeTile(icon: Icons.apartment_outlined, label: 'Organization settings', route: AppRoutes.organizationSettings),
                ],
              ),
            ),
            const Divider(height: 1),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
              child: SegmentedButton<ThemeMode>(
                showSelectedIcon: false,
                segments: const [
                  ButtonSegment(value: ThemeMode.system, icon: Icon(Icons.brightness_auto_rounded, size: 16), label: Text('Auto')),
                  ButtonSegment(value: ThemeMode.light, icon: Icon(Icons.light_mode_rounded, size: 16), label: Text('Light')),
                  ButtonSegment(value: ThemeMode.dark, icon: Icon(Icons.dark_mode_rounded, size: 16), label: Text('Dark')),
                ],
                selected: {themeMode},
                onSelectionChanged: (s) => context.read<ThemeCubit>().setMode(s.first),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
