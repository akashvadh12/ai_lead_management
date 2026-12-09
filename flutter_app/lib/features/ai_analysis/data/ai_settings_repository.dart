import '../../../app/app_config.dart';
import '../../../core/firebase/callable_client.dart';
import '../../../generated/dataconnect/default.dart';
import '../domain/ai_settings.dart';

/// Minimal secret storage interface so key handling can be unit-tested.
abstract class SecretStore {
  Future<String?> read(String key);
  Future<void> write(String key, String value);
  Future<void> delete(String key);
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

/// AI preferences and encrypted BYOK keys managed in Firebase SQL Connect
/// (no Hive, no SharedPreferences). Keys are AES-256-GCM encrypted with a
/// per-record salt + userId via Cloud Functions.
class AiSettingsRepository {
  AiSettingsRepository({
    CallableClient? callable,
    DefaultConnector? connector,
    SecretStore? secrets,
    Map<AiProvider, String>? environmentKeys,
  })  : _callable = callable,
        _connector = connector,
        _secrets = secrets ?? MemorySecretStore(),
        _envKeys = environmentKeys ?? {AiProvider.gemini: AppConfig.geminiApiKey};

  final CallableClient? _callable;
  final DefaultConnector? _connector;
  final SecretStore _secrets;
  final Map<AiProvider, String> _envKeys;

  AiSettings _cached = const AiSettings();
  bool _syncedFromServer = false;

  static String _keyName(AiProvider p) => 'ai.${p.key}.apiKey';

  Future<void> syncFromSql() async {
    if (_connector == null && _callable == null) return;
    try {
      final dc = _connector ?? DefaultConnector.instance;
      final profileRes = await dc.getMyProfile().execute();
      final p = profileRes.data.userProfile;
      if (p != null) {
        _cached = AiSettings(
          provider: AiProvider.fromKey(p.aiProvider),
          transcriptionModel: p.aiTranscriptionModel.trim(),
          analysisModel: p.aiAnalysisModel.trim(),
          customBaseUrl: p.aiBaseUrl.trim(),
          speechModel: p.aiSpeechModel.trim(),
        );
      }
      if (_callable != null) {
        final res = await _callable.call('getDecryptedApiKeys', {});
        final keys = res['keys'];
        if (keys is Map) {
          for (final provider in AiProvider.values) {
            final v = keys[provider.key];
            if (v is String && v.trim().isNotEmpty) {
              await _secrets.write(_keyName(provider), v.trim());
            } else {
              await _secrets.delete(_keyName(provider));
            }
          }
        }
      }
      _syncedFromServer = true;
    } catch (_) {}
  }

  void clearCache() {
    _cached = const AiSettings();
    _syncedFromServer = false;
    if (_secrets is MemorySecretStore) _secrets.values.clear();
  }

  AiSettings loadSettings() => _cached;

  Future<void> setProvider(AiProvider provider) async {
    _cached = _cached.copyWith(provider: provider);
    if (_connector == null && _callable == null) return;
    try {
      final dc = _connector ?? DefaultConnector.instance;
      await (dc.updateMyPreferences()..aiProvider(provider.key)).execute();
    } catch (_) {}
  }

  Future<void> saveSettings(AiSettings settings) async {
    _cached = settings;
    if (_connector == null && _callable == null) return;
    try {
      final dc = _connector ?? DefaultConnector.instance;
      final builder = dc.updateMyPreferences()
        ..aiProvider(settings.provider.key)
        ..aiBaseUrl(settings.customBaseUrl.trim())
        ..aiTranscriptionModel(settings.transcriptionModel.trim())
        ..aiAnalysisModel(settings.analysisModel.trim())
        ..aiSpeechModel(settings.speechModel.trim());
      await builder.execute();
    } catch (_) {}
  }

  String environmentKey(AiProvider provider) => (_envKeys[provider] ?? '').trim();

  Future<String?> readUserKey(AiProvider provider) async {
    if (!_syncedFromServer && (_connector != null || _callable != null)) {
      await syncFromSql();
    }
    final key = (await _secrets.read(_keyName(provider)))?.trim();
    return key == null || key.isEmpty ? null : key;
  }

  Future<void> saveUserKey(AiProvider provider, String key) async {
    final trimmed = key.trim();
    if (trimmed.isEmpty) return removeUserKey(provider);
    if (_callable != null) {
      await _callable.call('saveUserApiKey', {'provider': provider.key, 'apiKey': trimmed});
    }
    await _secrets.write(_keyName(provider), trimmed);
  }

  Future<void> removeUserKey(AiProvider provider) async {
    if (_callable != null) {
      await _callable.call('deleteUserApiKey', {'provider': provider.key});
    }
    await _secrets.delete(_keyName(provider));
  }

  String resolvedBaseUrl(AiSettings settings) {
    if (settings.provider == AiProvider.custom) return settings.customBaseUrl.trim();
    return settings.provider.defaultBaseUrl;
  }

  Future<ActiveAiKey> activeKey(AiProvider provider) async {
    final user = await readUserKey(provider);
    if (user != null) return ActiveAiKey(key: user, source: AiKeySource.user);
    final env = environmentKey(provider);
    if (env.isNotEmpty) return ActiveAiKey(key: env, source: AiKeySource.environment);
    return const ActiveAiKey.none();
  }
}
