import 'package:resiliencesoft_briefly_ai/core/errors/app_exception.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('describeError collapses Data Connect 403 JSON dumps', () {
    const dump = '''
Received a status code of 403 with a message '{
  "error": {
    "code": 403,
    "message": "Permission denied on the service.",
    "status": "PERMISSION_DENIED",
    "details": [{"metadata": {"service": "firebasedataconnect.googleapis.com"}}]
  }
}'
''';
    final message = describeError(Exception(dump));
    expect(message.contains('{'), isFalse);
    expect(message.toLowerCase(), contains('data connect'));
    expect(message.length, lessThan(160));
  });
}
