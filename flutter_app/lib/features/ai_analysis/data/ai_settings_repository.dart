import '../../../app/app_config.dart';
import '../../../core/network/api_client.dart';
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

/// AI preferences + masked BYOK key metadata via `/api/v1/ai/*`.
/// Plaintext keys never leave the server after save.
class AiSettingsRepository {
  AiSettingsRepository({
    ApiClient? api,
    SecretStore? secrets,
    Map<AiProvider, String>? environmentKeys,
  })  : _api = api,
        _secrets = secrets ?? MemorySecretStore(),
        _envKeys = environmentKeys ?? {AiProvider.gemini: AppConfig.geminiApiKey};

  final ApiClient? _api;
  final SecretStore _secrets;
  final Map<AiProvider, String> _envKeys;

  AiSettings _cached = const AiSettings();
  final Map<AiProvider, ({bool configured, String masked})> _maskedKeys = {};
  bool _syncedFromServer = false;

  static String _keyName(AiProvider p) => 'ai.${p.key}.apiKey';

  Future<void> syncFromSql() async {
    if (_api == null) return;
    try {
      final data = await _api.get('/ai/settings');
      _cached = AiSettings(
        provider: AiProvider.fromKey(asStr(data['provider'])),
        transcriptionModel: asStr(data['transcriptionModel']).trim(),
        analysisModel: asStr(data['analysisModel']).trim(),
        customBaseUrl: asStr(data['baseUrl']).trim(),
        speechModel: asStr(data['speechModel']).trim(),
      );
      _maskedKeys.clear();
      final keys = data['keys'];
      if (keys is Map) {
        for (final provider in AiProvider.values) {
          final row = keys[provider.key];
          if (row is Map) {
            final configured = row['configured'] == true;
            final masked = asStr(row['masked']);
            _maskedKeys[provider] = (configured: configured, masked: masked);
            if (configured) {
              // Keep a non-secret placeholder so older unit tests that inspect
              // SecretStore still see "something was configured".
              await _secrets.write(_keyName(provider), '__configured__');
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
    _maskedKeys.clear();
    _syncedFromServer = false;
    if (_secrets is MemorySecretStore) _secrets.values.clear();
  }

  AiSettings loadSettings() => _cached;

  Future<void> setProvider(AiProvider provider) async {
    _cached = _cached.copyWith(provider: provider);
    if (_api == null) return;
    try {
      await _api.patch('/ai/settings', {'provider': provider.key});
    } catch (_) {}
  }

  Future<void> saveSettings(AiSettings settings) async {
    _cached = settings;
    if (_api == null) return;
    try {
      await _api.patch('/ai/settings', {
        'provider': settings.provider.key,
        'baseUrl': settings.customBaseUrl.trim(),
        'transcriptionModel': settings.transcriptionModel.trim(),
        'analysisModel': settings.analysisModel.trim(),
        'speechModel': settings.speechModel.trim(),
      });
    } catch (_) {}
  }

  String environmentKey(AiProvider provider) => (_envKeys[provider] ?? '').trim();

  Future<String?> readUserKey(AiProvider provider) async {
    if (!_syncedFromServer && _api != null) {
      await syncFromSql();
    }
    // Never return plaintext from server; only local test/env paths may have one.
    final key = (await _secrets.read(_keyName(provider)))?.trim();
    if (key == null || key.isEmpty || key == '__configured__') return null;
    return key;
  }

  Future<void> saveUserKey(AiProvider provider, String key) async {
    final trimmed = key.trim();
    if (trimmed.isEmpty) return removeUserKey(provider);
    if (_api != null) {
      final res = await _api.put('/ai/keys/${provider.key}', {'apiKey': trimmed});
      _maskedKeys[provider] = (
        configured: true,
        masked: asStr(res['masked']),
      );
    } else {
      await _secrets.write(_keyName(provider), trimmed);
      _maskedKeys[provider] = (configured: true, masked: maskApiKey(trimmed));
    }
    await _secrets.write(_keyName(provider), '__configured__');
  }

  Future<void> removeUserKey(AiProvider provider) async {
    if (_api != null) {
      await _api.delete('/ai/keys/${provider.key}');
    }
    _maskedKeys[provider] = (configured: false, masked: '');
    await _secrets.delete(_keyName(provider));
  }

  String resolvedBaseUrl(AiSettings settings) {
    if (settings.provider == AiProvider.custom) return settings.customBaseUrl.trim();
    return settings.provider.defaultBaseUrl;
  }

  Future<ActiveAiKey> activeKey(AiProvider provider) async {
    if (!_syncedFromServer && _api != null) {
      await syncFromSql();
    }
    final userPlain = await readUserKey(provider);
    if (userPlain != null) {
      return ActiveAiKey(key: userPlain, source: AiKeySource.user);
    }
    final masked = _maskedKeys[provider];
    if (masked != null && masked.configured) {
      return ActiveAiKey.configuredMasked(masked: masked.masked, source: AiKeySource.user);
    }
    final env = environmentKey(provider);
    if (env.isNotEmpty) return ActiveAiKey(key: env, source: AiKeySource.environment);
    return const ActiveAiKey.none();
  }
}

String asStr(Object? v) => v is String ? v : '';
