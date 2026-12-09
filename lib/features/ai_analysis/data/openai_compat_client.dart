import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../domain/ai_exception.dart';
import '../domain/ai_settings.dart';

/// Text returned by an OpenAI-compatible chat/completions call.
class CompatTextResponse {
  const CompatTextResponse({required this.text, this.finishReason, this.model});
  final String text;
  final String? finishReason;
  final String? model;
}

/// Thin REST client for OpenAI-compatible APIs (OpenAI, Groq, Grok, custom).
class OpenAiCompatClient {
  OpenAiCompatClient({
    http.Client? httpClient,
    this.maxRetries = 3,
    this.retryDelay = const Duration(seconds: 2),
  }) : _http = httpClient ?? http.Client();

  final http.Client _http;
  final int maxRetries;
  final Duration retryDelay;

  Uri _uri(String baseUrl, String path) {
    final base = baseUrl.trim().replaceAll(RegExp(r'/+$'), '');
    final p = path.startsWith('/') ? path : '/$path';
    return Uri.parse('$base$p');
  }

  Map<String, String> _headers(String apiKey) => {
        'Authorization': 'Bearer $apiKey',
        'Content-Type': 'application/json',
      };

  Future<List<AiModelInfo>> listModels({required String apiKey, required String baseUrl}) async {
    final res = await _send(
      () => _http.get(_uri(baseUrl, '/models'), headers: _headers(apiKey)),
      apiKey,
      timeout: const Duration(seconds: 30),
    );
    final body = _decodeObject(res.body);
    final data = body['data'] as List? ?? const [];
    final models = <AiModelInfo>[];
    for (final m in data) {
      if (m is! Map) continue;
      final id = m['id']?.toString() ?? '';
      if (id.isEmpty) continue;
      models.add(AiModelInfo(id: id, displayName: id));
    }
    models.sort((a, b) => a.id.compareTo(b.id));
    return models;
  }

  Future<CompatTextResponse> chatCompletions({
    required String apiKey,
    required String baseUrl,
    required String model,
    String? system,
    required String user,
    bool jsonObject = false,
    double? temperature,
    int? maxTokens,
    Duration timeout = const Duration(minutes: 5),
  }) async {
    final messages = <Map<String, String>>[
      if (system != null && system.isNotEmpty) {'role': 'system', 'content': system},
      {'role': 'user', 'content': user},
    ];
    final payload = <String, dynamic>{
      'model': model,
      'messages': messages,
      if (temperature != null) 'temperature': temperature,
      if (maxTokens != null) 'max_tokens': maxTokens,
      if (jsonObject) 'response_format': {'type': 'json_object'},
    };
    final res = await _send(
      () => _http.post(_uri(baseUrl, '/chat/completions'), headers: _headers(apiKey), body: jsonEncode(payload)),
      apiKey,
      timeout: timeout,
    );
    return _parseChat(res.body, apiKey);
  }

  /// Speech-to-text via `/audio/transcriptions` (Whisper). Returns timed
  /// segments in the spoken language; Whisper does not label speakers.
  Future<({String language, String text, List<({double start, double end, String text})> segments})> transcribe({
    required String apiKey,
    required String baseUrl,
    required String model,
    required List<int> bytes,
    required String fileName,
    Duration timeout = const Duration(minutes: 10),
  }) async {
    final res = await _send(
      () async {
        final req = http.MultipartRequest('POST', _uri(baseUrl, '/audio/transcriptions'))
          ..headers['Authorization'] = 'Bearer $apiKey'
          ..fields['model'] = model
          ..fields['response_format'] = 'verbose_json'
          ..fields['temperature'] = '0'
          ..files.add(http.MultipartFile.fromBytes('file', bytes, filename: fileName));
        return http.Response.fromStream(await _http.send(req));
      },
      apiKey,
      timeout: timeout,
    );
    final json = _decodeObject(res.body);
    final segments = <({double start, double end, String text})>[];
    for (final s in json['segments'] as List? ?? const []) {
      if (s is! Map) continue;
      final text = s['text']?.toString().trim() ?? '';
      if (text.isEmpty) continue;
      segments.add((
        start: (s['start'] as num?)?.toDouble() ?? 0,
        end: (s['end'] as num?)?.toDouble() ?? 0,
        text: text,
      ));
    }
    return (language: json['language']?.toString() ?? '', text: json['text']?.toString().trim() ?? '', segments: segments);
  }

  CompatTextResponse _parseChat(String body, String apiKey) {
    final json = _decodeObject(body);
    final choices = json['choices'] as List? ?? const [];
    if (choices.isEmpty) {
      throw const AiException(AiErrorKind.invalidResponse, 'The AI provider returned no result.');
    }
    final first = Map<String, dynamic>.from(choices.first as Map);
    final message = first['message'] as Map? ?? const {};
    final text = message['content']?.toString() ?? '';
    final finish = first['finish_reason']?.toString();
    if (text.trim().isEmpty) {
      throw AiException(
        AiErrorKind.invalidResponse,
        finish == null || finish == 'stop'
            ? 'The AI provider returned an empty result.'
            : 'The AI provider stopped without a result ($finish).',
      );
    }
    return CompatTextResponse(text: text, finishReason: finish, model: json['model']?.toString());
  }

  Future<http.Response> _send(
    Future<http.Response> Function() request,
    String apiKey, {
    required Duration timeout,
    int? retries,
  }) async {
    final maxAttempts = (retries ?? maxRetries) + 1;
    for (var attempt = 1;; attempt++) {
      AiException error;
      try {
        final res = await request().timeout(timeout);
        if (res.statusCode >= 200 && res.statusCode < 300) return res;
        error = mapOpenAiCompatError(res.statusCode, res.body, apiKey: apiKey);
      } on AiException {
        rethrow;
      } on TimeoutException {
        error = const AiException(AiErrorKind.timeout, 'The AI request timed out. Check your connection and try again.');
      } catch (e) {
        error = AiException(
          AiErrorKind.network,
          'Could not reach the AI service. Check your internet connection and try again.',
          details: _redact(e.toString(), apiKey),
        );
      }
      if (!error.isRetryable || attempt >= maxAttempts) throw error;
      await Future<void>.delayed(retryDelay * (1 << (attempt - 1)));
    }
  }
}

AiException mapOpenAiCompatError(int statusCode, String body, {String apiKey = ''}) {
  String message = '';
  try {
    final decoded = jsonDecode(body);
    if (decoded is Map) {
      final err = decoded['error'];
      if (err is Map) {
        message = err['message']?.toString() ?? err['code']?.toString() ?? '';
      } else if (err is String) {
        message = err;
      } else {
        message = decoded['message']?.toString() ?? '';
      }
    }
  } catch (_) {
    message = body.length > 300 ? body.substring(0, 300) : body;
  }
  final details = _redact(message, apiKey);
  final lower = details.toLowerCase();

  if (statusCode == 401 || lower.contains('invalid api key') || lower.contains('incorrect api key') || lower.contains('authentication')) {
    return AiException(
      AiErrorKind.invalidKey,
      'The AI API key is invalid or expired. Update it in Settings → AI management.',
      statusCode: statusCode,
      details: details,
    );
  }
  if (statusCode == 403) {
    return AiException(
      AiErrorKind.permissionDenied,
      'This API key is not allowed to use this provider${details.isEmpty ? '' : ': $details'}',
      statusCode: statusCode,
      details: details,
    );
  }
  if (statusCode == 429) {
    return AiException(
      AiErrorKind.quotaExceeded,
      'AI quota or rate limit reached. Wait a minute and try again, or use another key or model.',
      statusCode: statusCode,
      details: details,
    );
  }
  if (statusCode == 404) {
    return AiException(
      AiErrorKind.modelNotFound,
      'The selected AI model was not found or is not available for this key. Choose another model in Settings → AI management.',
      statusCode: statusCode,
      details: details,
    );
  }
  if (statusCode == 400) {
    return AiException(AiErrorKind.badRequest, 'The AI request was rejected: $details', statusCode: statusCode, details: details);
  }
  if (statusCode >= 500) {
    return AiException(
      AiErrorKind.unavailable,
      'The AI service is busy or unavailable right now. Try again in a moment${details.isEmpty ? '' : ' ($details)'}',
      statusCode: statusCode,
      details: details,
    );
  }
  return AiException(
    AiErrorKind.unknown,
    'AI request failed ($statusCode)${details.isEmpty ? '' : ': $details'}',
    statusCode: statusCode,
    details: details,
  );
}

Map<String, dynamic> _decodeObject(String body) {
  try {
    final decoded = jsonDecode(body);
    if (decoded is Map) return Map<String, dynamic>.from(decoded);
  } catch (_) {}
  throw const AiException(AiErrorKind.invalidResponse, 'Unexpected response from the AI service.');
}

String _redact(String text, String apiKey) => apiKey.isEmpty ? text : text.replaceAll(apiKey, maskApiKey(apiKey));
