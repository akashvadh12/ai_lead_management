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
      _ => error.message ?? 'Authentication failed (${error.code}).',
    };
  }
  if (error is FirebaseFunctionsException) {
    final message = error.message;
    return switch (error.code) {
      'unauthenticated' => 'Please sign in again.',
      'permission-denied' => message ?? 'You do not have permission to do that.',
      'unavailable' => 'Service unavailable. Check your connection and try again.',
      // An undeployed callable reports NOT_FOUND / INTERNAL with no useful text.
      'not-found' || 'internal' || 'unimplemented' =>
        'This action needs Cloud Functions, which are not enabled for this workspace (Firebase Blaze plan required).',
      _ => message ?? 'Request failed (${error.code}).',
    };
  }
  if (error is FirebaseException) {
    return switch (error.code) {
      'permission-denied' => 'You do not have permission to access this.',
      'unavailable' => 'Service unavailable. Check your connection and try again.',
      'not-found' => 'The item no longer exists.',
      'failed-precondition' => error.message ?? 'The request could not be completed (missing index?).',
      _ => error.message ?? 'Something went wrong (${error.code}).',
    };
  }
  if (error is AppException) return error.message;
  return 'Something went wrong. Please try again.';
}

class AppException implements Exception {
  const AppException(this.message, {this.statusCode, this.code});
  final String message;
  final int? statusCode;
  final String? code;
  @override
  String toString() => message;
}
