import 'package:firebase_auth/firebase_auth.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../../../core/utils/firestore_utils.dart';
import '../../../generated/dataconnect/default.dart';
import '../domain/user_profile.dart';

/// Wraps Firebase Authentication and the `UserProfile` table in SQL Connect.
class AuthRepository {
  AuthRepository(this._auth, [DefaultConnector? connector]) : _connector = connector;

  final FirebaseAuth _auth;
  final DefaultConnector? _connector;

  DefaultConnector get _dc => _connector ?? DefaultConnector.instance;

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
    await ensureProfile(user, name: name.trim());
    await user.sendEmailVerification();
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

  Future<void> ensureProfile(User user, {String? name}) async {
    final res = await _dc.getMyProfile().execute();
    if (res.data.userProfile != null) return;
    final cleanName = (name ?? user.displayName ?? (user.email ?? '').split('@').first).trim();
    await _dc
        .upsertMyProfile(
          name: cleanName.isEmpty ? 'User' : cleanName,
          email: (user.email ?? '').toLowerCase(),
          phone: '',
        )
        .execute();
    SqlSyncBus.instance.notify('profile');
  }

  Stream<UserProfile?> watchProfile(String uid) => watchSql<UserProfile?>(() async {
        final res = await _dc.getMyProfile().execute();
        final p = res.data.userProfile;
        if (p == null) return null;
        return UserProfile(
          id: p.uid,
          name: p.name,
          email: p.email,
          phone: p.phone,
          photoUrl: p.photoUrl,
          themeMode: p.themeMode,
          lastOrganizationId: p.activeOrganizationId,
          createdAt: p.createdAt.toDateTime(),
          updatedAt: p.updatedAt.toDateTime(),
        );
      }, const ['profile']);

  Future<void> updateProfile({required String uid, required String name, required String phone}) async {
    final current = await _dc.getMyProfile().execute();
    final email = current.data.userProfile?.email ?? (_auth.currentUser?.email ?? '').toLowerCase();
    final builder = _dc.upsertMyProfile(
      name: name.trim(),
      email: email,
      phone: phone.trim(),
    )..photoUrl(current.data.userProfile?.photoUrl);
    await builder.execute();
    await _auth.currentUser?.updateDisplayName(name.trim());
    SqlSyncBus.instance.notify('profile');
  }

  Future<void> setLastOrganization(String uid, String? organizationId) async {
    final builder = _dc.updateMyPreferences()..activeOrganizationId(organizationId);
    await builder.execute();
    SqlSyncBus.instance.notify('profile');
  }

  Future<void> setThemeMode(String uid, String themeMode) async {
    final builder = _dc.updateMyPreferences()..themeMode(themeMode);
    await builder.execute();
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
