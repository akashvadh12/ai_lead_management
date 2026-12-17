import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:liquid_glass_bar/liquid_glass_bar.dart';
import 'package:resiliencesoft_briefly_ai/features/authentication/presentation/splash_screen.dart';

void main() {
  // The first glass bar a launch draws stays empty while the phone prepares the
  // effect, so the splash screen draws one first where nobody can see it.
  testWidgets('warms up the glass bar out of sight', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: SplashScreen()));

    expect(find.byType(LiquidGlassBar), findsOneWidget);
    expect(find.byType(LiquidGlassBar).hitTestable(), findsNothing);
    expect(find.text('Leads, projects and meeting intelligence'), findsOneWidget);
  });
}
