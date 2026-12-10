import '../../../core/errors/app_exception.dart';

/// Why an AI request failed. Drives the user-facing message and whether a
/// retry makes sense.
enum AiErrorKind {
  missingKey,
  invalidKey,
  permissionDenied,
  quotaExceeded,
  modelNotFound,
  unsupportedFile,
  fileTooLarge,
  badRequest,
  blocked,
  responseTooLong,
  invalidResponse,
  unavailable,
  network,
  timeout,
  unknown,
}

/// Error raised by the AI layer. Extends [AppException] so the existing
/// `describeError` / `runGuarded` helpers show [message] directly.
class AiException extends AppException {
  const AiException(this.kind, super.message, {this.statusCode, this.details});

  final AiErrorKind kind;
  final int? statusCode;

  /// Raw provider message (never contains the API key).
  final String? details;

  bool get isRetryable =>
      kind == AiErrorKind.unavailable || kind == AiErrorKind.network || kind == AiErrorKind.timeout;

  @override
  String toString() => 'AiException($kind, $statusCode): $message';
}
