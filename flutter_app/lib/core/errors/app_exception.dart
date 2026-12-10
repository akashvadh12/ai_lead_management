import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';

/// Converts SDK exceptions into short, user-facing messages.
String describeError(Object error) {
  if (error is FirebaseAuthException) {
    return switch (error.code) {
      'invalid-email' => 'That email address is not valid.',
      'user-disabled' => 'This account has been disabled.',
      'user-not-found' || 'wrong-password' || 'invalid-credential' => 'Incorrect email or password.',
      'email-already-in-use' => 'An account already exists for that email.',
      'weak-password' => 'Choose a stronger password (at least 8 characters).',
      'too-many-requests' => 'Too many attempts. Please wait a moment and try again.',
      'network-request-failed' => 'Network error. Check your connection and try again.',
      'requires-recent-login' => 'Please sign in again to continue.',
      _ => _short(error.message) ?? 'Authentication failed (${error.code}).',
    };
  }
  if (error is FirebaseFunctionsException) {
    final message = error.message;
    return switch (error.code) {
      'unauthenticated' => 'Please sign in again.',
      'permission-denied' => _short(message) ?? 'You do not have permission to do that.',
      'unavailable' => 'Service unavailable. Check your connection and try again.',
      // An undeployed callable reports NOT_FOUND / INTERNAL with no useful text.
      'not-found' || 'internal' || 'unimplemented' =>
        'This action needs Cloud Functions, which are not enabled for this workspace (Firebase Blaze plan required).',
      _ => _short(message) ?? 'Request failed (${error.code}).',
    };
  }
  if (error is FirebaseException) {
    return switch (error.code) {
      'permission-denied' => 'You do not have permission to access this.',
      'unavailable' => 'Service unavailable. Check your connection and try again.',
      'not-found' => 'The item no longer exists.',
      'failed-precondition' => _short(error.message) ?? 'The request could not be completed (missing index?).',
      _ => _short(error.message) ?? 'Something went wrong (${error.code}).',
    };
  }
  if (error is AppException) return _short(error.message) ?? error.message;
  // Data Connect / HTTP clients often throw bare Exceptions with a JSON dump.
  final raw = error.toString();
  if (RegExp(r'403|permission_denied|PERMISSION_DENIED|ACCESS_DENIED', caseSensitive: false).hasMatch(raw)) {
    return _short(raw) ?? 'Permission denied.';
  }
  return 'Something went wrong. Please try again.';
}

/// Collapses SDK/HTTP dumps into one short line users can read.
String? _short(String? raw) {
  if (raw == null) return null;
  final text = raw.trim();
  if (text.isEmpty) return null;
  final lower = text.toLowerCase();
  if (lower.contains('permission_denied') ||
      lower.contains('permission denied') ||
      lower.contains('access_denied') ||
      RegExp(r'\b403\b').hasMatch(text)) {
    if (lower.contains('firebasedataconnect') || lower.contains('data connect')) {
      return 'Data Connect permission denied. Check the Firebase project, API enablement, and App Check.';
    }
    return 'Permission denied.';
  }
  if (text.length <= 180 && !text.contains('\n{') && !text.contains('"error"')) return text;
  // Truncate JSON / multi-line dumps.
  final firstLine = text.split(RegExp(r'[\r\n]+')).first.trim();
  if (firstLine.length <= 180) return firstLine;
  return '${firstLine.substring(0, 177)}…';
}

class AppException implements Exception {
  const AppException(this.message, {this.statusCode, this.code});
  final String message;
  final int? statusCode;
  final String? code;
  @override
  String toString() => message;
}
