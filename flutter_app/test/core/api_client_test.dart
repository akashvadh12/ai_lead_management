import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:resiliencesoft_briefly_ai/core/errors/app_exception.dart';
import 'package:resiliencesoft_briefly_ai/core/network/api_client.dart';

void main() {
  test('ApiClient injects Bearer token and unwraps /api/v1 envelope', () async {
    String? capturedAuth;
    final mock = MockClient((req) async {
      capturedAuth = req.headers['Authorization'];
      expect(req.url.toString(), 'https://api.example.com/api/v1/leads?limit=10');
      return http.Response(
        jsonEncode({
          'ok': true,
          'data': {
            'items': [
              {'id': 'l1', 'name': 'Acme'},
            ],
          },
          'meta': {'requestId': 'req-1', 'nextCursor': '10'},
        }),
        200,
      );
    });

    final client = ApiClient(
      baseUrl: 'https://api.example.com/',
      tokenProvider: ({forceRefresh = false}) async => 'tok-123',
      httpClient: mock,
    );

    final res = await client.getPaged('/leads', query: {'limit': '10'});
    expect(capturedAuth, 'Bearer tok-123');
    expect((res.data['items'] as List).length, 1);
    expect(res.nextCursor, '10');
  });

  test('ApiClient retries once with forceRefresh=true on HTTP 401', () async {
    var calls = 0;
    final mock = MockClient((req) async {
      calls++;
      if (calls == 1) {
        expect(req.headers['Authorization'], 'Bearer stale-tok');
        return http.Response(
          jsonEncode({
            'ok': false,
            'error': {'code': 'UNAUTHENTICATED', 'message': 'Expired token'},
          }),
          401,
        );
      }
      expect(req.headers['Authorization'], 'Bearer fresh-tok');
      return http.Response(jsonEncode({'ok': true, 'data': {'ok': true}}), 200);
    });

    final client = ApiClient(
      baseUrl: 'https://api.example.com',
      tokenProvider: ({forceRefresh = false}) async => forceRefresh ? 'fresh-tok' : 'stale-tok',
      httpClient: mock,
    );

    final data = await client.get('/me');
    expect(calls, 2);
    expect(data['ok'], isTrue);
  });

  test('ApiClient maps error envelope to AppException cleanly', () async {
    final mock = MockClient((req) async => http.Response(
          jsonEncode({
            'ok': false,
            'error': {'code': 'FORBIDDEN', 'message': 'Missing permission leads.view'},
          }),
          403,
        ));

    final client = ApiClient(
      baseUrl: 'https://api.example.com',
      tokenProvider: ({forceRefresh = false}) async => 'tok',
      httpClient: mock,
    );

    await expectLater(
      () => client.get('/organizations/org1/leads'),
      throwsA(
        isA<AppException>()
            .having((e) => e.statusCode, 'statusCode', 403)
            .having((e) => e.code, 'code', 'FORBIDDEN')
            .having((e) => e.message, 'message', 'Missing permission leads.view'),
      ),
    );
  });
}
