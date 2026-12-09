import 'package:flutter/material.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app/app.dart';
import 'core/firebase/app_dependencies.dart';
import 'core/firebase/firebase_bootstrap.dart';
import 'features/ai_analysis/data/ai_settings_repository.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Hive.initFlutter();
  final aiBox = await AiSettingsRepository.openBox();
  final status = await FirebaseBootstrap.initialize();
  final prefs = await SharedPreferences.getInstance();
  final dependencies = status.isReady ? await AppDependencies.firebase(prefs, aiBox) : null;
  runApp(App(
    status: status,
    preferences: prefs,
    dependencies: dependencies,
  ));
}
