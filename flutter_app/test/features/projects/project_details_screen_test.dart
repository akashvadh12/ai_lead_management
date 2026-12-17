import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:resiliencesoft_briefly_ai/app/theme/app_theme.dart';
import 'package:resiliencesoft_briefly_ai/core/network/api_client.dart';
import 'package:resiliencesoft_briefly_ai/core/permissions/app_permissions.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/data/meeting_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/organizations/domain/org_member.dart';
import 'package:resiliencesoft_briefly_ai/features/organizations/presentation/organization_cubit.dart';
import 'package:resiliencesoft_briefly_ai/features/projects/data/project_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/projects/presentation/project_details_screen.dart';

class _Org extends Cubit<OrganizationState> implements OrganizationCubit {
  _Org()
      : super(OrganizationState(
          uid: 'u1',
          activeOrganizationId: 'o1',
          memberLoaded: true,
          member: OrgMember(
            userId: 'u1',
            name: 'Test User',
            email: 't@example.com',
            role: OrgRole.owner,
            permissions: const [
              'documents.view',
              AppPermission.projectsUpdate,
              AppPermission.projectsDelete,
            ],
            status: 'active',
          ),
        ));

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  testWidgets('keeps the project name readable on a 360dp phone', (tester) async {
    tester.view.physicalSize = const Size(720, 1600);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);

    final api = ApiClient(
      baseUrl: 'https://example.test',
      tokenProvider: ({bool forceRefresh = false}) async => 'token',
      httpClient: MockClient((request) async {
        final data = request.url.path.endsWith('/projects/p1')
            ? {'id': 'p1', 'organizationId': 'o1', 'leadId': 'l1', 'name': 'Acme website redesign'}
            : {'items': <Object>[]};
        return http.Response(jsonEncode({'success': true, 'data': data}), 200);
      }),
    );

    await tester.pumpWidget(
      MultiRepositoryProvider(
        providers: [
          RepositoryProvider(create: (_) => ProjectRepository(api)),
          RepositoryProvider(create: (_) => MeetingRepository(api)),
        ],
        child: BlocProvider<OrganizationCubit>(
          create: (_) => _Org(),
          child: MaterialApp(
            theme: AppTheme.light(),
            // A pushed route, so the app bar has its back button like on the phone.
            initialRoute: '/project',
            routes: {
              '/': (_) => const Scaffold(),
              '/project': (_) => const ProjectDetailsScreen(leadId: 'l1', projectId: 'p1'),
            },
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final title = find.descendant(of: find.byType(AppBar), matching: find.text('Acme website redesign'));
    expect(tester.getSize(title).width, greaterThanOrEqualTo(100));

    // Nothing is lost: the other actions are one tap away.
    await tester.tap(find.byTooltip('More'));
    await tester.pumpAndSettle();
    expect(find.text('Project details & team'), findsOneWidget);
    expect(find.text('Edit project'), findsOneWidget);
    expect(find.text('Delete project'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });
}
