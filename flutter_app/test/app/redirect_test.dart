import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/app/app_stage.dart';

void main() {
  test('loading always shows splash', () {
    expect(resolveRedirect(stage: AppStage.loading, location: '/leads'), AppRoutes.splash);
    expect(resolveRedirect(stage: AppStage.loading, location: AppRoutes.splash), isNull);
  });

  test('signed out users are kept on auth screens', () {
    expect(resolveRedirect(stage: AppStage.signedOut, location: '/home'), AppRoutes.login);
    expect(resolveRedirect(stage: AppStage.signedOut, location: AppRoutes.register), isNull);
    expect(resolveRedirect(stage: AppStage.signedOut, location: AppRoutes.forgotPassword), isNull);
  });

  test('unverified users must verify email', () {
    expect(resolveRedirect(stage: AppStage.unverified, location: '/home'), AppRoutes.verifyEmail);
    expect(resolveRedirect(stage: AppStage.unverified, location: AppRoutes.verifyEmail), isNull);
  });

  test('users without an organization must pick or create one', () {
    expect(resolveRedirect(stage: AppStage.needsOrganization, location: '/leads/x'), AppRoutes.organizations);
    expect(resolveRedirect(stage: AppStage.needsOrganization, location: AppRoutes.createOrganization), isNull);
  });

  test('ready users skip auth screens but may switch organization', () {
    expect(resolveRedirect(stage: AppStage.ready, location: AppRoutes.login), AppRoutes.home);
    expect(resolveRedirect(stage: AppStage.ready, location: AppRoutes.splash), AppRoutes.home);
    expect(resolveRedirect(stage: AppStage.ready, location: AppRoutes.organizations), isNull);
    expect(resolveRedirect(stage: AppStage.ready, location: '/leads/abc'), isNull);
  });
}
