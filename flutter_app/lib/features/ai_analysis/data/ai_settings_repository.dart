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
  ({
    bool configured,
    String masked,
    List<String> maskedKeys,
    int manageableKeyCount,
    String? organizationId,
  })? _maskedKey;
  final List<String> _localKeys = [];
  bool _syncedFromServer = false;

  static const _keyName = 'ai.gemini.apiKey';

  Future<void> syncFromSql({String? orgId}) async {
    final api = _api;
    if (api == null) return;
    final query = (orgId != null && orgId.trim().isNotEmpty) ? {'orgId': orgId.trim()} : null;
    final data = await api.get('/ai/settings', query: query);
    _cached = AiSettings(
      transcriptionModel: asStr(data['transcriptionModel']).isNotEmpty
          ? asStr(data['transcriptionModel'])
          : AiSettings.defaultTranscriptionModel,
      analysisModel: asStr(data['analysisModel']).isNotEmpty ? asStr(data['analysisModel']) : AiSettings.defaultAnalysisModel,
    );
    final organizationId = asStr(data['organizationId']).isNotEmpty ? asStr(data['organizationId']) : null;
    final keys = data['keys'];
    final row = keys is Map ? keys['gemini'] : null;
    if (row is Map && row['configured'] == true) {
      final masked = asStr(row['masked']);
      final rawList = row['maskedList'];
      final maskedList = rawList is List
          ? rawList.map(asStr).where((s) => s.isNotEmpty).toList()
          : (masked.isNotEmpty ? [masked] : <String>[]);
      final rawManageable = row['manageableKeyCount'];
      final manageableKeyCount = rawManageable is int
          ? rawManageable
          : maskedList.length;
      _maskedKey = (
        configured: true,
        masked: masked.isNotEmpty ? masked : (maskedList.isNotEmpty ? maskedList.first : ''),
        maskedKeys: maskedList,
        manageableKeyCount: manageableKeyCount,
        organizationId: organizationId,
      );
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
    _localKeys.clear();
    _syncedFromServer = false;
    if (_secrets is MemorySecretStore) _secrets.values.clear();
  }

  AiSettings loadSettings() => _cached;

  Future<void> saveSettings(AiSettings settings, {String? orgId}) async {
    _cached = settings;
    final api = _api;
    if (api == null) return;
    final path = (orgId != null && orgId.trim().isNotEmpty)
        ? '/ai/settings?orgId=${Uri.encodeQueryComponent(orgId.trim())}'
        : '/ai/settings';
    await api.patch(path, {
      'provider': 'gemini',
      'transcriptionModel': settings.transcriptionModel.trim(),
      'analysisModel': settings.analysisModel.trim(),
    });
  }

  Future<String?> readUserKey(AiProvider provider, {bool forceRefresh = false, String? orgId}) async {
    if ((forceRefresh || !_syncedFromServer) && _api != null) await syncFromSql(orgId: orgId);
    return _maskedKey?.configured == true ? '__configured__' : null;
  }

  Future<void> saveUserKey(AiProvider provider, String key, {String? orgId}) async {
    final trimmed = key.trim();
    if (trimmed.isEmpty) return removeUserKey(provider, orgId: orgId);
    final api = _api;
    if (api != null) {
      await api.put('/ai/keys/gemini', {
        'action': 'add',
        'apiKey': trimmed,
        if (orgId != null && orgId.trim().isNotEmpty) 'orgId': orgId.trim(),
      });
      await syncFromSql(orgId: orgId);
    } else {
      if (!_localKeys.contains(trimmed)) _localKeys.add(trimmed);
      await _secrets.write(_keyName, _localKeys.join('\n'));
      _syncLocalMasked();
    }
  }

  Future<void> addUserKey(AiProvider provider, String key, {String? orgId}) =>
      saveUserKey(provider, key, orgId: orgId);

  Future<void> removeUserKeyAt(AiProvider provider, int index, {String? orgId}) async {
    final api = _api;
    if (api != null) {
      await api.put('/ai/keys/gemini', {
        'action': 'remove',
        'index': index,
        if (orgId != null && orgId.trim().isNotEmpty) 'orgId': orgId.trim(),
      });
      await syncFromSql(orgId: orgId);
    } else {
      if (index >= 0 && index < _localKeys.length) {
        _localKeys.removeAt(index);
        if (_localKeys.isEmpty) {
          _maskedKey = null;
          await _secrets.delete(_keyName);
        } else {
          await _secrets.write(_keyName, _localKeys.join('\n'));
          _syncLocalMasked();
        }
      }
    }
  }

  Future<void> reorderUserKeys(AiProvider provider, List<int> order, {String? orgId}) async {
    final api = _api;
    if (api != null) {
      await api.put('/ai/keys/gemini', {
        'action': 'reorder',
        'order': order,
        if (orgId != null && orgId.trim().isNotEmpty) 'orgId': orgId.trim(),
      });
      await syncFromSql(orgId: orgId);
    } else if (order.length == _localKeys.length) {
      final reordered = [for (final i in order) _localKeys[i]];
      _localKeys
        ..clear()
        ..addAll(reordered);
      await _secrets.write(_keyName, _localKeys.join('\n'));
      _syncLocalMasked();
    }
  }

  Future<void> removeUserKey(AiProvider provider, {String? orgId}) async {
    final api = _api;
    if (api != null) {
      final path = (orgId != null && orgId.trim().isNotEmpty)
          ? '/ai/keys/gemini?orgId=${Uri.encodeQueryComponent(orgId.trim())}'
          : '/ai/keys/gemini';
      await api.delete(path);
    }
    _localKeys.clear();
    _maskedKey = null;
    await _secrets.delete(_keyName);
  }

  void _syncLocalMasked() {
    final maskedList = _localKeys.map(maskApiKey).toList();
    _maskedKey = maskedList.isEmpty
        ? null
        : (
            configured: true,
            masked: maskedList.first,
            maskedKeys: maskedList,
            manageableKeyCount: maskedList.length,
            organizationId: null,
          );
  }

  Future<ActiveAiKey> activeKey(AiProvider provider, {bool forceRefresh = false, String? orgId}) async {
    if ((forceRefresh || !_syncedFromServer) && _api != null) await syncFromSql(orgId: orgId);
    final masked = _maskedKey;
    if (masked?.configured == true) {
      return ActiveAiKey.configuredMasked(
        masked: masked!.masked,
        maskedKeys: masked.maskedKeys,
        manageableKeyCount: masked.manageableKeyCount,
        organizationId: masked.organizationId,
      );
    }
    if (_api == null) {
      final key = await _secrets.read(_keyName);
      if (key != null && key.isNotEmpty) {
        final parts = key.split('\n').map((e) => e.trim()).where((e) => e.isNotEmpty).toList();
        if (parts.isNotEmpty) {
          final maskedList = parts.map(maskApiKey).toList();
          return ActiveAiKey.configuredMasked(
            masked: maskedList.first,
            maskedKeys: maskedList,
            manageableKeyCount: maskedList.length,
          );
        }
      }
    }
    return const ActiveAiKey.none();
  }
}

String asStr(Object? value) => value is String ? value : '';
String maskApiKey(String key) => key.length <= 8 ? '••••••••' : '${key.substring(0, 4)}••••••${key.substring(key.length - 4)}';
