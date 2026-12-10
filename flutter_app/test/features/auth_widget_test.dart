import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_auth_mocks/firebase_auth_mocks.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/app/app.dart';
import 'package:resiliencesoft_briefly_ai/core/firebase/firebase_bootstrap.dart';
import 'package:resiliencesoft_briefly_ai/features/authentication/data/auth_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/authentication/presentation/login_screen.dart';

class _FakeAuthRepository extends AuthRepository {
  _FakeAuthRepository(super.auth);
  bool profileEnsured = false;

  @override
  Future<void> ensureProfile(User user, {String? name}) async {
    profileEnsured = true;
  }
}

void main() {
  testWidgets('shows the Firebase setup screen when Firebase is not configured', (tester) async {
    await tester.pumpWidget(const App(status: FirebaseStatus.notConfigured('missing options')));
    expect(find.text('Firebase setup required'), findsOneWidget);
    expect(find.textContaining('flutterfire configure'), findsWidgets);
  });

  testWidgets('login validates input and signs in, creating the profile record', (tester) async {
    final auth = MockFirebaseAuth(mockUser: MockUser(uid: 'u1', email: 'asha@example.com', displayName: 'Asha'));
    final repo = _FakeAuthRepository(auth);
    await tester.pumpWidget(
      RepositoryProvider<AuthRepository>.value(value: repo, child: const MaterialApp(home: LoginScreen())),
    );

    await tester.tap(find.byKey(const Key('login-submit')));
    await tester.pump();
    expect(find.text('Email is required'), findsOneWidget);
    expect(find.text('Password is required'), findsOneWidget);

    await tester.enterText(find.byKey(const Key('login-email')), 'asha@example.com');
    await tester.enterText(find.byKey(const Key('login-password')), 'password123');
    await tester.tap(find.byKey(const Key('login-submit')));
    await tester.pumpAndSettle();

    expect(auth.currentUser?.uid, 'u1');
    expect(repo.profileEnsured, isTrue);
  });
}
