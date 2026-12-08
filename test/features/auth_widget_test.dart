import 'package:fake_cloud_firestore/fake_cloud_firestore.dart';
import 'package:firebase_auth_mocks/firebase_auth_mocks.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lead_intel/app/app.dart';
import 'package:lead_intel/core/firebase/firebase_bootstrap.dart';
import 'package:lead_intel/features/authentication/data/auth_repository.dart';
import 'package:lead_intel/features/authentication/presentation/login_screen.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets('shows the Firebase setup screen when Firebase is not configured', (tester) async {
    SharedPreferences.setMockInitialValues({});
    final prefs = await SharedPreferences.getInstance();
    await tester.pumpWidget(App(status: const FirebaseStatus.notConfigured('missing options'), preferences: prefs));
    expect(find.text('Firebase setup required'), findsOneWidget);
    expect(find.textContaining('flutterfire configure'), findsWidgets);
  });

  testWidgets('login validates input and signs in, creating the profile document', (tester) async {
    final auth = MockFirebaseAuth(mockUser: MockUser(uid: 'u1', email: 'asha@example.com', displayName: 'Asha'));
    final db = FakeFirebaseFirestore();
    final repo = AuthRepository(auth, db);
    await tester.pumpWidget(
      RepositoryProvider.value(value: repo, child: const MaterialApp(home: LoginScreen())),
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
    final profile = await db.doc('users/u1').get();
    expect(profile.data()?['email'], 'asha@example.com');
    expect(profile.data()?['name'], 'Asha');
  });
}
