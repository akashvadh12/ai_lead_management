import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../app/app_config.dart';
import '../domain/ai_settings.dart';

/// Minimal secret storage interface so key handling can be unit-tested.
abstract class SecretStore {
  Future<String?> read(String key);
  Future<void> write(String key, String value);
  Future<void> delete(String key);
}

/// Keychain (iOS) / EncryptedSharedPreferences-Keystore (Android) / WebCrypto (web).
class SecureSecretStore implements SecretStore {
  SecureSecretStore([FlutterSecureStorage? storage]) : _storage = storage ?? const FlutterSecureStorage();
  final FlutterSecureStorage _storage;

  @override
  Future<String?> read(String key) => _storage.read(key: key);
  @override
  Future<void> write(String key, String value) => _storage.write(key: key, value: value);
  @override
  Future<void> delete(String key) => _storage.delete(key: key);
}

class MemorySecretStore implements SecretStore {
  final Map<String, String> values = {};
  @override
  Future<String?> read(String key) async => values[key];
  @override
  Future<void> write(String key, String value) async => values[key] = value;
  @override
  Future<void> delete(String key) async => values.remove(key);
}

/// AI preferences are device-local: models/provider in SharedPreferences, the
/// user's own API key in secure storage. Nothing is written to Firestore, so
/// one member's key is never visible to the rest of the organisation.
///
/// Key precedence: the user's own key > the default key from `.env`.
class AiSettingsRepository {
  AiSettingsRepository({
    required SharedPreferences preferences,
    SecretStore? secrets,
    Map<AiProvider, String>? environmentKeys,
  })  : _prefs = preferences,
        _secrets = secrets ?? SecureSecretStore(),
        _envKeys = environmentKeys ?? {AiProvider.gemini: AppConfig.geminiApiKey};

  final SharedPreferences _prefs;
  final SecretStore _secrets;
  final Map<AiProvider, String> _envKeys;

  static const _providerPref = 'ai.provider';
  static String _modelPref(AiProvider p, String use) => 'ai.${p.key}.model.$use';
  static String _keyName(AiProvider p) => 'ai.${p.key}.apiKey';

  AiSettings loadSettings() {
    final provider = AiProvider.fromKey(_prefs.getString(_providerPref));
    return AiSettings(
      provider: provider,
      transcriptionModel: _prefs.getString(_modelPref(provider, 'transcription')) ?? AiSettings.defaultModel,
      analysisModel: _prefs.getString(_modelPref(provider, 'analysis')) ?? AiSettings.defaultModel,
    );
  }

  Future<void> saveSettings(AiSettings settings) async {
    await _prefs.setString(_providerPref, settings.provider.key);
    await _prefs.setString(_modelPref(settings.provider, 'transcription'), settings.transcriptionModel.trim());
    await _prefs.setString(_modelPref(settings.provider, 'analysis'), settings.analysisModel.trim());
  }

  String environmentKey(AiProvider provider) => (_envKeys[provider] ?? '').trim();

  Future<String?> readUserKey(AiProvider provider) async {
    final key = (await _secrets.read(_keyName(provider)))?.trim();
    return key == null || key.isEmpty ? null : key;
  }

  Future<void> saveUserKey(AiProvider provider, String key) async {
    final trimmed = key.trim();
    if (trimmed.isEmpty) return removeUserKey(provider);
    await _secrets.write(_keyName(provider), trimmed);
  }

  Future<void> removeUserKey(AiProvider provider) => _secrets.delete(_keyName(provider));

  /// The key the AI layer should use right now.
  Future<ActiveAiKey> activeKey(AiProvider provider) async {
    final user = await readUserKey(provider);
    if (user != null) return ActiveAiKey(key: user, source: AiKeySource.user);
    final env = environmentKey(provider);
    if (env.isNotEmpty) return ActiveAiKey(key: env, source: AiKeySource.environment);
    return const ActiveAiKey.none();
  }
}
