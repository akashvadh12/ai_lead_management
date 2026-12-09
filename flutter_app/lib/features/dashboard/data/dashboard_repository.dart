import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../core/permissions/app_permissions.dart';
import '../../../core/permissions/permission_set.dart';
import '../../leads/domain/lead.dart';
import '../../projects/domain/project.dart';

/// Dashboard figures computed with Firestore aggregation (count) queries.
/// A null value means the member is not allowed to see that figure.
class DashboardStats {
  const DashboardStats({
    this.totalLeads,
    this.openLeads,
    this.convertedLeads,
    this.myLeads,
    this.totalProjects,
    this.activeProjects,
    this.activeMembers,
  });

  final int? totalLeads;
  final int? openLeads;
  final int? convertedLeads;
  final int? myLeads;
  final int? totalProjects;
  final int? activeProjects;
  final int? activeMembers;
}

class DashboardRepository {
  DashboardRepository(this._db);
  final FirebaseFirestore _db;

  Future<int> _count(Query<Map<String, dynamic>> query) async {
    final snapshot = await query.count().get();
    return snapshot.count ?? 0;
  }

  Future<DashboardStats> load({required String orgId, required String uid, required PermissionSet permissions}) async {
    final org = _db.collection('organizations').doc(orgId);
    final leads = org.collection('leads').where('archived', isEqualTo: false);
    final canLeads = permissions.can(AppPermission.leadsView);
    final canAllProjects = permissions.can(AppPermission.projectsView);
    Query<Map<String, dynamic>> projects = _db.collectionGroup('projects').where('organizationId', isEqualTo: orgId);
    if (!canAllProjects) projects = projects.where('assignedTeam', arrayContains: uid);

    final results = await Future.wait<int?>([
      canLeads ? _count(leads) : Future.value(null),
      canLeads ? _count(leads.where('status', whereIn: LeadStatus.openKeys)) : Future.value(null),
      canLeads ? _count(leads.where('status', isEqualTo: LeadStatus.converted.key)) : Future.value(null),
      canLeads ? _count(leads.where('assignedTo', isEqualTo: uid)) : Future.value(null),
      _count(projects),
      _count(projects.where('status', whereIn: ProjectStatus.activeKeys)),
      permissions.can(AppPermission.membersView)
          ? _count(org.collection('members').where('status', isEqualTo: 'active'))
          : Future.value(null),
    ]);
    return DashboardStats(
      totalLeads: results[0],
      openLeads: results[1],
      convertedLeads: results[2],
      myLeads: results[3],
      totalProjects: results[4],
      activeProjects: results[5],
      activeMembers: results[6],
    );
  }
}
