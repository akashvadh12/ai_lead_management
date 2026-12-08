import 'package:fake_cloud_firestore/fake_cloud_firestore.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lead_intel/features/projects/data/project_repository.dart';
import 'package:lead_intel/features/projects/domain/project.dart';

import 'lead_repository_test.dart' show RecordingCallable;

void main() {
  late FakeFirebaseFirestore db;
  late RecordingCallable callable;
  late ProjectRepository repo;

  setUp(() {
    db = FakeFirebaseFirestore();
    callable = RecordingCallable();
    repo = ProjectRepository(db, callable);
  });

  Future<String> create(String org, String lead, String name, {ProjectStatus status = ProjectStatus.discovery}) =>
      repo.createProject(orgId: org, leadId: lead, leadName: 'Lead $lead', uid: 'u1', input: ProjectInput(name: name, status: status));

  test('a lead can have multiple projects; AI fields start empty', () async {
    await create('org1', 'l1', 'Website');
    await create('org1', 'l1', 'Mobile App');
    final projects = await repo.watchLeadProjects(orgId: 'org1', leadId: 'l1', uid: 'u1', canViewAll: true).first;
    expect(projects.map((p) => p.name), unorderedEquals(['Website', 'Mobile App']));
    for (final p in projects) {
      expect(p.organizationId, 'org1');
      expect(p.leadId, 'l1');
      expect(p.overview, isEmpty);
      expect(p.overviewVersion, 0);
      expect(p.assignedTeam, isEmpty);
    }
  });

  test('organization-wide list uses collection group scoped to the org', () async {
    await create('org1', 'l1', 'A');
    await create('org1', 'l2', 'B', status: ProjectStatus.inDevelopment);
    await create('org2', 'lx', 'Other');
    final all = await repo.watchOrgProjects(orgId: 'org1', uid: 'u1', canViewAll: true, limit: 50).first;
    expect(all.map((p) => p.name), unorderedEquals(['A', 'B']));
    final dev = await repo
        .watchOrgProjects(orgId: 'org1', uid: 'u1', canViewAll: true, status: ProjectStatus.inDevelopment, limit: 50)
        .first;
    expect(dev.single.name, 'B');
  });

  test('members without projects.view only list assigned projects', () async {
    final a = await create('org1', 'l1', 'A');
    await create('org1', 'l1', 'B');
    await repo.setTeam(orgId: 'org1', leadId: 'l1', projectId: a, uid: 'u1', memberIds: ['dev1', 'dev1', 'qa1']);
    final mine = await repo.watchOrgProjects(orgId: 'org1', uid: 'dev1', canViewAll: false, limit: 50).first;
    expect(mine.single.name, 'A');
    expect(mine.single.assignedTeam, unorderedEquals(['dev1', 'qa1']));
  });

  test('update keeps lead linkage; delete uses the cascading function', () async {
    final id = await create('org1', 'l1', 'A');
    await repo.updateProject(
      orgId: 'org1',
      leadId: 'l1',
      projectId: id,
      uid: 'u2',
      input: const ProjectInput(name: 'A2', budget: 120000, currency: 'usd', technologies: ['Flutter', ' ', 'Flutter', 'Firebase']),
    );
    final p = (await repo.watchProject('org1', 'l1', id).first)!;
    expect(p.name, 'A2');
    expect(p.budget, 120000);
    expect(p.currency, 'USD');
    expect(p.technologies, ['Flutter', 'Firebase']);
    expect(p.leadId, 'l1');
    await ProjectRepository(db, callable, useCloudFunctions: true).deleteProject(orgId: 'org1', leadId: 'l1', projectId: id);
    expect(callable.calls.single.$1, 'deleteProject');
  });

  test('without Cloud Functions deleteProject removes analyses and the project client-side', () async {
    final local = ProjectRepository(db, callable, useCloudFunctions: false);
    final id = await create('org1', 'l1', 'Doomed');
    final ref = db.doc('organizations/org1/leads/l1/projects/$id');
    await ref.collection('aiAnalyses').doc('a1').set({'title': 'A'});
    await local.deleteProject(orgId: 'org1', leadId: 'l1', projectId: id);
    expect(callable.calls, isEmpty);
    expect((await ref.get()).exists, isFalse);
    expect((await ref.collection('aiAnalyses').get()).docs, isEmpty);
  });
}
