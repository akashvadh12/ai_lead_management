import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../domain/user_profile.dart';

/// Wraps Firebase Authentication and the `users/{uid}` profile document.
class AuthRepository {
  AuthRepository(this._auth, this._db);

  final FirebaseAuth _auth;
  final FirebaseFirestore _db;

  Stream<User?> authStateChanges() => _auth.userChanges();

  User? get currentUser => _auth.currentUser;

  DocumentReference<Map<String, dynamic>> _userDoc(String uid) => _db.collection('users').doc(uid);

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

  /// Signs in (or registers) with a Google account. Returns false when the
  /// user dismissed the Google account picker.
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

  /// Creates the profile document if it does not exist yet.
  Future<void> ensureProfile(User user, {String? name}) async {
    final ref = _userDoc(user.uid);
    final snapshot = await ref.get();
    if (snapshot.exists) return;
    await ref.set({
      'name': name ?? user.displayName ?? (user.email ?? '').split('@').first,
      'email': (user.email ?? '').toLowerCase(),
      'phone': '',
      'photoUrl': null,
      'status': 'active',
      'lastOrganizationId': null,
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  Stream<UserProfile?> watchProfile(String uid) => _userDoc(uid)
      .snapshots()
      .map((s) => s.exists ? UserProfile.fromMap(s.id, s.data()!) : null);

  Future<void> updateProfile({required String uid, required String name, required String phone}) async {
    await _userDoc(uid).update({
      'name': name.trim(),
      'phone': phone.trim(),
      'updatedAt': FieldValue.serverTimestamp(),
    });
    await _auth.currentUser?.updateDisplayName(name.trim());
  }

  Future<void> setLastOrganization(String uid, String? organizationId) async {
    await _userDoc(uid).update({
      'lastOrganizationId': organizationId,
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  Future<void> sendPasswordReset(String email) => _auth.sendPasswordResetEmail(email: email.trim());

  Future<void> resendVerification() async => _auth.currentUser?.sendEmailVerification();

  /// Reloads the user and refreshes the ID token so `email_verified` reaches
  /// Security Rules and Cloud Functions. Returns the new verification state.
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
