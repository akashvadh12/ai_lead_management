import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:resiliencesoft_briefly_ai/app/theme/app_theme.dart';
import 'package:resiliencesoft_briefly_ai/core/network/api_client.dart';
import 'package:resiliencesoft_briefly_ai/core/permissions/app_permissions.dart';
import 'package:resiliencesoft_briefly_ai/features/leads/domain/lead.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/data/meeting_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/domain/meeting.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/presentation/widgets/move_to_project_sheet.dart';
import 'package:resiliencesoft_briefly_ai/features/organizations/domain/org_member.dart';
import 'package:resiliencesoft_briefly_ai/features/organizations/presentation/organization_cubit.dart';
import 'package:resiliencesoft_briefly_ai/features/projects/domain/project.dart';

Project _project(String id, String name, {String lead = 'Acme Corp', String leadId = 'l1'}) =>
    Project(id: id, organizationId: 'o1', leadId: leadId, leadName: lead, name: name);

Meeting _meeting({String? projectId, String projectName = '', String? leadId = 'l1', String createdBy = 'u1'}) => Meeting(
      id: 'm1',
      organizationId: 'o1',
      title: 'Urgent client call',
      status: MeetingStatus.completed,
      source: MeetingSource.recording,
      createdBy: createdBy,
      link: MeetingLink(leadId: leadId, leadName: leadId == null ? '' : 'Acme Corp', projectId: projectId, projectName: projectName),
    );

OrganizationState _org(List<String> permissions, {String uid = 'u1'}) => OrganizationState(
      uid: uid,
      member: OrgMember(userId: uid, name: 'U', email: 'u@x.io', role: OrgRole.viewer, permissions: permissions, status: 'active'),
    );

void main() {
  group('MeetingRepository.moveToProject', () {
    late List<http.Request> requests;
    late MeetingRepository repo;

    setUp(() {
      requests = [];
      final mock = MockClient((req) async {
        requests.add(req);
        return http.Response(
          jsonEncode({
            'ok': true,
            'data': {'id': 'm1', 'organizationId': 'o1', 'title': 'Urgent client call', 'projectId': 'p9', 'projectName': 'Portal', 'leadId': 'l1'},
          }),
          200,
        );
      });
      repo = MeetingRepository(ApiClient(
        baseUrl: 'https://api.example.com',
        tokenProvider: ({forceRefresh = false}) async => 'tok',
        httpClient: mock,
      ));
    });

    test('posts the chosen project and returns the updated meeting', () async {
      final moved = await repo.moveToProject(orgId: 'o1', meetingId: 'm1', projectId: 'p9');
      expect(requests.single.method, 'POST');
      expect(requests.single.url.path, '/api/v1/organizations/o1/meetings/m1/move');
      expect(jsonDecode(requests.single.body), {'projectId': 'p9'});
      expect(moved.link.projectId, 'p9');
      expect(moved.link.projectName, 'Portal');
    });

    test('creates a new project with the client when asked', () async {
      await repo.moveToProject(orgId: 'o1', meetingId: 'm1', newProjectName: '  Portal ', newProjectLeadId: 'l1');
      expect(jsonDecode(requests.single.body), {
        'newProject': {'name': 'Portal', 'leadId': 'l1'},
      });
    });
  });

  group('canMoveMeeting', () {
    test('needs meetings.record or being the author', () {
      expect(canMoveMeeting(_org([AppPermission.meetingsRecord]), _meeting(createdBy: 'u2')), isTrue);
      expect(canMoveMeeting(_org([AppPermission.meetingsView]), _meeting(createdBy: 'u1')), isTrue);
      expect(canMoveMeeting(_org([AppPermission.meetingsView]), _meeting(createdBy: 'u2')), isFalse);
    });
  });

  test('filterMoveProjects matches project or client name', () {
    final all = [_project('1', 'Website Revamp'), _project('2', 'Mobile App', lead: 'Globex'), _project('3', 'CRM')];
    expect(filterMoveProjects(all, '  ').length, 3);
    expect(filterMoveProjects(all, 'mobile').map((p) => p.id), ['2']);
    expect(filterMoveProjects(all, 'ACME').map((p) => p.id), ['1', '3']);
    expect(filterMoveProjects(all, 'zzz'), isEmpty);
  });

  group('MoveToProjectSheet', () {
    MoveTarget? result;

    Future<void> open(
      WidgetTester tester, {
      required Meeting meeting,
      required List<Project> projects,
      List<Lead>? leads,
      bool canCreate = true,
    }) async {
      result = null;
      tester.view.physicalSize = const Size(800, 1600);
      tester.view.devicePixelRatio = 2;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(MaterialApp(
        theme: AppTheme.light(),
        home: Builder(
          builder: (context) => Scaffold(
            body: Center(
              child: TextButton(
                onPressed: () async {
                  result = await showModalBottomSheet<MoveTarget>(
                    context: context,
                    isScrollControlled: true,
                    builder: (_) => MoveToProjectSheet(
                      meeting: meeting,
                      projects: Stream.value(projects),
                      leads: leads == null ? null : Stream.value(leads),
                      canCreate: canCreate,
                    ),
                  );
                },
                child: const Text('open'),
              ),
            ),
          ),
        ),
      ));
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
    }

    final few = [for (var i = 1; i <= 3; i++) _project('p$i', 'Project $i')];
    final many = [for (var i = 1; i <= 8; i++) _project('p$i', i == 5 ? 'Mobile App' : 'Project $i', lead: i == 5 ? 'Globex' : 'Acme Corp')];

    testWidgets('short list has no search; picking a project moves there', (tester) async {
      await open(tester, meeting: _meeting(), projects: few);
      expect(find.byType(TextField), findsNothing);
      expect(find.text('Create new project'), findsOneWidget);
      final move = find.widgetWithText(FilledButton, 'Move');
      expect(tester.widget<FilledButton>(move).onPressed, isNull);
      await tester.tap(find.byKey(const Key('move-project-p2')));
      await tester.pump();
      await tester.tap(move);
      await tester.pumpAndSettle();
      expect(result?.project?.id, 'p2');
      expect(result?.newName, isNull);
    });

    testWidgets('long list is searchable', (tester) async {
      await open(tester, meeting: _meeting(), projects: many);
      expect(find.byType(TextField), findsOneWidget);
      await tester.enterText(find.byType(TextField), 'globex');
      await tester.pump();
      expect(find.byKey(const Key('move-project-p5')), findsOneWidget);
      expect(find.byKey(const Key('move-project-p1')), findsNothing);
      await tester.enterText(find.byType(TextField), 'nothing like this');
      await tester.pump();
      expect(find.text('No matches'), findsOneWidget);
    });

    testWidgets('the current project cannot be picked again', (tester) async {
      await open(tester, meeting: _meeting(projectId: 'p1', projectName: 'Project 1'), projects: few);
      expect(find.text('Current'), findsOneWidget);
      await tester.tap(find.byKey(const Key('move-project-p1')));
      await tester.pump();
      expect(tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Move')).onPressed, isNull);
    });

    testWidgets('create new project needs a name and uses the meeting client', (tester) async {
      await open(tester, meeting: _meeting(), projects: few, leads: [const Lead(id: 'l1', organizationId: 'o1', name: 'Acme Corp')]);
      await tester.tap(find.byKey(const Key('move-create-project')));
      await tester.pumpAndSettle();
      final create = find.widgetWithText(FilledButton, 'Create & move');
      expect(tester.widget<FilledButton>(create).onPressed, isNull);
      await tester.enterText(find.byKey(const Key('move-new-project-name')), '  Urgent call ');
      await tester.pump();
      expect(tester.widget<FilledButton>(create).onPressed, isNotNull);
      await tester.tap(create);
      await tester.pumpAndSettle();
      expect(result?.project, isNull);
      expect(result?.newName, 'Urgent call');
      expect(result?.leadId, 'l1');
    });

    testWidgets('a meeting without a client needs one picked before creating', (tester) async {
      await open(
        tester,
        meeting: _meeting(leadId: null),
        projects: few,
        leads: [const Lead(id: 'l7', organizationId: 'o1', name: 'Globex')],
      );
      await tester.tap(find.byKey(const Key('move-create-project')));
      await tester.pumpAndSettle();
      await tester.enterText(find.byKey(const Key('move-new-project-name')), 'Portal');
      await tester.pump();
      final create = find.widgetWithText(FilledButton, 'Create & move');
      expect(tester.widget<FilledButton>(create).onPressed, isNull);
      await tester.tap(find.byKey(const Key('move-new-project-client')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Globex').last);
      await tester.pumpAndSettle();
      await tester.tap(create);
      await tester.pumpAndSettle();
      expect(result?.leadId, 'l7');
    });

    testWidgets('without projects.create there is no create option', (tester) async {
      await open(tester, meeting: _meeting(), projects: few, canCreate: false);
      expect(find.text('Create new project'), findsNothing);
    });
  });
}
