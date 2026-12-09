import 'package:cloud_functions/cloud_functions.dart';

/// Thin abstraction over Cloud Functions callables so repositories can be
/// unit-tested without a Firebase backend.
abstract class CallableClient {
  Future<Map<String, dynamic>> call(String name, Map<String, dynamic> data);
}

class FirebaseCallableClient implements CallableClient {
  FirebaseCallableClient(this._functions);

  final FirebaseFunctions _functions;

  @override
  Future<Map<String, dynamic>> call(String name, Map<String, dynamic> data) async {
    final result = await _functions.httpsCallable(name).call<Object?>(data);
    final value = result.data;
    if (value is Map) return Map<String, dynamic>.from(value);
    return <String, dynamic>{};
  }
}
