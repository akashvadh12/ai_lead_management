import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/app/app_config.dart';

void main() {
  test('AppConfig defaults API base URL to brieflyai.resiliencesoft.com', () {
    expect(AppConfig.defaultApiBaseUrl, 'https://brieflyai.resiliencesoft.com');
    expect(AppConfig.resolvedApiBaseUrl(), 'https://brieflyai.resiliencesoft.com');
  });
}
