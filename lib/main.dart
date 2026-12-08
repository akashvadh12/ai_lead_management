import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app/app.dart';
import 'core/firebase/app_dependencies.dart';
import 'core/firebase/firebase_bootstrap.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final status = await FirebaseBootstrap.initialize();
  final prefs = await SharedPreferences.getInstance();
  runApp(App(
    status: status,
    preferences: prefs,
    dependencies: status.isReady ? AppDependencies.firebase(prefs) : null,
  ));
}
