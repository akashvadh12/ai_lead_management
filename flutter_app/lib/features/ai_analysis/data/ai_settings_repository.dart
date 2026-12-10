import '../../../core/network/api_client.dart';
import '../domain/ai_settings.dart';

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

/// Gemini key metadata and model preferences synced through the Next.js API.
/// Production keys are encrypted and never kept in device storage.
class AiSettingsRepository {
  AiSettingsRepository({ApiClient? api, SecretStore? secrets}) : _api = api, _secrets = secrets ?? MemorySecretStore();

  final ApiClient? _api;
  final SecretStore _secrets;
  AiSettings _cached = const AiSettings();
  ({bool configured, String masked})? _maskedKey;
  bool _syncedFromServer = false;

  static const _keyName = 'ai.gemini.apiKey';

  Future<void> syncFromSql() async {
    final api = _api;
    if (api == null) return;
    final data = await api.get('/ai/settings');
    _cached = AiSettings(
      transcriptionModel: asStr(data['transcriptionModel']).isNotEmpty
          ? asStr(data['transcriptionModel'])
          : AiSettings.defaultTranscriptionModel,
      analysisModel: asStr(data['analysisModel']).isNotEmpty ? asStr(data['analysisModel']) : AiSettings.defaultAnalysisModel,
    );
    final keys = data['keys'];
    final row = keys is Map ? keys['gemini'] : null;
    if (row is Map && row['configured'] == true) {
      _maskedKey = (configured: true, masked: asStr(row['masked']));
      await _secrets.write(_keyName, '__configured__');
    } else {
      _maskedKey = null;
      await _secrets.delete(_keyName);
    }
    _syncedFromServer = true;
  }

  void clearCache() {
    _cached = const AiSettings();
    _maskedKey = null;
    _syncedFromServer = false;
    if (_secrets is MemorySecretStore) _secrets.values.clear();
  }

  AiSettings loadSettings() => _cached;

  Future<void> saveSettings(AiSettings settings) async {
    _cached = settings;
    final api = _api;
    if (api == null) return;
    await api.patch('/ai/settings', {
      'provider': 'gemini',
      'transcriptionModel': settings.transcriptionModel.trim(),
      'analysisModel': settings.analysisModel.trim(),
    });
  }

  Future<String?> readUserKey(AiProvider provider, {bool forceRefresh = false}) async {
    if ((forceRefresh || !_syncedFromServer) && _api != null) await syncFromSql();
    return _maskedKey?.configured == true ? '__configured__' : null;
  }

  Future<void> saveUserKey(AiProvider provider, String key) async {
    final trimmed = key.trim();
    if (trimmed.isEmpty) return removeUserKey(provider);
    final api = _api;
    if (api != null) {
      final res = await api.put('/ai/keys/gemini', {'apiKey': trimmed});
      _maskedKey = (configured: true, masked: asStr(res['masked']));
      _syncedFromServer = true;
    } else {
      await _secrets.write(_keyName, trimmed);
      _maskedKey = (configured: true, masked: maskApiKey(trimmed));
    }
  }

  Future<void> removeUserKey(AiProvider provider) async {
    if (_api != null) await _api.delete('/ai/keys/gemini');
    _maskedKey = null;
    await _secrets.delete(_keyName);
  }

  Future<ActiveAiKey> activeKey(AiProvider provider, {bool forceRefresh = false}) async {
    if ((forceRefresh || !_syncedFromServer) && _api != null) await syncFromSql();
    final masked = _maskedKey;
    if (masked?.configured == true) return ActiveAiKey.configuredMasked(masked: masked!.masked);
    if (_api == null) {
      final key = await _secrets.read(_keyName);
      if (key != null && key.isNotEmpty) return ActiveAiKey.configuredMasked(masked: maskApiKey(key));
    }
    return const ActiveAiKey.none();
  }
}

String asStr(Object? value) => value is String ? value : '';
String maskApiKey(String key) => key.length <= 8 ? '••••••••' : '${key.substring(0, 4)}••••••${key.substring(key.length - 4)}';
