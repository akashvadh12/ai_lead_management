import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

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

class App extends StatefulWidget {
  const App({
    super.key,
    required this.status,
    this.dependencies,
  });

  final FirebaseStatus status;
  final AppDependencies? dependencies;

  @override
  State<App> createState() => _AppState();
}

class _AppState extends State<App> {
  late final ThemeCubit _theme = ThemeCubit(widget.dependencies?.auth);
  SessionCubit? _session;
  OrganizationCubit? _organization;
  GoRouter? _router;
  StreamSubscription<SessionState>? _sessionSub;
  String? _lastSyncedUid;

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
      );
      _router = createRouter(session: _session!, organization: _organization!);
      _sessionSub = _session!.stream.listen((s) => _syncUserState(s, deps));
      _syncUserState(_session!.state, deps);
    }
  }

  void _syncUserState(SessionState s, AppDependencies deps) {
    if (s.status == SessionStatus.signedIn && s.uid != null) {
      _theme.applyFromName(s.profile?.themeMode);
      if (_lastSyncedUid != s.uid) {
        _lastSyncedUid = s.uid;
        unawaited(deps.aiSettings.syncFromSql());
      }
    } else if (s.status == SessionStatus.signedOut) {
      _lastSyncedUid = null;
      deps.aiSettings.clearCache();
      _theme.applyFromName('system');
    }
  }

  @override
  void dispose() {
    _sessionSub?.cancel();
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
