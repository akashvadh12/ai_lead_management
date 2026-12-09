import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/firebase/app_dependencies.dart';
import '../core/firebase/firebase_bootstrap.dart';
import '../features/authentication/presentation/session_cubit.dart';
import '../features/authentication/presentation/setup_required_screen.dart';
import '../features/organizations/presentation/organization_cubit.dart';
import 'app_config.dart';
import 'router.dart';
import 'theme/app_theme.dart';
import 'theme/system_bars.dart';
import 'theme/theme_cubit.dart';

/// Root widget. State management: Cubits (flutter_bloc). Global Cubits:
/// [ThemeCubit], [SessionCubit] (auth) and [OrganizationCubit] (active org +
/// permissions). Feature Cubits are created per screen with BlocProvider.
class App extends StatefulWidget {
  const App({
    super.key,
    required this.status,
    required this.preferences,
    this.dependencies,
  });

  final FirebaseStatus status;
  final SharedPreferences preferences;

  /// Null when Firebase is not configured.
  final AppDependencies? dependencies;

  @override
  State<App> createState() => _AppState();
}

class _AppState extends State<App> {
  late final ThemeCubit _theme = ThemeCubit(widget.preferences);
  SessionCubit? _session;
  OrganizationCubit? _organization;
  GoRouter? _router;

  @override
  void initState() {
    super.initState();
    final deps = widget.dependencies;
    if (widget.status.isReady && deps != null) {
      _session = SessionCubit(deps.auth);
      _organization = OrganizationCubit(
        repository: deps.organizations,
        authRepository: deps.auth,
        session: _session!,
        preferences: widget.preferences,
      );
      _router = createRouter(session: _session!, organization: _organization!);
    }
  }

  @override
  void dispose() {
    _router?.disposeAll();
    _organization?.close();
    _session?.close();
    _theme.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final deps = widget.dependencies;
    final router = _router;

    return BlocProvider.value(
      value: _theme,
      // Theme rebuilds only MaterialApp below — not the RepositoryProvider tree
      // (recreating that retakes InheritedGoRouter and can assert).
      child: router == null || deps == null
          ? BlocBuilder<ThemeCubit, ThemeMode>(
              builder: (context, themeMode) => MaterialApp(
                title: AppConfig.appName,
                debugShowCheckedModeBanner: false,
                theme: AppTheme.light(),
                darkTheme: AppTheme.dark(),
                themeMode: themeMode,
                builder: (context, child) =>
                    AppSystemBars(child: child ?? const SizedBox.shrink()),
                home: SetupRequiredScreen(error: widget.status.error),
              ),
            )
          : deps.provide(
              child: MultiBlocProvider(
                providers: [
                  BlocProvider.value(value: _session!),
                  BlocProvider.value(value: _organization!),
                ],
                child: BlocBuilder<ThemeCubit, ThemeMode>(
                  builder: (context, themeMode) => MaterialApp.router(
                    title: AppConfig.appName,
                    debugShowCheckedModeBanner: false,
                    theme: AppTheme.light(),
                    darkTheme: AppTheme.dark(),
                    themeMode: themeMode,
                    routerConfig: router,
                    builder: (context, child) {
                      final app = AppSystemBars(
                        child: child ?? const SizedBox.shrink(),
                      );
                      if (!widget.status.usingEmulator) return app;
                      return Banner(
                        message: 'EMULATOR',
                        location: BannerLocation.topEnd,
                        color: Colors.deepOrange,
                        child: app,
                      );
                    },
                  ),
                ),
              ),
            ),
    );
  }
}
