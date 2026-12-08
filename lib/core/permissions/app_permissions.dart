/// Role and permission catalogue.
///
/// The canonical definition lives in `functions/src/config/roles.json`, which
/// the Cloud Functions use to compute each member's effective permissions.
/// This Dart copy is used only for display and UI gating; a unit test
/// (`test/core/permissions_sync_test.dart`) fails if the two drift apart.
///
/// Authorisation is ALWAYS enforced server-side (Firestore rules + functions)
/// from the `permissions` array stored on the member document.
class AppPermission {
  const AppPermission._();

  static const organizationManage = 'organization.manage';
  static const membersView = 'members.view';
  static const membersInvite = 'members.invite';
  static const membersManage = 'members.manage';
  static const rolesManage = 'roles.manage';
  static const activityView = 'activity.view';
  static const leadsView = 'leads.view';
  static const leadsCreate = 'leads.create';
  static const leadsUpdate = 'leads.update';
  static const leadsAssign = 'leads.assign';
  static const leadsArchive = 'leads.archive';
  static const leadsDelete = 'leads.delete';
  static const leadsNotes = 'leads.notes';
  static const projectsView = 'projects.view';
  static const projectsCreate = 'projects.create';
  static const projectsUpdate = 'projects.update';
  static const projectsManage = 'projects.manage';
  static const projectsDelete = 'projects.delete';
  static const projectsShare = 'projects.share';
  static const meetingsRecord = 'meetings.record';
  static const meetingsView = 'meetings.view';
  static const recordingsDownload = 'recordings.download';
  static const requirementsCreate = 'requirements.create';
  static const requirementsUpdate = 'requirements.update';

  /// Ordered catalogue: key → (group, label).
  static const Map<String, ({String group, String label})> catalogue = {
    organizationManage: (group: 'Organization', label: 'Edit organization profile and settings'),
    membersView: (group: 'Team', label: 'View team members'),
    membersInvite: (group: 'Team', label: 'Invite members'),
    membersManage: (group: 'Team', label: 'Change roles, activate, deactivate and remove members'),
    rolesManage: (group: 'Team', label: 'Configure role permissions'),
    activityView: (group: 'Organization', label: 'View activity history'),
    leadsView: (group: 'Leads', label: 'View leads'),
    leadsCreate: (group: 'Leads', label: 'Create leads'),
    leadsUpdate: (group: 'Leads', label: 'Edit leads'),
    leadsAssign: (group: 'Leads', label: 'Assign leads to members'),
    leadsArchive: (group: 'Leads', label: 'Archive and restore leads'),
    leadsDelete: (group: 'Leads', label: 'Permanently delete leads'),
    leadsNotes: (group: 'Leads', label: 'Add internal notes to leads'),
    projectsView: (group: 'Projects', label: 'View all projects (otherwise only assigned projects)'),
    projectsCreate: (group: 'Projects', label: 'Create projects'),
    projectsUpdate: (group: 'Projects', label: 'Edit projects'),
    projectsManage: (group: 'Projects', label: 'Manage project team assignments'),
    projectsDelete: (group: 'Projects', label: 'Permanently delete projects'),
    projectsShare: (group: 'Projects', label: 'Share projects with clients (Phase 6)'),
    meetingsRecord: (group: 'Meetings', label: 'Record meetings (Phase 2)'),
    meetingsView: (group: 'Meetings', label: 'View meetings (Phase 2)'),
    recordingsDownload: (group: 'Meetings', label: 'Download recordings (Phase 2)'),
    requirementsCreate: (group: 'Requirements', label: 'Create requirements (Phase 4)'),
    requirementsUpdate: (group: 'Requirements', label: 'Update requirements (Phase 4)'),
  };

  static List<String> get all => catalogue.keys.toList(growable: false);
}

enum OrgRole {
  owner('owner', 'Organization Owner', 0),
  admin('admin', 'Admin', 1),
  manager('manager', 'Manager', 2),
  sales('sales', 'Sales', 3),
  developer('developer', 'Developer', 3),
  tester('tester', 'Tester / QA', 3),
  designer('designer', 'Designer', 3),
  viewer('viewer', 'Viewer', 4);

  const OrgRole(this.key, this.label, this.rank);

  final String key;
  final String label;

  /// Lower rank = more authority. A member may only assign or manage roles
  /// with a strictly higher rank than their own.
  final int rank;

  static OrgRole fromKey(String? key) =>
      OrgRole.values.firstWhere((r) => r.key == key, orElse: () => OrgRole.viewer);

  /// Default permission sets. Organisations can override these (except owner)
  /// through the role configuration screen (`updateRolePermissions` function).
  List<String> get defaultPermissions => switch (this) {
        OrgRole.owner || OrgRole.admin => AppPermission.all,
        OrgRole.manager => const [
            AppPermission.membersView,
            AppPermission.membersInvite,
            AppPermission.activityView,
            AppPermission.leadsView,
            AppPermission.leadsCreate,
            AppPermission.leadsUpdate,
            AppPermission.leadsAssign,
            AppPermission.leadsArchive,
            AppPermission.leadsDelete,
            AppPermission.leadsNotes,
            AppPermission.projectsView,
            AppPermission.projectsCreate,
            AppPermission.projectsUpdate,
            AppPermission.projectsManage,
            AppPermission.projectsDelete,
            AppPermission.projectsShare,
            AppPermission.meetingsRecord,
            AppPermission.meetingsView,
            AppPermission.recordingsDownload,
            AppPermission.requirementsCreate,
            AppPermission.requirementsUpdate,
          ],
        OrgRole.sales => const [
            AppPermission.membersView,
            AppPermission.activityView,
            AppPermission.leadsView,
            AppPermission.leadsCreate,
            AppPermission.leadsUpdate,
            AppPermission.leadsNotes,
            AppPermission.projectsView,
            AppPermission.projectsCreate,
            AppPermission.projectsUpdate,
            AppPermission.meetingsRecord,
            AppPermission.meetingsView,
            AppPermission.requirementsCreate,
          ],
        OrgRole.developer || OrgRole.tester || OrgRole.designer => const [
            AppPermission.membersView,
            AppPermission.meetingsView,
            AppPermission.requirementsUpdate,
          ],
        OrgRole.viewer => const [
            AppPermission.membersView,
            AppPermission.leadsView,
            AppPermission.projectsView,
            AppPermission.meetingsView,
          ],
      };
}
