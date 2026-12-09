import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../domain/ai_exception.dart';
import '../domain/ai_settings.dart';
import 'openai_compat_client.dart';

/// Thin REST client for Anthropic Messages API.
class AnthropicClient {
  AnthropicClient({
    http.Client? httpClient,
    this.baseUrl = 'https://api.anthropic.com',
    this.maxRetries = 3,
    this.retryDelay = const Duration(seconds: 2),
    this.apiVersion = '2023-06-01',
  }) : _http = httpClient ?? http.Client();

  final http.Client _http;
  final String baseUrl;
  final int maxRetries;
  final Duration retryDelay;
  final String apiVersion;

  Map<String, String> _headers(String apiKey) => {
        'x-api-key': apiKey,
        'anthropic-version': apiVersion,
        'Content-Type': 'application/json',
      };

  Future<CompatTextResponse> createMessage({
    required String apiKey,
    required String model,
    String? system,
    required String user,
    double? temperature,
    int maxTokens = 8192,
    Duration timeout = const Duration(minutes: 5),
  }) async {
    final payload = <String, dynamic>{
      'model': model,
      'max_tokens': maxTokens,
      if (system != null && system.isNotEmpty) 'system': system,
      'messages': [
        {'role': 'user', 'content': user},
      ],
      if (temperature != null) 'temperature': temperature,
    };
    final res = await _send(
      () => _http.post(
        Uri.parse('${baseUrl.replaceAll(RegExp(r'/+$'), '')}/v1/messages'),
        headers: _headers(apiKey),
        body: jsonEncode(payload),
      ),
      apiKey,
      timeout: timeout,
    );
    return _parse(res.body, apiKey);
  }

  /// Curated list — Anthropic has no list-models used here. Auth checked via [createMessage].
  List<AiModelInfo> curatedModels() => [
        for (final id in AiProvider.anthropic.fallbackModels) AiModelInfo(id: id, displayName: id),
      ];

  CompatTextResponse _parse(String body, String apiKey) {
    final json = _decodeObject(body);
    final content = json['content'] as List? ?? const [];
    final text = [
      for (final p in content)
        if (p is Map && p['type'] == 'text' && p['text'] is String) p['text'] as String,
    ].join();
    final stop = json['stop_reason']?.toString();
    if (text.trim().isEmpty) {
      throw AiException(
        AiErrorKind.invalidResponse,
        stop == null ? 'The AI provider returned an empty result.' : 'The AI provider stopped without a result ($stop).',
      );
    }
    return CompatTextResponse(text: text, finishReason: stop, model: json['model']?.toString());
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
          details: apiKey.isEmpty ? e.toString() : e.toString().replaceAll(apiKey, maskApiKey(apiKey)),
        );
      }
      if (!error.isRetryable || attempt >= maxAttempts) throw error;
      await Future<void>.delayed(retryDelay * (1 << (attempt - 1)));
    }
  }
}

Map<String, dynamic> _decodeObject(String body) {
  try {
    final decoded = jsonDecode(body);
    if (decoded is Map) return Map<String, dynamic>.from(decoded);
  } catch (_) {}
  throw const AiException(AiErrorKind.invalidResponse, 'Unexpected response from the AI service.');
}
