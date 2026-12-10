library resiliencesoft_briefly_ai_dataconnect;
import 'package:firebase_data_connect/firebase_data_connect.dart';
import 'package:flutter/foundation.dart';
import 'dart:convert';

part 'admin_upsert_user_profile.dart';

part 'update_my_preferences.dart';

part 'admin_upsert_user_secret_key.dart';

part 'admin_delete_user_secret_key.dart';

part 'admin_set_platform_admin.dart';

part 'admin_create_organization.dart';

part 'admin_upsert_member.dart';

part 'admin_delete_member.dart';

part 'admin_upsert_role_permission.dart';

part 'admin_upsert_member_permission.dart';

part 'admin_upsert_project_member.dart';

part 'admin_insert_activity_log.dart';

part 'get_my_profile.dart';

part 'list_my_memberships.dart';

part 'list_my_pending_invitations.dart';

part 'get_organization.dart';

part 'list_org_members.dart';

part 'list_org_invitations.dart';

part 'list_leads.dart';

part 'get_lead.dart';

part 'list_lead_notes.dart';

part 'list_org_projects.dart';

part 'get_project.dart';

part 'list_project_analyses.dart';

part 'list_org_meetings.dart';

part 'get_meeting.dart';

part 'list_activity_logs.dart';

part 'admin_list_user_secret_keys.dart';

part 'admin_platform_counts.dart';

part 'admin_get_meeting_job.dart';

part 'list_project_plans.dart';

part 'get_project_plan.dart';

part 'list_my_notifications.dart';







class DefaultConnector {
  
  
  AdminUpsertUserProfileVariablesBuilder adminUpsertUserProfile ({required String uid, required String name, required String email, required String phone, required String status, }) {
    return AdminUpsertUserProfileVariablesBuilder(dataConnect, uid: uid,name: name,email: email,phone: phone,status: status,);
  }
  
  
  UpdateMyPreferencesVariablesBuilder updateMyPreferences () {
    return UpdateMyPreferencesVariablesBuilder(dataConnect, );
  }
  
  
  AdminUpsertUserSecretKeyVariablesBuilder adminUpsertUserSecretKey ({required String userUid, required String provider, required String encryptedKey, required String iv, required String salt, required String authTag, required int keyVersion, }) {
    return AdminUpsertUserSecretKeyVariablesBuilder(dataConnect, userUid: userUid,provider: provider,encryptedKey: encryptedKey,iv: iv,salt: salt,authTag: authTag,keyVersion: keyVersion,);
  }
  
  
  AdminDeleteUserSecretKeyVariablesBuilder adminDeleteUserSecretKey ({required String userUid, required String provider, }) {
    return AdminDeleteUserSecretKeyVariablesBuilder(dataConnect, userUid: userUid,provider: provider,);
  }
  
  
  AdminSetPlatformAdminVariablesBuilder adminSetPlatformAdmin ({required String uid, required bool isPlatformAdmin, }) {
    return AdminSetPlatformAdminVariablesBuilder(dataConnect, uid: uid,isPlatformAdmin: isPlatformAdmin,);
  }
  
  
  AdminCreateOrganizationVariablesBuilder adminCreateOrganization ({required String name, required String slug, required String ownerUid, required String plan, required String status, required String industry, required String website, required String phone, required String address, required String description, required int maxMembers, required int maxLeads, }) {
    return AdminCreateOrganizationVariablesBuilder(dataConnect, name: name,slug: slug,ownerUid: ownerUid,plan: plan,status: status,industry: industry,website: website,phone: phone,address: address,description: description,maxMembers: maxMembers,maxLeads: maxLeads,);
  }
  
  
  AdminUpsertMemberVariablesBuilder adminUpsertMember ({required String organizationId, required String userUid, required String role, required String status, }) {
    return AdminUpsertMemberVariablesBuilder(dataConnect, organizationId: organizationId,userUid: userUid,role: role,status: status,);
  }
  
  
  AdminDeleteMemberVariablesBuilder adminDeleteMember ({required String organizationId, required String userUid, }) {
    return AdminDeleteMemberVariablesBuilder(dataConnect, organizationId: organizationId,userUid: userUid,);
  }
  
  
  AdminUpsertRolePermissionVariablesBuilder adminUpsertRolePermission ({required String organizationId, required String role, required String permission, required bool allowed, }) {
    return AdminUpsertRolePermissionVariablesBuilder(dataConnect, organizationId: organizationId,role: role,permission: permission,allowed: allowed,);
  }
  
  
  AdminUpsertMemberPermissionVariablesBuilder adminUpsertMemberPermission ({required String organizationId, required String userUid, required String permission, required bool allowed, }) {
    return AdminUpsertMemberPermissionVariablesBuilder(dataConnect, organizationId: organizationId,userUid: userUid,permission: permission,allowed: allowed,);
  }
  
  
  AdminUpsertProjectMemberVariablesBuilder adminUpsertProjectMember ({required String projectId, required String organizationId, required String userUid, required String roleTag, }) {
    return AdminUpsertProjectMemberVariablesBuilder(dataConnect, projectId: projectId,organizationId: organizationId,userUid: userUid,roleTag: roleTag,);
  }
  
  
  AdminInsertActivityLogVariablesBuilder adminInsertActivityLog ({required String organizationId, required String action, required String entityType, required String summary, }) {
    return AdminInsertActivityLogVariablesBuilder(dataConnect, organizationId: organizationId,action: action,entityType: entityType,summary: summary,);
  }
  
  
  GetMyProfileVariablesBuilder getMyProfile () {
    return GetMyProfileVariablesBuilder(dataConnect, );
  }
  
  
  ListMyMembershipsVariablesBuilder listMyMemberships () {
    return ListMyMembershipsVariablesBuilder(dataConnect, );
  }
  
  
  ListMyPendingInvitationsVariablesBuilder listMyPendingInvitations () {
    return ListMyPendingInvitationsVariablesBuilder(dataConnect, );
  }
  
  
  GetOrganizationVariablesBuilder getOrganization ({required String id, }) {
    return GetOrganizationVariablesBuilder(dataConnect, id: id,);
  }
  
  
  ListOrgMembersVariablesBuilder listOrgMembers ({required String organizationId, }) {
    return ListOrgMembersVariablesBuilder(dataConnect, organizationId: organizationId,);
  }
  
  
  ListOrgInvitationsVariablesBuilder listOrgInvitations ({required String organizationId, }) {
    return ListOrgInvitationsVariablesBuilder(dataConnect, organizationId: organizationId,);
  }
  
  
  ListLeadsVariablesBuilder listLeads ({required String organizationId, required bool archived, }) {
    return ListLeadsVariablesBuilder(dataConnect, organizationId: organizationId,archived: archived,);
  }
  
  
  GetLeadVariablesBuilder getLead ({required String id, }) {
    return GetLeadVariablesBuilder(dataConnect, id: id,);
  }
  
  
  ListLeadNotesVariablesBuilder listLeadNotes ({required String leadId, }) {
    return ListLeadNotesVariablesBuilder(dataConnect, leadId: leadId,);
  }
  
  
  ListOrgProjectsVariablesBuilder listOrgProjects ({required String organizationId, }) {
    return ListOrgProjectsVariablesBuilder(dataConnect, organizationId: organizationId,);
  }
  
  
  GetProjectVariablesBuilder getProject ({required String id, }) {
    return GetProjectVariablesBuilder(dataConnect, id: id,);
  }
  
  
  ListProjectAnalysesVariablesBuilder listProjectAnalyses ({required String projectId, }) {
    return ListProjectAnalysesVariablesBuilder(dataConnect, projectId: projectId,);
  }
  
  
  ListOrgMeetingsVariablesBuilder listOrgMeetings ({required String organizationId, }) {
    return ListOrgMeetingsVariablesBuilder(dataConnect, organizationId: organizationId,);
  }
  
  
  GetMeetingVariablesBuilder getMeeting ({required String id, }) {
    return GetMeetingVariablesBuilder(dataConnect, id: id,);
  }
  
  
  ListActivityLogsVariablesBuilder listActivityLogs ({required String organizationId, }) {
    return ListActivityLogsVariablesBuilder(dataConnect, organizationId: organizationId,);
  }
  
  
  AdminListUserSecretKeysVariablesBuilder adminListUserSecretKeys ({required String userUid, }) {
    return AdminListUserSecretKeysVariablesBuilder(dataConnect, userUid: userUid,);
  }
  
  
  AdminPlatformCountsVariablesBuilder adminPlatformCounts () {
    return AdminPlatformCountsVariablesBuilder(dataConnect, );
  }
  
  
  AdminGetMeetingJobVariablesBuilder adminGetMeetingJob ({required String id, }) {
    return AdminGetMeetingJobVariablesBuilder(dataConnect, id: id,);
  }
  
  
  ListProjectPlansVariablesBuilder listProjectPlans ({required String projectId, }) {
    return ListProjectPlansVariablesBuilder(dataConnect, projectId: projectId,);
  }
  
  
  GetProjectPlanVariablesBuilder getProjectPlan ({required String id, }) {
    return GetProjectPlanVariablesBuilder(dataConnect, id: id,);
  }
  
  
  ListMyNotificationsVariablesBuilder listMyNotifications ({required String organizationId, required String recipientUid, }) {
    return ListMyNotificationsVariablesBuilder(dataConnect, organizationId: organizationId,recipientUid: recipientUid,);
  }
  

  static ConnectorConfig connectorConfig = ConnectorConfig(
    'us-central1',
    'default',
    'resiliencesoft-briefly-ai-service',
  );

  DefaultConnector({required this.dataConnect});
  static DefaultConnector get instance {
    
    return DefaultConnector(
        dataConnect: FirebaseDataConnect.instanceFor(
            connectorConfig: connectorConfig,
            
            sdkType: CallerSDKType.generated));
  }

  FirebaseDataConnect dataConnect;
}
