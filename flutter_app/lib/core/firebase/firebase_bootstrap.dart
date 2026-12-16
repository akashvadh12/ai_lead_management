import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:flutter/foundation.dart';

import '../../app/app_config.dart';
import '../../firebase_options.dart';
import '../../generated/dataconnect/default.dart';

/// Result of Firebase initialisation, injected at startup.
class FirebaseStatus {
  const FirebaseStatus._({required this.isReady, this.usingEmulator = false, this.error});

  const FirebaseStatus.ready({bool usingEmulator = false})
      : this._(isReady: true, usingEmulator: usingEmulator);

  const FirebaseStatus.notConfigured(String error) : this._(isReady: false, error: error);

  final bool isReady;
  final bool usingEmulator;
  final String? error;
}

class FirebaseBootstrap {
  const FirebaseBootstrap._();

  static Future<FirebaseStatus> initialize() async {
    try {
      if (AppConfig.useEmulator) {
        await Firebase.initializeApp(options: _emulatorOptions());
        await _connectEmulators();
        return const FirebaseStatus.ready(usingEmulator: true);
      }
      await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
      return const FirebaseStatus.ready();
    } catch (error) {
      debugPrint('Firebase initialisation failed: $error');
      return FirebaseStatus.notConfigured(error.toString());
    }
  }

  static String get emulatorHost {
    if (AppConfig.emulatorHostOverride.isNotEmpty) return AppConfig.emulatorHostOverride;
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) return '10.0.2.2';
    return 'localhost';
  }

  static FirebaseOptions _emulatorOptions() {
    final platform = kIsWeb
        ? 'web'
        : switch (defaultTargetPlatform) {
            TargetPlatform.android => 'android',
            TargetPlatform.iOS => 'ios',
            _ => 'web',
          };
    return FirebaseOptions(
      apiKey: 'demo-api-key',
      appId: '1:000000000000:$platform:0000000000000000000000',
      messagingSenderId: '000000000000',
      projectId: AppConfig.emulatorProjectId,
      storageBucket: '${AppConfig.emulatorProjectId}.appspot.com',
      iosBundleId: 'com.resiliencesoft.brieflyai',
    );
  }

  static Future<void> _connectEmulators() async {
    final host = emulatorHost;
    await FirebaseAuth.instance.useAuthEmulator(host, AppConfig.authEmulatorPort);
    FirebaseFirestore.instance.useFirestoreEmulator(host, AppConfig.firestoreEmulatorPort);
    FirebaseFunctions.instanceFor(region: AppConfig.functionsRegion)
        .useFunctionsEmulator(host, AppConfig.functionsEmulatorPort);
    DefaultConnector.instance.dataConnect.useDataConnectEmulator(host, AppConfig.dataConnectEmulatorPort);
    await FirebaseStorage.instance.useStorageEmulator(host, AppConfig.storageEmulatorPort);
  }
}
