library resiliencesoft_briefly_ai_dataconnect;
import 'package:firebase_data_connect/firebase_data_connect.dart';
import 'package:flutter/foundation.dart';
import 'dart:convert';

part 'upsert_my_profile.dart';

part 'update_my_preferences.dart';

part 'update_organization_profile.dart';

part 'create_lead.dart';

part 'update_lead.dart';

part 'add_lead_note.dart';

part 'delete_lead_note.dart';

part 'create_project.dart';

part 'update_project.dart';

part 'create_ai_analysis.dart';

part 'delete_ai_analysis.dart';

part 'create_meeting.dart';

part 'update_meeting.dart';

part 'delete_meeting.dart';

part 'admin_upsert_user_secret_key.dart';

part 'admin_delete_user_secret_key.dart';

part 'admin_upsert_user_profile.dart';

part 'admin_upsert_platform_admin.dart';

part 'admin_create_organization.dart';

part 'admin_update_organization.dart';

part 'admin_upsert_member.dart';

part 'admin_delete_member.dart';

part 'admin_upsert_invitation.dart';

part 'admin_update_invitation_status.dart';

part 'admin_insert_activity_log.dart';

part 'admin_delete_lead_cascade.dart';

part 'admin_delete_project_cascade.dart';

part 'admin_insert_meeting_job.dart';

part 'admin_update_meeting_job.dart';

part 'admin_upsert_role_permission.dart';

part 'admin_upsert_member_permission.dart';

part 'admin_upsert_project_member.dart';

part 'create_project_plan.dart';

part 'update_project_plan_status.dart';

part 'create_notification_message.dart';

part 'get_my_profile.dart';

part 'list_my_memberships.dart';

part 'list_my_pending_invitations.dart';

part 'get_organization.dart';

part 'get_my_org_member.dart';

part 'list_org_members.dart';

part 'list_org_invitations.dart';

part 'list_leads.dart';

part 'get_lead.dart';

part 'list_lead_notes.dart';

part 'list_org_projects.dart';

part 'list_lead_projects.dart';

part 'get_project.dart';

part 'list_project_analyses.dart';

part 'list_org_meetings.dart';

part 'get_meeting.dart';

part 'list_activity_logs.dart';

part 'admin_list_user_secret_keys.dart';

part 'admin_platform_snapshot.dart';

part 'admin_platform_counts.dart';

part 'admin_list_organizations_page.dart';

part 'admin_list_meetings_page.dart';

part 'admin_get_meeting_job.dart';

part 'admin_find_meeting_job_by_key.dart';

part 'list_project_plans.dart';

part 'get_project_plan.dart';

part 'list_my_notifications.dart';







class DefaultConnector {
  
  
  UpsertMyProfileVariablesBuilder upsertMyProfile ({required String name, required String email, required String phone, }) {
    return UpsertMyProfileVariablesBuilder(dataConnect, name: name,email: email,phone: phone,);
  }
  
  
  UpdateMyPreferencesVariablesBuilder updateMyPreferences () {
    return UpdateMyPreferencesVariablesBuilder(dataConnect, );
  }
  
  
  UpdateOrganizationProfileVariablesBuilder updateOrganizationProfile ({required String id, required String name, required String industry, required String website, required String phone, required String address, required String description, }) {
    return UpdateOrganizationProfileVariablesBuilder(dataConnect, id: id,name: name,industry: industry,website: website,phone: phone,address: address,description: description,);
  }
  
  
  CreateLeadVariablesBuilder createLead ({required String organizationId, required String name, required String companyName, required String contactPerson, required String email, required String phone, required String whatsapp, required String source, required String status, required String priority, required String description, required String tagsJson, }) {
    return CreateLeadVariablesBuilder(dataConnect, organizationId: organizationId,name: name,companyName: companyName,contactPerson: contactPerson,email: email,phone: phone,whatsapp: whatsapp,source: source,status: status,priority: priority,description: description,tagsJson: tagsJson,);
  }
  
  
  UpdateLeadVariablesBuilder updateLead ({required String id, }) {
    return UpdateLeadVariablesBuilder(dataConnect, id: id,);
  }
  
  
  AddLeadNoteVariablesBuilder addLeadNote ({required String organizationId, required String leadId, required String content, required String authorName, }) {
    return AddLeadNoteVariablesBuilder(dataConnect, organizationId: organizationId,leadId: leadId,content: content,authorName: authorName,);
  }
  
  
  DeleteLeadNoteVariablesBuilder deleteLeadNote ({required String id, }) {
    return DeleteLeadNoteVariablesBuilder(dataConnect, id: id,);
  }
  
  
  CreateProjectVariablesBuilder createProject ({required String organizationId, required String leadId, required String leadName, required String name, required String description, required String category, required String status, required String objectives, required String scope, required String deliverables, required String currency, required String timeline, required String technologiesJson, }) {
    return CreateProjectVariablesBuilder(dataConnect, organizationId: organizationId,leadId: leadId,leadName: leadName,name: name,description: description,category: category,status: status,objectives: objectives,scope: scope,deliverables: deliverables,currency: currency,timeline: timeline,technologiesJson: technologiesJson,);
  }
  
  
  UpdateProjectVariablesBuilder updateProject ({required String id, }) {
    return UpdateProjectVariablesBuilder(dataConnect, id: id,);
  }
  
  
  CreateAiAnalysisVariablesBuilder createAiAnalysis ({required String organizationId, required String leadId, required String projectId, required String title, required String sourceType, required String sourceFileName, required String language, required String provider, required String analysisModel, required String transcriptJson, required String analysisJson, required String createdByName, }) {
    return CreateAiAnalysisVariablesBuilder(dataConnect, organizationId: organizationId,leadId: leadId,projectId: projectId,title: title,sourceType: sourceType,sourceFileName: sourceFileName,language: language,provider: provider,analysisModel: analysisModel,transcriptJson: transcriptJson,analysisJson: analysisJson,createdByName: createdByName,);
  }
  
  
  DeleteAiAnalysisVariablesBuilder deleteAiAnalysis ({required String id, }) {
    return DeleteAiAnalysisVariablesBuilder(dataConnect, id: id,);
  }
  
  
  CreateMeetingVariablesBuilder createMeeting ({required String organizationId, required String leadName, required String projectName, required String title, required String status, required String source, required String language, required int durationSeconds, required String provider, required String createdByName, }) {
    return CreateMeetingVariablesBuilder(dataConnect, organizationId: organizationId,leadName: leadName,projectName: projectName,title: title,status: status,source: source,language: language,durationSeconds: durationSeconds,provider: provider,createdByName: createdByName,);
  }
  
  
  UpdateMeetingVariablesBuilder updateMeeting ({required String id, }) {
    return UpdateMeetingVariablesBuilder(dataConnect, id: id,);
  }
  
  
  DeleteMeetingVariablesBuilder deleteMeeting ({required String id, }) {
    return DeleteMeetingVariablesBuilder(dataConnect, id: id,);
  }
  
  
  AdminUpsertUserSecretKeyVariablesBuilder adminUpsertUserSecretKey ({required String userUid, required String provider, required String encryptedKey, required String iv, required String salt, required String authTag, required int keyVersion, }) {
    return AdminUpsertUserSecretKeyVariablesBuilder(dataConnect, userUid: userUid,provider: provider,encryptedKey: encryptedKey,iv: iv,salt: salt,authTag: authTag,keyVersion: keyVersion,);
  }
  
  
  AdminDeleteUserSecretKeyVariablesBuilder adminDeleteUserSecretKey ({required String userUid, required String provider, }) {
    return AdminDeleteUserSecretKeyVariablesBuilder(dataConnect, userUid: userUid,provider: provider,);
  }
  
  
  AdminUpsertUserProfileVariablesBuilder adminUpsertUserProfile ({required String uid, required String name, required String email, required String phone, required String status, }) {
    return AdminUpsertUserProfileVariablesBuilder(dataConnect, uid: uid,name: name,email: email,phone: phone,status: status,);
  }
  
  
  AdminUpsertPlatformAdminVariablesBuilder adminUpsertPlatformAdmin ({required String uid, required String email, required String name, required bool active, required String updatedBy, }) {
    return AdminUpsertPlatformAdminVariablesBuilder(dataConnect, uid: uid,email: email,name: name,active: active,updatedBy: updatedBy,);
  }
  
  
  AdminCreateOrganizationVariablesBuilder adminCreateOrganization ({required String name, required String slug, required String ownerId, required String plan, required String status, required String industry, required String website, required String phone, required String address, required String description, required int maxMembers, required int maxLeads, required String rolePermissionsJson, required String updatedBy, }) {
    return AdminCreateOrganizationVariablesBuilder(dataConnect, name: name,slug: slug,ownerId: ownerId,plan: plan,status: status,industry: industry,website: website,phone: phone,address: address,description: description,maxMembers: maxMembers,maxLeads: maxLeads,rolePermissionsJson: rolePermissionsJson,updatedBy: updatedBy,);
  }
  
  
  AdminUpdateOrganizationVariablesBuilder adminUpdateOrganization ({required String id, required String updatedBy, }) {
    return AdminUpdateOrganizationVariablesBuilder(dataConnect, id: id,updatedBy: updatedBy,);
  }
  
  
  AdminUpsertMemberVariablesBuilder adminUpsertMember ({required String organizationId, required String userUid, required String name, required String email, required String role, required String permissionsJson, required String status, }) {
    return AdminUpsertMemberVariablesBuilder(dataConnect, organizationId: organizationId,userUid: userUid,name: name,email: email,role: role,permissionsJson: permissionsJson,status: status,);
  }
  
  
  AdminDeleteMemberVariablesBuilder adminDeleteMember ({required String organizationId, required String userUid, }) {
    return AdminDeleteMemberVariablesBuilder(dataConnect, organizationId: organizationId,userUid: userUid,);
  }
  
  
  AdminUpsertInvitationVariablesBuilder adminUpsertInvitation ({required String id, required String organizationId, required String organizationName, required String email, required String role, required String status, required String invitedBy, required String invitedByName, required Timestamp expiresAt, }) {
    return AdminUpsertInvitationVariablesBuilder(dataConnect, id: id,organizationId: organizationId,organizationName: organizationName,email: email,role: role,status: status,invitedBy: invitedBy,invitedByName: invitedByName,expiresAt: expiresAt,);
  }
  
  
  AdminUpdateInvitationStatusVariablesBuilder adminUpdateInvitationStatus ({required String id, required String status, }) {
    return AdminUpdateInvitationStatusVariablesBuilder(dataConnect, id: id,status: status,);
  }
  
  
  AdminInsertActivityLogVariablesBuilder adminInsertActivityLog ({required String organizationId, required String action, required String entityType, required String actorName, required String summary, }) {
    return AdminInsertActivityLogVariablesBuilder(dataConnect, organizationId: organizationId,action: action,entityType: entityType,actorName: actorName,summary: summary,);
  }
  
  
  AdminDeleteLeadCascadeVariablesBuilder adminDeleteLeadCascade ({required String leadId, }) {
    return AdminDeleteLeadCascadeVariablesBuilder(dataConnect, leadId: leadId,);
  }
  
  
  AdminDeleteProjectCascadeVariablesBuilder adminDeleteProjectCascade ({required String projectId, }) {
    return AdminDeleteProjectCascadeVariablesBuilder(dataConnect, projectId: projectId,);
  }
  
  
  AdminInsertMeetingJobVariablesBuilder adminInsertMeetingJob ({required String organizationId, required String meetingId, required String idempotencyKey, required String triggeredBy, }) {
    return AdminInsertMeetingJobVariablesBuilder(dataConnect, organizationId: organizationId,meetingId: meetingId,idempotencyKey: idempotencyKey,triggeredBy: triggeredBy,);
  }
  
  
  AdminUpdateMeetingJobVariablesBuilder adminUpdateMeetingJob ({required String id, }) {
    return AdminUpdateMeetingJobVariablesBuilder(dataConnect, id: id,);
  }
  
  
  AdminUpsertRolePermissionVariablesBuilder adminUpsertRolePermission ({required String organizationId, required String role, required String permission, required bool allowed, required String updatedBy, }) {
    return AdminUpsertRolePermissionVariablesBuilder(dataConnect, organizationId: organizationId,role: role,permission: permission,allowed: allowed,updatedBy: updatedBy,);
  }
  
  
  AdminUpsertMemberPermissionVariablesBuilder adminUpsertMemberPermission ({required String organizationId, required String userUid, required String permission, required bool allowed, }) {
    return AdminUpsertMemberPermissionVariablesBuilder(dataConnect, organizationId: organizationId,userUid: userUid,permission: permission,allowed: allowed,);
  }
  
  
  AdminUpsertProjectMemberVariablesBuilder adminUpsertProjectMember ({required String projectId, required String organizationId, required String userUid, required String roleTag, }) {
    return AdminUpsertProjectMemberVariablesBuilder(dataConnect, projectId: projectId,organizationId: organizationId,userUid: userUid,roleTag: roleTag,);
  }
  
  
  CreateProjectPlanVariablesBuilder createProjectPlan ({required String organizationId, required String projectId, required int version, required String title, required String summary, required String planJson, required String sourceMeetingIdsJson, required String sourceAnalysisIdsJson, required String instructions, required String provider, required String model, required String generatedBy, required String createdBy, required String createdByName, }) {
    return CreateProjectPlanVariablesBuilder(dataConnect, organizationId: organizationId,projectId: projectId,version: version,title: title,summary: summary,planJson: planJson,sourceMeetingIdsJson: sourceMeetingIdsJson,sourceAnalysisIdsJson: sourceAnalysisIdsJson,instructions: instructions,provider: provider,model: model,generatedBy: generatedBy,createdBy: createdBy,createdByName: createdByName,);
  }
  
  
  UpdateProjectPlanStatusVariablesBuilder updateProjectPlanStatus ({required String id, required String status, required String updatedBy, }) {
    return UpdateProjectPlanStatusVariablesBuilder(dataConnect, id: id,status: status,updatedBy: updatedBy,);
  }
  
  
  CreateNotificationMessageVariablesBuilder createNotificationMessage ({required String organizationId, required String recipientUid, required String recipientEmail, required String entityType, required String entityId, required String subject, required String body, required String channel, required String deliveryStatus, required String errorMessage, required String senderUid, required String senderName, }) {
    return CreateNotificationMessageVariablesBuilder(dataConnect, organizationId: organizationId,recipientUid: recipientUid,recipientEmail: recipientEmail,entityType: entityType,entityId: entityId,subject: subject,body: body,channel: channel,deliveryStatus: deliveryStatus,errorMessage: errorMessage,senderUid: senderUid,senderName: senderName,);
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
  
  
  GetMyOrgMemberVariablesBuilder getMyOrgMember ({required String organizationId, }) {
    return GetMyOrgMemberVariablesBuilder(dataConnect, organizationId: organizationId,);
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
  
  
  ListLeadProjectsVariablesBuilder listLeadProjects ({required String leadId, }) {
    return ListLeadProjectsVariablesBuilder(dataConnect, leadId: leadId,);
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
  
  
  AdminPlatformSnapshotVariablesBuilder adminPlatformSnapshot () {
    return AdminPlatformSnapshotVariablesBuilder(dataConnect, );
  }
  
  
  AdminPlatformCountsVariablesBuilder adminPlatformCounts () {
    return AdminPlatformCountsVariablesBuilder(dataConnect, );
  }
  
  
  AdminListOrganizationsPageVariablesBuilder adminListOrganizationsPage ({required int limit, required int offset, }) {
    return AdminListOrganizationsPageVariablesBuilder(dataConnect, limit: limit,offset: offset,);
  }
  
  
  AdminListMeetingsPageVariablesBuilder adminListMeetingsPage ({required int limit, required int offset, }) {
    return AdminListMeetingsPageVariablesBuilder(dataConnect, limit: limit,offset: offset,);
  }
  
  
  AdminGetMeetingJobVariablesBuilder adminGetMeetingJob ({required String id, }) {
    return AdminGetMeetingJobVariablesBuilder(dataConnect, id: id,);
  }
  
  
  AdminFindMeetingJobByKeyVariablesBuilder adminFindMeetingJobByKey ({required String meetingId, required String idempotencyKey, }) {
    return AdminFindMeetingJobByKeyVariablesBuilder(dataConnect, meetingId: meetingId,idempotencyKey: idempotencyKey,);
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
