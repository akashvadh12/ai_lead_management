import 'dart:convert';

import '../../../core/firebase/callable_client.dart';
import '../../../core/utils/firestore_utils.dart';
import '../../../generated/dataconnect/default.dart';
import '../domain/project.dart';

/// Project persistence backed by Firebase SQL Connect + Cloud Functions.
class ProjectRepository {
  ProjectRepository(this._callable, [DefaultConnector? connector]) : _connector = connector;

  final CallableClient _callable;
  final DefaultConnector? _connector;

  DefaultConnector get _dc => _connector ?? DefaultConnector.instance;

  Project _fromOrgRow(ListOrgProjectsProjects r) => Project(
        id: r.id,
        organizationId: r.organizationId,
        leadId: r.leadId,
        leadName: r.leadName,
        name: r.name,
        description: r.description,
        category: ProjectCategory.fromKey(r.category),
        status: ProjectStatus.fromKey(r.status),
        objectives: r.objectives,
        scope: r.scope,
        deliverables: r.deliverables,
        budget: r.budget,
        currency: r.currency,
        timeline: r.timeline,
        technologies: decodeStringList(r.technologiesJson),
        assignedTeam: decodeStringList(r.assignedTeamJson),
        overview: r.overview,
        overviewVersion: r.overviewVersion,
        createdBy: r.createdBy,
        createdAt: r.createdAt.toDateTime(),
        updatedAt: r.updatedAt.toDateTime(),
      );

  Project _fromLeadRow(ListLeadProjectsProjects r) => Project(
        id: r.id,
        organizationId: r.organizationId,
        leadId: r.leadId,
        leadName: r.leadName,
        name: r.name,
        description: r.description,
        category: ProjectCategory.fromKey(r.category),
        status: ProjectStatus.fromKey(r.status),
        objectives: r.objectives,
        scope: r.scope,
        deliverables: r.deliverables,
        budget: r.budget,
        currency: r.currency,
        timeline: r.timeline,
        technologies: decodeStringList(r.technologiesJson),
        assignedTeam: decodeStringList(r.assignedTeamJson),
        overview: r.overview,
        overviewVersion: r.overviewVersion,
        createdBy: r.createdBy,
        createdAt: r.createdAt.toDateTime(),
        updatedAt: r.updatedAt.toDateTime(),
      );

  Project _fromSingle(GetProjectProject r) => Project(
        id: r.id,
        organizationId: r.organizationId,
        leadId: r.leadId,
        leadName: r.leadName,
        name: r.name,
        description: r.description,
        category: ProjectCategory.fromKey(r.category),
        status: ProjectStatus.fromKey(r.status),
        objectives: r.objectives,
        scope: r.scope,
        deliverables: r.deliverables,
        budget: r.budget,
        currency: r.currency,
        timeline: r.timeline,
        technologies: decodeStringList(r.technologiesJson),
        assignedTeam: decodeStringList(r.assignedTeamJson),
        overview: r.overview,
        overviewVersion: r.overviewVersion,
        createdBy: r.createdBy,
        createdAt: r.createdAt.toDateTime(),
        updatedAt: r.updatedAt.toDateTime(),
      );

  Stream<List<Project>> watchOrgProjects({
    required String orgId,
    required String uid,
    required bool canViewAll,
    ProjectStatus? status,
    required int limit,
  }) =>
      watchSql<List<Project>>(() async {
        final res = await _dc.listOrgProjects(organizationId: orgId).execute();
        return res.data.projects
            .map(_fromOrgRow)
            .where((p) => canViewAll || p.assignedTeam.contains(uid))
            .where((p) => status == null || p.status == status)
            .take(limit)
            .toList();
      }, const ['projects']);

  Stream<List<Project>> watchLeadProjects({
    required String orgId,
    required String leadId,
    required String uid,
    required bool canViewAll,
  }) =>
      watchSql<List<Project>>(() async {
        final res = await _dc.listLeadProjects(leadId: leadId).execute();
        return res.data.projects
            .map(_fromLeadRow)
            .where((p) => p.organizationId == orgId)
            .where((p) => canViewAll || p.assignedTeam.contains(uid))
            .toList();
      }, const ['projects']);

  Stream<Project?> watchProject(String orgId, String leadId, String projectId) =>
      watchSql<Project?>(() async {
        final res = await _dc.getProject(id: projectId).execute();
        final row = res.data.project;
        if (row == null || row.organizationId != orgId) return null;
        return _fromSingle(row);
      }, const ['projects']);

  Future<String> createProject({
    required String orgId,
    required String leadId,
    required String leadName,
    required String uid,
    required ProjectInput input,
  }) async {
    final res = await _dc
        .createProject(
          organizationId: orgId,
          leadId: leadId,
          leadName: leadName,
          name: input.name.trim(),
          description: input.description.trim(),
          category: input.category.key,
          status: input.status.key,
          objectives: input.objectives.trim(),
          scope: input.scope.trim(),
          deliverables: input.deliverables.trim(),
          currency: input.currency,
          timeline: input.timeline.trim(),
          technologiesJson: jsonEncode(input.technologies),
        )
        .budget(input.budget?.toDouble())
        .execute();
    SqlSyncBus.instance.notify('projects');
    return res.data.project_insert.id;
  }

  Future<void> updateProject({
    required String orgId,
    required String leadId,
    required String projectId,
    required String uid,
    required ProjectInput input,
  }) async {
    final builder = _dc.updateProject(id: projectId)
      ..name(input.name.trim())
      ..description(input.description.trim())
      ..category(input.category.key)
      ..status(input.status.key)
      ..objectives(input.objectives.trim())
      ..scope(input.scope.trim())
      ..deliverables(input.deliverables.trim())
      ..budget(input.budget?.toDouble())
      ..currency(input.currency)
      ..timeline(input.timeline.trim())
      ..technologiesJson(jsonEncode(input.technologies));
    await builder.execute();
    SqlSyncBus.instance.notify('projects');
  }

  Future<void> setTeam({
    required String orgId,
    required String leadId,
    required String projectId,
    required String uid,
    required List<String> memberIds,
  }) async {
    final builder = _dc.updateProject(id: projectId)
      ..assignedTeamJson(jsonEncode(memberIds.toSet().toList()));
    await builder.execute();
    SqlSyncBus.instance.notify('projects');
  }

  Future<void> deleteProject({required String orgId, required String leadId, required String projectId}) async {
    await _callable.call('deleteProject', {'organizationId': orgId, 'leadId': leadId, 'projectId': projectId});
    SqlSyncBus.instance.notify('projects');
    SqlSyncBus.instance.notify('analyses');
    SqlSyncBus.instance.notify('activity');
  }
}
