import '../../../core/network/api_client.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/permissions/permission_set.dart';
import '../../../core/utils/firestore_utils.dart';
import '../../leads/domain/lead.dart';
import '../../projects/domain/project.dart';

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
  DashboardRepository(this._api);

  final ApiClient _api;

  Stream<DashboardStats> watchStats({
    required String orgId,
    required String uid,
    required PermissionSet permissions,
  }) =>
      watchSql<DashboardStats>(
        () => load(orgId: orgId, uid: uid, permissions: permissions),
        const ['leads', 'projects', 'team', 'meetings', 'analyses', 'dashboard', 'plans'],
      );

  Future<DashboardStats> load({required String orgId, required String uid, required PermissionSet permissions}) async {
    final canLeads = permissions.can(AppPermission.leadsView);
    final canAllProjects = permissions.can(AppPermission.projectsView);
    final canMembers = permissions.can(AppPermission.membersView);

    final leadsFuture = canLeads
        ? _api.get('/organizations/$orgId/leads', query: {'archived': 'false', 'limit': '200'})
        : Future<Map<String, dynamic>?>.value(null);
    final projectsFuture = _api.get('/organizations/$orgId/projects', query: {'limit': '200'});
    final membersFuture = canMembers
        ? _api.get('/organizations/$orgId/members')
        : Future<Map<String, dynamic>?>.value(null);

    final leadsRes = await leadsFuture;
    final projectsRes = await projectsFuture;
    final membersRes = await membersFuture;

    int? totalLeads;
    int? openLeads;
    int? convertedLeads;
    int? myLeads;
    if (leadsRes != null) {
      final list = (leadsRes['items'] as List? ?? const []).whereType<Map>().toList();
      totalLeads = list.length;
      openLeads = list.where((l) => LeadStatus.openKeys.contains(asString(l['status']))).length;
      convertedLeads = list.where((l) => asString(l['status']) == LeadStatus.converted.key).length;
      myLeads = list.where((l) => asString(l['assignedToUid'] ?? l['assignedTo']) == uid).length;
    }

    final projects = (projectsRes['items'] as List? ?? const []).whereType<Map>().where((p) {
      if (canAllProjects) return true;
      final team = asStringList(p['assignedTeam']);
      return team.contains(uid);
    }).toList();

    final totalProjects = projects.length;
    final activeProjects =
        projects.where((p) => ProjectStatus.activeKeys.contains(asString(p['status']))).length;
    final activeMembers = membersRes == null
        ? null
        : (membersRes['members'] as List? ?? const [])
            .whereType<Map>()
            .where((m) => asString(m['status']) == 'active')
            .length;

    return DashboardStats(
      totalLeads: totalLeads,
      openLeads: openLeads,
      convertedLeads: convertedLeads,
      myLeads: myLeads,
      totalProjects: totalProjects,
      activeProjects: activeProjects,
      activeMembers: activeMembers,
    );
  }
}
