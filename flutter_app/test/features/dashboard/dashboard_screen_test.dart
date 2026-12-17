import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:resiliencesoft_briefly_ai/app/theme/app_theme.dart';
import 'package:resiliencesoft_briefly_ai/core/network/api_client.dart';
import 'package:resiliencesoft_briefly_ai/core/permissions/app_permissions.dart';
import 'package:resiliencesoft_briefly_ai/features/authentication/presentation/session_cubit.dart';
import 'package:resiliencesoft_briefly_ai/features/dashboard/data/dashboard_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/dashboard/presentation/dashboard_screen.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/data/meeting_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/organizations/domain/org_member.dart';
import 'package:resiliencesoft_briefly_ai/features/organizations/presentation/organization_cubit.dart';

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
            permissions: const [AppPermission.meetingsRecord, AppPermission.leadsView],
            status: 'active',
          ),
        ));

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Session extends Cubit<SessionState> implements SessionCubit {
  _Session() : super(const SessionState(status: SessionStatus.signedIn));

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

Future<void> _pumpDashboard(WidgetTester tester, {double textScale = 1, double height = 1600, Future<void>? gate}) async {
  tester.view.physicalSize = Size(720, height);
  tester.view.devicePixelRatio = 2;
  addTearDown(tester.view.reset);

  final api = ApiClient(
    baseUrl: 'https://example.test',
    tokenProvider: ({bool forceRefresh = false}) async => 'token',
    httpClient: MockClient((request) async {
      await gate;
      final items = request.url.path.endsWith('/meetings')
          ? [
              for (var i = 0; i < 20; i++)
                {'id': 'm$i', 'title': 'Meeting $i', 'status': 'completed', 'createdBy': 'u1'},
            ]
          : <Object>[];
      return http.Response(jsonEncode({'success': true, 'data': {'items': items}}), 200);
    }),
  );

  await tester.pumpWidget(
    MultiRepositoryProvider(
      providers: [
        RepositoryProvider(create: (_) => DashboardRepository(api)),
        RepositoryProvider(create: (_) => MeetingRepository(api)),
      ],
      child: MultiBlocProvider(
        providers: [
          BlocProvider<OrganizationCubit>(create: (_) => _Org()),
          BlocProvider<SessionCubit>(create: (_) => _Session()),
        ],
        child: MaterialApp(
          theme: AppTheme.light(),
          builder: (context, child) => MediaQuery(
            data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(textScale)),
            child: child!,
          ),
          home: const DashboardScreen(),
        ),
      ),
    ),
  );
  // A held-back response keeps the spinner turning, which never settles.
  gate == null ? await tester.pumpAndSettle() : await tester.pump(const Duration(milliseconds: 100));
}

void main() {
  testWidgets('filter chips show no counts until meetings have loaded', (tester) async {
    final gate = Completer<void>();
    await _pumpDashboard(tester, gate: gate.future);

    expect(find.text('All'), findsOneWidget);
    expect(find.textContaining('(0)'), findsNothing);

    gate.complete();
    await tester.pumpAndSettle();
    expect(find.text('All (20)'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('start card explains itself in at most two lines on a 360dp phone', (tester) async {
    await _pumpDashboard(tester);

    final subtitle = find.text('AI writes transcript, summary & next steps.');
    final lineHeight = tester.widget<Text>(subtitle).style!.fontSize! * 1.6;
    expect(tester.getSize(subtitle).height, lessThanOrEqualTo(lineHeight * 2));
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('survives scrolling to the bottom and back up', (tester) async {
    await _pumpDashboard(tester);
    await tester.enterText(find.byType(TextField), 'Call with Acme');
    FocusManager.instance.primaryFocus?.unfocus();
    await tester.pumpAndSettle();
    tester.takeException();

    final page = tester.state<ScrollableState>(find.byType(Scrollable).first).position;
    page.jumpTo(page.maxScrollExtent);
    await tester.pumpAndSettle();
    tester.takeException();
    page.jumpTo(0);
    await tester.pumpAndSettle();

    expect(tester.takeException(), isNull);
    expect(find.text('Open leads'), findsOneWidget);
    expect(find.text('Call with Acme'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });

  for (final scale in [1.0, 1.5]) {
    testWidgets('has no overflow on a 360dp phone at text scale $scale', (tester) async {
      // Tall view so every section, including the stat cards, gets laid out.
      await _pumpDashboard(tester, textScale: scale, height: 4000);

      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox());
    });
  }
}
