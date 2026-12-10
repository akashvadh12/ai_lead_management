part of 'default.dart';

class AdminPlatformCountsVariablesBuilder {
  
  final FirebaseDataConnect _dataConnect;
  AdminPlatformCountsVariablesBuilder(this._dataConnect, );
  Deserializer<AdminPlatformCountsData> dataDeserializer = (dynamic json)  => AdminPlatformCountsData.fromJson(jsonDecode(json));
  
  Future<QueryResult<AdminPlatformCountsData, void>> execute() {
    return ref().execute();
  }

  QueryRef<AdminPlatformCountsData, void> ref() {
    
    return _dataConnect.query("AdminPlatformCounts", dataDeserializer, emptySerializer, null);
  }
}

@immutable
class AdminPlatformCountsOrganizations {
  final int count_;
  AdminPlatformCountsOrganizations.fromJson(dynamic json):
  
  count_ = nativeFromJson<int>(json['_count']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformCountsOrganizations otherTyped = other as AdminPlatformCountsOrganizations;
    return count_ == otherTyped.count_;
    
  }
  @override
  int get hashCode => count_.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['_count'] = nativeToJson<int>(count_);
    return json;
  }

  AdminPlatformCountsOrganizations({
    required this.count_,
  });
}

@immutable
class AdminPlatformCountsActiveOrganizations {
  final int count_;
  AdminPlatformCountsActiveOrganizations.fromJson(dynamic json):
  
  count_ = nativeFromJson<int>(json['_count']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformCountsActiveOrganizations otherTyped = other as AdminPlatformCountsActiveOrganizations;
    return count_ == otherTyped.count_;
    
  }
  @override
  int get hashCode => count_.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['_count'] = nativeToJson<int>(count_);
    return json;
  }

  AdminPlatformCountsActiveOrganizations({
    required this.count_,
  });
}

@immutable
class AdminPlatformCountsSuspendedOrganizations {
  final int count_;
  AdminPlatformCountsSuspendedOrganizations.fromJson(dynamic json):
  
  count_ = nativeFromJson<int>(json['_count']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformCountsSuspendedOrganizations otherTyped = other as AdminPlatformCountsSuspendedOrganizations;
    return count_ == otherTyped.count_;
    
  }
  @override
  int get hashCode => count_.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['_count'] = nativeToJson<int>(count_);
    return json;
  }

  AdminPlatformCountsSuspendedOrganizations({
    required this.count_,
  });
}

@immutable
class AdminPlatformCountsUserProfiles {
  final int count_;
  AdminPlatformCountsUserProfiles.fromJson(dynamic json):
  
  count_ = nativeFromJson<int>(json['_count']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformCountsUserProfiles otherTyped = other as AdminPlatformCountsUserProfiles;
    return count_ == otherTyped.count_;
    
  }
  @override
  int get hashCode => count_.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['_count'] = nativeToJson<int>(count_);
    return json;
  }

  AdminPlatformCountsUserProfiles({
    required this.count_,
  });
}

@immutable
class AdminPlatformCountsLeads {
  final int count_;
  AdminPlatformCountsLeads.fromJson(dynamic json):
  
  count_ = nativeFromJson<int>(json['_count']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformCountsLeads otherTyped = other as AdminPlatformCountsLeads;
    return count_ == otherTyped.count_;
    
  }
  @override
  int get hashCode => count_.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['_count'] = nativeToJson<int>(count_);
    return json;
  }

  AdminPlatformCountsLeads({
    required this.count_,
  });
}

@immutable
class AdminPlatformCountsProjects {
  final int count_;
  AdminPlatformCountsProjects.fromJson(dynamic json):
  
  count_ = nativeFromJson<int>(json['_count']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformCountsProjects otherTyped = other as AdminPlatformCountsProjects;
    return count_ == otherTyped.count_;
    
  }
  @override
  int get hashCode => count_.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['_count'] = nativeToJson<int>(count_);
    return json;
  }

  AdminPlatformCountsProjects({
    required this.count_,
  });
}

@immutable
class AdminPlatformCountsAiAnalyses {
  final int count_;
  AdminPlatformCountsAiAnalyses.fromJson(dynamic json):
  
  count_ = nativeFromJson<int>(json['_count']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformCountsAiAnalyses otherTyped = other as AdminPlatformCountsAiAnalyses;
    return count_ == otherTyped.count_;
    
  }
  @override
  int get hashCode => count_.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['_count'] = nativeToJson<int>(count_);
    return json;
  }

  AdminPlatformCountsAiAnalyses({
    required this.count_,
  });
}

@immutable
class AdminPlatformCountsMeetings {
  final int count_;
  AdminPlatformCountsMeetings.fromJson(dynamic json):
  
  count_ = nativeFromJson<int>(json['_count']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformCountsMeetings otherTyped = other as AdminPlatformCountsMeetings;
    return count_ == otherTyped.count_;
    
  }
  @override
  int get hashCode => count_.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['_count'] = nativeToJson<int>(count_);
    return json;
  }

  AdminPlatformCountsMeetings({
    required this.count_,
  });
}

@immutable
class AdminPlatformCountsCompletedMeetings {
  final int count_;
  AdminPlatformCountsCompletedMeetings.fromJson(dynamic json):
  
  count_ = nativeFromJson<int>(json['_count']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformCountsCompletedMeetings otherTyped = other as AdminPlatformCountsCompletedMeetings;
    return count_ == otherTyped.count_;
    
  }
  @override
  int get hashCode => count_.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['_count'] = nativeToJson<int>(count_);
    return json;
  }

  AdminPlatformCountsCompletedMeetings({
    required this.count_,
  });
}

@immutable
class AdminPlatformCountsData {
  final List<AdminPlatformCountsOrganizations> organizations;
  final List<AdminPlatformCountsActiveOrganizations> activeOrganizations;
  final List<AdminPlatformCountsSuspendedOrganizations> suspendedOrganizations;
  final List<AdminPlatformCountsUserProfiles> userProfiles;
  final List<AdminPlatformCountsLeads> leads;
  final List<AdminPlatformCountsProjects> projects;
  final List<AdminPlatformCountsAiAnalyses> aiAnalyses;
  final List<AdminPlatformCountsMeetings> meetings;
  final List<AdminPlatformCountsCompletedMeetings> completedMeetings;
  AdminPlatformCountsData.fromJson(dynamic json):
  
  organizations = (json['organizations'] as List<dynamic>)
        .map((e) => AdminPlatformCountsOrganizations.fromJson(e))
        .toList(),
  activeOrganizations = (json['activeOrganizations'] as List<dynamic>)
        .map((e) => AdminPlatformCountsActiveOrganizations.fromJson(e))
        .toList(),
  suspendedOrganizations = (json['suspendedOrganizations'] as List<dynamic>)
        .map((e) => AdminPlatformCountsSuspendedOrganizations.fromJson(e))
        .toList(),
  userProfiles = (json['userProfiles'] as List<dynamic>)
        .map((e) => AdminPlatformCountsUserProfiles.fromJson(e))
        .toList(),
  leads = (json['leads'] as List<dynamic>)
        .map((e) => AdminPlatformCountsLeads.fromJson(e))
        .toList(),
  projects = (json['projects'] as List<dynamic>)
        .map((e) => AdminPlatformCountsProjects.fromJson(e))
        .toList(),
  aiAnalyses = (json['aiAnalyses'] as List<dynamic>)
        .map((e) => AdminPlatformCountsAiAnalyses.fromJson(e))
        .toList(),
  meetings = (json['meetings'] as List<dynamic>)
        .map((e) => AdminPlatformCountsMeetings.fromJson(e))
        .toList(),
  completedMeetings = (json['completedMeetings'] as List<dynamic>)
        .map((e) => AdminPlatformCountsCompletedMeetings.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminPlatformCountsData otherTyped = other as AdminPlatformCountsData;
    return organizations == otherTyped.organizations && 
    activeOrganizations == otherTyped.activeOrganizations && 
    suspendedOrganizations == otherTyped.suspendedOrganizations && 
    userProfiles == otherTyped.userProfiles && 
    leads == otherTyped.leads && 
    projects == otherTyped.projects && 
    aiAnalyses == otherTyped.aiAnalyses && 
    meetings == otherTyped.meetings && 
    completedMeetings == otherTyped.completedMeetings;
    
  }
  @override
  int get hashCode => Object.hashAll([organizations.hashCode, activeOrganizations.hashCode, suspendedOrganizations.hashCode, userProfiles.hashCode, leads.hashCode, projects.hashCode, aiAnalyses.hashCode, meetings.hashCode, completedMeetings.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizations'] = organizations.map((e) => e.toJson()).toList();
    json['activeOrganizations'] = activeOrganizations.map((e) => e.toJson()).toList();
    json['suspendedOrganizations'] = suspendedOrganizations.map((e) => e.toJson()).toList();
    json['userProfiles'] = userProfiles.map((e) => e.toJson()).toList();
    json['leads'] = leads.map((e) => e.toJson()).toList();
    json['projects'] = projects.map((e) => e.toJson()).toList();
    json['aiAnalyses'] = aiAnalyses.map((e) => e.toJson()).toList();
    json['meetings'] = meetings.map((e) => e.toJson()).toList();
    json['completedMeetings'] = completedMeetings.map((e) => e.toJson()).toList();
    return json;
  }

  AdminPlatformCountsData({
    required this.organizations,
    required this.activeOrganizations,
    required this.suspendedOrganizations,
    required this.userProfiles,
    required this.leads,
    required this.projects,
    required this.aiAnalyses,
    required this.meetings,
    required this.completedMeetings,
  });
}

