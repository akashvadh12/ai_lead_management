import '../../../core/permissions/app_permissions.dart';
import '../../../core/permissions/permission_set.dart';
import '../../../core/utils/firestore_utils.dart';
import '../../../generated/dataconnect/default.dart';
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
  DashboardRepository([DefaultConnector? connector]) : _connector = connector;

  final DefaultConnector? _connector;
  DefaultConnector get _dc => _connector ?? DefaultConnector.instance;

  Future<DashboardStats> load({required String orgId, required String uid, required PermissionSet permissions}) async {
    final canLeads = permissions.can(AppPermission.leadsView);
    final canAllProjects = permissions.can(AppPermission.projectsView);
    final canMembers = permissions.can(AppPermission.membersView);

    final leadsFuture = canLeads ? _dc.listLeads(organizationId: orgId, archived: false).execute() : Future.value(null);
    final projectsFuture = _dc.listOrgProjects(organizationId: orgId).execute();
    final membersFuture = canMembers ? _dc.listOrgMembers(organizationId: orgId).execute() : Future.value(null);

    final leadsRes = await leadsFuture;
    final projectsRes = await projectsFuture;
    final membersRes = await membersFuture;

    int? totalLeads;
    int? openLeads;
    int? convertedLeads;
    int? myLeads;
    if (leadsRes != null) {
      final list = leadsRes.data.leads;
      totalLeads = list.length;
      openLeads = list.where((l) => LeadStatus.openKeys.contains(l.status)).length;
      convertedLeads = list.where((l) => l.status == LeadStatus.converted.key).length;
      myLeads = list.where((l) => l.assignedToUid == uid).length;
    }

    final projects = projectsRes.data.projects.where((p) {
      if (canAllProjects) return true;
      return decodeStringList(p.assignedTeamJson).contains(uid);
    }).toList();

    final totalProjects = projects.length;
    final activeProjects = projects.where((p) => ProjectStatus.activeKeys.contains(p.status)).length;
    final activeMembers = membersRes?.data.organizationMembers.where((m) => m.status == 'active').length;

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
