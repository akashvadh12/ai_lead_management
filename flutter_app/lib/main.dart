import 'package:flutter/material.dart';

import 'app/app.dart';
import 'core/firebase/app_dependencies.dart';
import 'core/firebase/firebase_bootstrap.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final status = await FirebaseBootstrap.initialize();
  final dependencies = status.isReady ? await AppDependencies.firebase() : null;
  runApp(App(
    status: status,
    dependencies: dependencies,
  ));
}
