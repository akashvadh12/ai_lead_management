import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../features/authentication/data/auth_repository.dart';

/// Theme preference persisted per user in Firebase SQL Connect (no SharedPreferences).
class ThemeCubit extends Cubit<ThemeMode> {
  ThemeCubit([this._auth]) : super(ThemeMode.system);

  final AuthRepository? _auth;

  void applyFromName(String? name) {
    if (name == null || name.isEmpty) return;
    final next = ThemeMode.values.firstWhere((m) => m.name == name, orElse: () => ThemeMode.system);
    if (next != state) emit(next);
  }

  Future<void> setMode(ThemeMode mode) async {
    emit(mode);
    final auth = _auth;
    final uid = auth?.currentUser?.uid;
    if (auth != null && uid != null) {
      try {
        await auth.setThemeMode(uid, mode.name);
      } catch (_) {}
    }
  }
}
