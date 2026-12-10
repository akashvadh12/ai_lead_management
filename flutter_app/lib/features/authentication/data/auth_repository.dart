import 'package:firebase_auth/firebase_auth.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../../../core/network/api_client.dart';
import '../../../core/utils/firestore_utils.dart';
import '../domain/user_profile.dart';

/// Wraps Firebase Authentication and `/api/v1/me` profile endpoints.
class AuthRepository {
  AuthRepository(this._auth, this._api);

  final FirebaseAuth _auth;
  final ApiClient _api;

  Stream<User?> authStateChanges() => _auth.userChanges();

  User? get currentUser => _auth.currentUser;

  Future<void> signIn({required String email, required String password}) async {
    final credential = await _auth.signInWithEmailAndPassword(email: email.trim(), password: password);
    final user = credential.user;
    if (user != null) await ensureProfile(user);
  }

  Future<void> register({required String name, required String email, required String password}) async {
    final credential = await _auth.createUserWithEmailAndPassword(email: email.trim(), password: password);
    final user = credential.user!;
    await user.updateDisplayName(name.trim());
    // Send the verification email before profile/API setup so a backend
    // hiccup cannot leave a newly-created account without its verification link.
    await user.sendEmailVerification();
    await ensureProfile(user, name: name.trim());
  }

  static bool _googleReady = false;

  Future<bool> signInWithGoogle() async {
    final google = GoogleSignIn.instance;
    if (!_googleReady) {
      await google.initialize();
      _googleReady = true;
    }
    final GoogleSignInAccount account;
    try {
      account = await google.authenticate();
    } on GoogleSignInException catch (e) {
      if (e.code == GoogleSignInExceptionCode.canceled) return false;
      rethrow;
    }
    final idToken = account.authentication.idToken;
    if (idToken == null) throw StateError('Google did not return an ID token.');
    final credential = await _auth.signInWithCredential(GoogleAuthProvider.credential(idToken: idToken));
    final user = credential.user;
    if (user != null) await ensureProfile(user);
    return true;
  }

  /// Server `GET /me` upserts the SQL profile row when missing.
  Future<void> ensureProfile(User user, {String? name}) async {
    await _api.get('/me');
    if (name != null && name.trim().isNotEmpty) {
      await _api.patch('/me/preferences', {'name': name.trim()});
    }
    SqlSyncBus.instance.notify('profile');
  }

  UserProfile? _profileFromMe(Map<String, dynamic> data) {
    final p = data['profile'];
    if (p is! Map) return null;
    final map = Map<String, dynamic>.from(p);
    return UserProfile(
      id: asString(map['uid']),
      name: asString(map['name']),
      email: asString(map['email']),
      phone: asString(map['phone']),
      photoUrl: asNullableString(map['photoUrl']),
      themeMode: asString(map['themeMode'], 'system'),
      lastOrganizationId: asNullableString(map['activeOrganizationId']),
      createdAt: asDateTime(map['createdAt']),
      updatedAt: asDateTime(map['updatedAt']),
    );
  }

  Stream<UserProfile?> watchProfile(String uid) => watchSql<UserProfile?>(() async {
        final data = await _api.get('/me');
        return _profileFromMe(data);
      }, const ['profile']);

  Future<void> updateProfile({required String uid, required String name, required String phone}) async {
    await _api.patch('/me/preferences', {
      'name': name.trim(),
      'phone': phone.trim(),
    });
    await _auth.currentUser?.updateDisplayName(name.trim());
    SqlSyncBus.instance.notify('profile');
  }

  Future<void> setLastOrganization(String uid, String? organizationId) async {
    await _api.patch('/me/preferences', {'activeOrganizationId': organizationId});
    SqlSyncBus.instance.notify('profile');
  }

  Future<void> setThemeMode(String uid, String themeMode) async {
    await _api.patch('/me/preferences', {'themeMode': themeMode});
    SqlSyncBus.instance.notify('profile');
  }

  Future<void> sendPasswordReset(String email) => _auth.sendPasswordResetEmail(email: email.trim());

  Future<void> resendVerification() async => _auth.currentUser?.sendEmailVerification();

  Future<bool> reloadAndCheckVerified() async {
    final user = _auth.currentUser;
    if (user == null) return false;
    await user.reload();
    final refreshed = _auth.currentUser;
    if (refreshed != null && refreshed.emailVerified) {
      await refreshed.getIdToken(true);
      return true;
    }
    return false;
  }

  Future<void> signOut() => _auth.signOut();
}
