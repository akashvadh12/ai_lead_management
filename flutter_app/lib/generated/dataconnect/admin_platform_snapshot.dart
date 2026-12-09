part of 'default.dart';

class AdminPlatformSnapshotVariablesBuilder {
  
  final FirebaseDataConnect _dataConnect;
  AdminPlatformSnapshotVariablesBuilder(this._dataConnect, );
  Deserializer<AdminPlatformSnapshotData> dataDeserializer = (dynamic json)  => AdminPlatformSnapshotData.fromJson(jsonDecode(json));
  
  Future<QueryResult<AdminPlatformSnapshotData, void>> execute() {
    return ref().execute();
  }

  QueryRef<AdminPlatformSnapshotData, void> ref() {
    
    return _dataConnect.query("AdminPlatformSnapshot", dataDeserializer, emptySerializer, null);
  }
}

@immutable
class AdminPlatformSnapshotOrganizations {
  final String id;
  final String name;
  final String slug;
  final String ownerId;
  final String plan;
  final String status;
  final String industry;
  final String website;
  final String phone;
  final String address;
  final String description;
  final int maxMembers;
  final int maxLeads;
  final int memberCount;
  final String rolePermissionsJson;
  final Timestamp createdAt;
  final Timestamp updatedAt;
  AdminPlatformSnapshotOrganizations.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  name = nativeFromJson<String>(json['name']),
  slug = nativeFromJson<String>(json['slug']),
  ownerId = nativeFromJson<String>(json['ownerId']),
  plan = nativeFromJson<String>(json['plan']),
  status = nativeFromJson<String>(json['status']),
  industry = nativeFromJson<String>(json['industry']),
  website = nativeFromJson<String>(json['website']),
  phone = nativeFromJson<String>(json['phone']),
  address = nativeFromJson<String>(json['address']),
  description = nativeFromJson<String>(json['description']),
  maxMembers = nativeFromJson<int>(json['maxMembers']),
  maxLeads = nativeFromJson<int>(json['maxLeads']),
  memberCount = nativeFromJson<int>(json['memberCount']),
  rolePermissionsJson = nativeFromJson<String>(json['rolePermissionsJson']),
  createdAt = Timestamp.fromJson(json['createdAt']),
  updatedAt = Timestamp.fromJson(json['updatedAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformSnapshotOrganizations otherTyped = other as AdminPlatformSnapshotOrganizations;
    return id == otherTyped.id && 
    name == otherTyped.name && 
    slug == otherTyped.slug && 
    ownerId == otherTyped.ownerId && 
    plan == otherTyped.plan && 
    status == otherTyped.status && 
    industry == otherTyped.industry && 
    website == otherTyped.website && 
    phone == otherTyped.phone && 
    address == otherTyped.address && 
    description == otherTyped.description && 
    maxMembers == otherTyped.maxMembers && 
    maxLeads == otherTyped.maxLeads && 
    memberCount == otherTyped.memberCount && 
    rolePermissionsJson == otherTyped.rolePermissionsJson && 
    createdAt == otherTyped.createdAt && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, name.hashCode, slug.hashCode, ownerId.hashCode, plan.hashCode, status.hashCode, industry.hashCode, website.hashCode, phone.hashCode, address.hashCode, description.hashCode, maxMembers.hashCode, maxLeads.hashCode, memberCount.hashCode, rolePermissionsJson.hashCode, createdAt.hashCode, updatedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['name'] = nativeToJson<String>(name);
    json['slug'] = nativeToJson<String>(slug);
    json['ownerId'] = nativeToJson<String>(ownerId);
    json['plan'] = nativeToJson<String>(plan);
    json['status'] = nativeToJson<String>(status);
    json['industry'] = nativeToJson<String>(industry);
    json['website'] = nativeToJson<String>(website);
    json['phone'] = nativeToJson<String>(phone);
    json['address'] = nativeToJson<String>(address);
    json['description'] = nativeToJson<String>(description);
    json['maxMembers'] = nativeToJson<int>(maxMembers);
    json['maxLeads'] = nativeToJson<int>(maxLeads);
    json['memberCount'] = nativeToJson<int>(memberCount);
    json['rolePermissionsJson'] = nativeToJson<String>(rolePermissionsJson);
    json['createdAt'] = createdAt.toJson();
    json['updatedAt'] = updatedAt.toJson();
    return json;
  }

  AdminPlatformSnapshotOrganizations({
    required this.id,
    required this.name,
    required this.slug,
    required this.ownerId,
    required this.plan,
    required this.status,
    required this.industry,
    required this.website,
    required this.phone,
    required this.address,
    required this.description,
    required this.maxMembers,
    required this.maxLeads,
    required this.memberCount,
    required this.rolePermissionsJson,
    required this.createdAt,
    required this.updatedAt,
  });
}

@immutable
class AdminPlatformSnapshotUserProfiles {
  final String uid;
  final String name;
  final String email;
  final String phone;
  final String status;
  final Timestamp createdAt;
  AdminPlatformSnapshotUserProfiles.fromJson(dynamic json):
  
  uid = nativeFromJson<String>(json['uid']),
  name = nativeFromJson<String>(json['name']),
  email = nativeFromJson<String>(json['email']),
  phone = nativeFromJson<String>(json['phone']),
  status = nativeFromJson<String>(json['status']),
  createdAt = Timestamp.fromJson(json['createdAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformSnapshotUserProfiles otherTyped = other as AdminPlatformSnapshotUserProfiles;
    return uid == otherTyped.uid && 
    name == otherTyped.name && 
    email == otherTyped.email && 
    phone == otherTyped.phone && 
    status == otherTyped.status && 
    createdAt == otherTyped.createdAt;
    
  }
  @override
  int get hashCode => Object.hashAll([uid.hashCode, name.hashCode, email.hashCode, phone.hashCode, status.hashCode, createdAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['uid'] = nativeToJson<String>(uid);
    json['name'] = nativeToJson<String>(name);
    json['email'] = nativeToJson<String>(email);
    json['phone'] = nativeToJson<String>(phone);
    json['status'] = nativeToJson<String>(status);
    json['createdAt'] = createdAt.toJson();
    return json;
  }

  AdminPlatformSnapshotUserProfiles({
    required this.uid,
    required this.name,
    required this.email,
    required this.phone,
    required this.status,
    required this.createdAt,
  });
}

@immutable
class AdminPlatformSnapshotPlatformAdmins {
  final String uid;
  final String email;
  final String name;
  final bool active;
  AdminPlatformSnapshotPlatformAdmins.fromJson(dynamic json):
  
  uid = nativeFromJson<String>(json['uid']),
  email = nativeFromJson<String>(json['email']),
  name = nativeFromJson<String>(json['name']),
  active = nativeFromJson<bool>(json['active']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformSnapshotPlatformAdmins otherTyped = other as AdminPlatformSnapshotPlatformAdmins;
    return uid == otherTyped.uid && 
    email == otherTyped.email && 
    name == otherTyped.name && 
    active == otherTyped.active;
    
  }
  @override
  int get hashCode => Object.hashAll([uid.hashCode, email.hashCode, name.hashCode, active.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['uid'] = nativeToJson<String>(uid);
    json['email'] = nativeToJson<String>(email);
    json['name'] = nativeToJson<String>(name);
    json['active'] = nativeToJson<bool>(active);
    return json;
  }

  AdminPlatformSnapshotPlatformAdmins({
    required this.uid,
    required this.email,
    required this.name,
    required this.active,
  });
}

@immutable
class AdminPlatformSnapshotOrganizationMembers {
  final String organizationId;
  final String userUid;
  final String name;
  final String email;
  final String role;
  final String status;
  AdminPlatformSnapshotOrganizationMembers.fromJson(dynamic json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  userUid = nativeFromJson<String>(json['userUid']),
  name = nativeFromJson<String>(json['name']),
  email = nativeFromJson<String>(json['email']),
  role = nativeFromJson<String>(json['role']),
  status = nativeFromJson<String>(json['status']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformSnapshotOrganizationMembers otherTyped = other as AdminPlatformSnapshotOrganizationMembers;
    return organizationId == otherTyped.organizationId && 
    userUid == otherTyped.userUid && 
    name == otherTyped.name && 
    email == otherTyped.email && 
    role == otherTyped.role && 
    status == otherTyped.status;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, userUid.hashCode, name.hashCode, email.hashCode, role.hashCode, status.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['userUid'] = nativeToJson<String>(userUid);
    json['name'] = nativeToJson<String>(name);
    json['email'] = nativeToJson<String>(email);
    json['role'] = nativeToJson<String>(role);
    json['status'] = nativeToJson<String>(status);
    return json;
  }

  AdminPlatformSnapshotOrganizationMembers({
    required this.organizationId,
    required this.userUid,
    required this.name,
    required this.email,
    required this.role,
    required this.status,
  });
}

@immutable
class AdminPlatformSnapshotLeads {
  final String id;
  final String organizationId;
  AdminPlatformSnapshotLeads.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformSnapshotLeads otherTyped = other as AdminPlatformSnapshotLeads;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    return json;
  }

  AdminPlatformSnapshotLeads({
    required this.id,
    required this.organizationId,
  });
}

@immutable
class AdminPlatformSnapshotProjects {
  final String id;
  final String organizationId;
  AdminPlatformSnapshotProjects.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformSnapshotProjects otherTyped = other as AdminPlatformSnapshotProjects;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    return json;
  }

  AdminPlatformSnapshotProjects({
    required this.id,
    required this.organizationId,
  });
}

@immutable
class AdminPlatformSnapshotAiAnalyses {
  final String id;
  final String organizationId;
  AdminPlatformSnapshotAiAnalyses.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformSnapshotAiAnalyses otherTyped = other as AdminPlatformSnapshotAiAnalyses;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    return json;
  }

  AdminPlatformSnapshotAiAnalyses({
    required this.id,
    required this.organizationId,
  });
}

@immutable
class AdminPlatformSnapshotMeetings {
  final String id;
  final String organizationId;
  final String? leadId;
  final String leadName;
  final String? projectId;
  final String projectName;
  final String title;
  final String status;
  final String source;
  final String language;
  final int durationSeconds;
  final String? analysisId;
  final String summary;
  final String errorMessage;
  final String provider;
  final String? transcriptionModel;
  final String? analysisModel;
  final String? audioStoragePath;
  final String? audioFileName;
  final String? audioMimeType;
  final int? audioBytes;
  final String? transcriptJson;
  final String? transcriptsJson;
  final String? analysisJson;
  final String createdBy;
  final String createdByName;
  final Timestamp createdAt;
  final Timestamp updatedAt;
  AdminPlatformSnapshotMeetings.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  leadId = json['leadId'] == null ? null : nativeFromJson<String>(json['leadId']),
  leadName = nativeFromJson<String>(json['leadName']),
  projectId = json['projectId'] == null ? null : nativeFromJson<String>(json['projectId']),
  projectName = nativeFromJson<String>(json['projectName']),
  title = nativeFromJson<String>(json['title']),
  status = nativeFromJson<String>(json['status']),
  source = nativeFromJson<String>(json['source']),
  language = nativeFromJson<String>(json['language']),
  durationSeconds = nativeFromJson<int>(json['durationSeconds']),
  analysisId = json['analysisId'] == null ? null : nativeFromJson<String>(json['analysisId']),
  summary = nativeFromJson<String>(json['summary']),
  errorMessage = nativeFromJson<String>(json['errorMessage']),
  provider = nativeFromJson<String>(json['provider']),
  transcriptionModel = json['transcriptionModel'] == null ? null : nativeFromJson<String>(json['transcriptionModel']),
  analysisModel = json['analysisModel'] == null ? null : nativeFromJson<String>(json['analysisModel']),
  audioStoragePath = json['audioStoragePath'] == null ? null : nativeFromJson<String>(json['audioStoragePath']),
  audioFileName = json['audioFileName'] == null ? null : nativeFromJson<String>(json['audioFileName']),
  audioMimeType = json['audioMimeType'] == null ? null : nativeFromJson<String>(json['audioMimeType']),
  audioBytes = json['audioBytes'] == null ? null : nativeFromJson<int>(json['audioBytes']),
  transcriptJson = json['transcriptJson'] == null ? null : nativeFromJson<String>(json['transcriptJson']),
  transcriptsJson = json['transcriptsJson'] == null ? null : nativeFromJson<String>(json['transcriptsJson']),
  analysisJson = json['analysisJson'] == null ? null : nativeFromJson<String>(json['analysisJson']),
  createdBy = nativeFromJson<String>(json['createdBy']),
  createdByName = nativeFromJson<String>(json['createdByName']),
  createdAt = Timestamp.fromJson(json['createdAt']),
  updatedAt = Timestamp.fromJson(json['updatedAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformSnapshotMeetings otherTyped = other as AdminPlatformSnapshotMeetings;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    leadId == otherTyped.leadId && 
    leadName == otherTyped.leadName && 
    projectId == otherTyped.projectId && 
    projectName == otherTyped.projectName && 
    title == otherTyped.title && 
    status == otherTyped.status && 
    source == otherTyped.source && 
    language == otherTyped.language && 
    durationSeconds == otherTyped.durationSeconds && 
    analysisId == otherTyped.analysisId && 
    summary == otherTyped.summary && 
    errorMessage == otherTyped.errorMessage && 
    provider == otherTyped.provider && 
    transcriptionModel == otherTyped.transcriptionModel && 
    analysisModel == otherTyped.analysisModel && 
    audioStoragePath == otherTyped.audioStoragePath && 
    audioFileName == otherTyped.audioFileName && 
    audioMimeType == otherTyped.audioMimeType && 
    audioBytes == otherTyped.audioBytes && 
    transcriptJson == otherTyped.transcriptJson && 
    transcriptsJson == otherTyped.transcriptsJson && 
    analysisJson == otherTyped.analysisJson && 
    createdBy == otherTyped.createdBy && 
    createdByName == otherTyped.createdByName && 
    createdAt == otherTyped.createdAt && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, leadId.hashCode, leadName.hashCode, projectId.hashCode, projectName.hashCode, title.hashCode, status.hashCode, source.hashCode, language.hashCode, durationSeconds.hashCode, analysisId.hashCode, summary.hashCode, errorMessage.hashCode, provider.hashCode, transcriptionModel.hashCode, analysisModel.hashCode, audioStoragePath.hashCode, audioFileName.hashCode, audioMimeType.hashCode, audioBytes.hashCode, transcriptJson.hashCode, transcriptsJson.hashCode, analysisJson.hashCode, createdBy.hashCode, createdByName.hashCode, createdAt.hashCode, updatedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    if (leadId != null) {
      json['leadId'] = nativeToJson<String?>(leadId);
    }
    json['leadName'] = nativeToJson<String>(leadName);
    if (projectId != null) {
      json['projectId'] = nativeToJson<String?>(projectId);
    }
    json['projectName'] = nativeToJson<String>(projectName);
    json['title'] = nativeToJson<String>(title);
    json['status'] = nativeToJson<String>(status);
    json['source'] = nativeToJson<String>(source);
    json['language'] = nativeToJson<String>(language);
    json['durationSeconds'] = nativeToJson<int>(durationSeconds);
    if (analysisId != null) {
      json['analysisId'] = nativeToJson<String?>(analysisId);
    }
    json['summary'] = nativeToJson<String>(summary);
    json['errorMessage'] = nativeToJson<String>(errorMessage);
    json['provider'] = nativeToJson<String>(provider);
    if (transcriptionModel != null) {
      json['transcriptionModel'] = nativeToJson<String?>(transcriptionModel);
    }
    if (analysisModel != null) {
      json['analysisModel'] = nativeToJson<String?>(analysisModel);
    }
    if (audioStoragePath != null) {
      json['audioStoragePath'] = nativeToJson<String?>(audioStoragePath);
    }
    if (audioFileName != null) {
      json['audioFileName'] = nativeToJson<String?>(audioFileName);
    }
    if (audioMimeType != null) {
      json['audioMimeType'] = nativeToJson<String?>(audioMimeType);
    }
    if (audioBytes != null) {
      json['audioBytes'] = nativeToJson<int?>(audioBytes);
    }
    if (transcriptJson != null) {
      json['transcriptJson'] = nativeToJson<String?>(transcriptJson);
    }
    if (transcriptsJson != null) {
      json['transcriptsJson'] = nativeToJson<String?>(transcriptsJson);
    }
    if (analysisJson != null) {
      json['analysisJson'] = nativeToJson<String?>(analysisJson);
    }
    json['createdBy'] = nativeToJson<String>(createdBy);
    json['createdByName'] = nativeToJson<String>(createdByName);
    json['createdAt'] = createdAt.toJson();
    json['updatedAt'] = updatedAt.toJson();
    return json;
  }

  AdminPlatformSnapshotMeetings({
    required this.id,
    required this.organizationId,
    this.leadId,
    required this.leadName,
    this.projectId,
    required this.projectName,
    required this.title,
    required this.status,
    required this.source,
    required this.language,
    required this.durationSeconds,
    this.analysisId,
    required this.summary,
    required this.errorMessage,
    required this.provider,
    this.transcriptionModel,
    this.analysisModel,
    this.audioStoragePath,
    this.audioFileName,
    this.audioMimeType,
    this.audioBytes,
    this.transcriptJson,
    this.transcriptsJson,
    this.analysisJson,
    required this.createdBy,
    required this.createdByName,
    required this.createdAt,
    required this.updatedAt,
  });
}

@immutable
class AdminPlatformSnapshotData {
  final List<AdminPlatformSnapshotOrganizations> organizations;
  final List<AdminPlatformSnapshotUserProfiles> userProfiles;
  final List<AdminPlatformSnapshotPlatformAdmins> platformAdmins;
  final List<AdminPlatformSnapshotOrganizationMembers> organizationMembers;
  final List<AdminPlatformSnapshotLeads> leads;
  final List<AdminPlatformSnapshotProjects> projects;
  final List<AdminPlatformSnapshotAiAnalyses> aiAnalyses;
  final List<AdminPlatformSnapshotMeetings> meetings;
  AdminPlatformSnapshotData.fromJson(dynamic json):
  
  organizations = (json['organizations'] as List<dynamic>)
        .map((e) => AdminPlatformSnapshotOrganizations.fromJson(e))
        .toList(),
  userProfiles = (json['userProfiles'] as List<dynamic>)
        .map((e) => AdminPlatformSnapshotUserProfiles.fromJson(e))
        .toList(),
  platformAdmins = (json['platformAdmins'] as List<dynamic>)
        .map((e) => AdminPlatformSnapshotPlatformAdmins.fromJson(e))
        .toList(),
  organizationMembers = (json['organizationMembers'] as List<dynamic>)
        .map((e) => AdminPlatformSnapshotOrganizationMembers.fromJson(e))
        .toList(),
  leads = (json['leads'] as List<dynamic>)
        .map((e) => AdminPlatformSnapshotLeads.fromJson(e))
        .toList(),
  projects = (json['projects'] as List<dynamic>)
        .map((e) => AdminPlatformSnapshotProjects.fromJson(e))
        .toList(),
  aiAnalyses = (json['aiAnalyses'] as List<dynamic>)
        .map((e) => AdminPlatformSnapshotAiAnalyses.fromJson(e))
        .toList(),
  meetings = (json['meetings'] as List<dynamic>)
        .map((e) => AdminPlatformSnapshotMeetings.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformSnapshotData otherTyped = other as AdminPlatformSnapshotData;
    return organizations == otherTyped.organizations && 
    userProfiles == otherTyped.userProfiles && 
    platformAdmins == otherTyped.platformAdmins && 
    organizationMembers == otherTyped.organizationMembers && 
    leads == otherTyped.leads && 
    projects == otherTyped.projects && 
    aiAnalyses == otherTyped.aiAnalyses && 
    meetings == otherTyped.meetings;
    
  }
  @override
  int get hashCode => Object.hashAll([organizations.hashCode, userProfiles.hashCode, platformAdmins.hashCode, organizationMembers.hashCode, leads.hashCode, projects.hashCode, aiAnalyses.hashCode, meetings.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizations'] = organizations.map((e) => e.toJson()).toList();
    json['userProfiles'] = userProfiles.map((e) => e.toJson()).toList();
    json['platformAdmins'] = platformAdmins.map((e) => e.toJson()).toList();
    json['organizationMembers'] = organizationMembers.map((e) => e.toJson()).toList();
    json['leads'] = leads.map((e) => e.toJson()).toList();
    json['projects'] = projects.map((e) => e.toJson()).toList();
    json['aiAnalyses'] = aiAnalyses.map((e) => e.toJson()).toList();
    json['meetings'] = meetings.map((e) => e.toJson()).toList();
    return json;
  }

  AdminPlatformSnapshotData({
    required this.organizations,
    required this.userProfiles,
    required this.platformAdmins,
    required this.organizationMembers,
    required this.leads,
    required this.projects,
    required this.aiAnalyses,
    required this.meetings,
  });
}

