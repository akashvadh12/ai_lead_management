import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:hive/hive.dart';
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

/// AI preferences are device-local: models/provider/baseUrl in Hive, the
/// user's own API key in secure storage. Nothing is written to Firestore.
///
/// Key precedence: the user's own key > the default key from `.env`.
class AiSettingsRepository {
  AiSettingsRepository({
    required Box box,
    SecretStore? secrets,
    Map<AiProvider, String>? environmentKeys,
  })  : _box = box,
        _secrets = secrets ?? SecureSecretStore(),
        _envKeys = environmentKeys ?? {AiProvider.gemini: AppConfig.geminiApiKey};

  static const boxName = 'ai_settings';

  static const _providerKey = 'ai.provider';
  static const _customBaseUrlKey = 'ai.custom.baseUrl';
  static const _migratedKey = 'ai.migratedFromPrefs';

  final Box _box;
  final SecretStore _secrets;
  final Map<AiProvider, String> _envKeys;

  static String _modelKey(AiProvider p, String use) => 'ai.${p.key}.model.$use';
  static String _speechModelKey(AiProvider p) => 'ai.${p.key}.model.speech';
  static String _keyName(AiProvider p) => 'ai.${p.key}.apiKey';

  static Future<Box> openBox() => Hive.openBox(boxName);

  /// One-shot copy of legacy SharedPreferences AI keys into Hive.
  Future<void> migrateFromSharedPreferences(SharedPreferences prefs) async {
    if (_box.get(_migratedKey) == true) return;
    final provider = prefs.getString(_providerKey);
    if (provider != null) await _box.put(_providerKey, provider);
    for (final p in AiProvider.values) {
      for (final use in ['transcription', 'analysis']) {
        final v = prefs.getString(_modelKey(p, use));
        if (v != null) await _box.put(_modelKey(p, use), v);
      }
    }
    await _box.put(_migratedKey, true);
  }

  AiSettings loadSettings() {
    final provider = AiProvider.fromKey(_box.get(_providerKey) as String?);
    // STT is Gemini-only — always read the Gemini transcription model slot.
    // Empty until a key loads live models (no baked-in default forced here).
    final transcriptionRaw = (_box.get(_modelKey(AiProvider.gemini, 'transcription')) as String?)?.trim() ?? '';
    final analysisRaw = (_box.get(_modelKey(provider, 'analysis')) as String?)?.trim() ?? '';
    return AiSettings(
      provider: provider,
      transcriptionModel: transcriptionRaw,
      analysisModel: analysisRaw,
      customBaseUrl: (_box.get(_customBaseUrlKey) as String?)?.trim() ?? '',
      speechModel: (_box.get(_speechModelKey(provider)) as String?)?.trim() ?? '',
    );
  }

  Future<void> setProvider(AiProvider provider) => _box.put(_providerKey, provider.key);

  Future<void> saveSettings(AiSettings settings) async {
    await _box.put(_providerKey, settings.provider.key);
    await _box.put(_modelKey(AiProvider.gemini, 'transcription'), settings.transcriptionModel.trim());
    await _box.put(_modelKey(settings.provider, 'analysis'), settings.analysisModel.trim());
    await _box.put(_customBaseUrlKey, settings.customBaseUrl.trim());
    await _box.put(_speechModelKey(settings.provider), settings.speechModel.trim());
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

  /// Resolved base URL for OpenAI-compat / Anthropic calls.
  String resolvedBaseUrl(AiSettings settings) {
    if (settings.provider == AiProvider.custom) return settings.customBaseUrl.trim();
    return settings.provider.defaultBaseUrl;
  }

  /// The key the AI layer should use right now.
  Future<ActiveAiKey> activeKey(AiProvider provider) async {
    final user = await readUserKey(provider);
    if (user != null) return ActiveAiKey(key: user, source: AiKeySource.user);
    final env = environmentKey(provider);
    if (env.isNotEmpty) return ActiveAiKey(key: env, source: AiKeySource.environment);
    return const ActiveAiKey.none();
  }
}
