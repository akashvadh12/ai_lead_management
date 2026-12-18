import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/data/ai_settings_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/ai_settings.dart';

void main() {
  test('AiSettingsRepository supports adding, reordering (up/down), and removing multiple keys', () async {
    final repo = AiSettingsRepository(secrets: MemorySecretStore());

    await repo.addUserKey(AiProvider.gemini, 'AIzaSyFIRST-KEY-1111');
    await repo.addUserKey(AiProvider.gemini, 'AIzaSySECOND-KEY-2222');
    await repo.addUserKey(AiProvider.gemini, 'AIzaSyTHIRD-KEY-3333');

    var active = await repo.activeKey(AiProvider.gemini);
    expect(active.isConfigured, isTrue);
    expect(active.keyCount, 3);
    expect(active.manageableKeyCount, 3);
    expect(active.maskedKeys, [
      'AIza••••••1111',
      'AIza••••••2222',
      'AIza••••••3333',
    ]);

    // Move index 2 up to index 1 -> order [0, 2, 1]
    await repo.reorderUserKeys(AiProvider.gemini, [0, 2, 1]);
    active = await repo.activeKey(AiProvider.gemini);
    expect(active.maskedKeys, [
      'AIza••••••1111',
      'AIza••••••3333',
      'AIza••••••2222',
    ]);

    // Remove index 1 (THIRD)
    await repo.removeUserKeyAt(AiProvider.gemini, 1);
    active = await repo.activeKey(AiProvider.gemini);
    expect(active.keyCount, 2);
    expect(active.maskedKeys, [
      'AIza••••••1111',
      'AIza••••••2222',
    ]);

    // Remove all
    await repo.removeUserKey(AiProvider.gemini);
    active = await repo.activeKey(AiProvider.gemini);
    expect(active.isConfigured, isFalse);
    expect(active.maskedKeys, isEmpty);
  });
}
