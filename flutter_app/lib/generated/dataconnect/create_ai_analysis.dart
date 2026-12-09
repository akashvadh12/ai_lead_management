part of 'default.dart';

class CreateAiAnalysisVariablesBuilder {
  String organizationId;
  String leadId;
  String projectId;
  String title;
  String sourceType;
  String sourceFileName;
  String language;
  String provider;
  Optional<String> _transcriptionModel = Optional.optional(nativeFromJson, nativeToJson);
  String analysisModel;
  String transcriptJson;
  String analysisJson;
  String createdByName;

  final FirebaseDataConnect _dataConnect;  CreateAiAnalysisVariablesBuilder transcriptionModel(String? t) {
   _transcriptionModel.value = t;
   return this;
  }

  CreateAiAnalysisVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.leadId,required  this.projectId,required  this.title,required  this.sourceType,required  this.sourceFileName,required  this.language,required  this.provider,required  this.analysisModel,required  this.transcriptJson,required  this.analysisJson,required  this.createdByName,});
  Deserializer<CreateAiAnalysisData> dataDeserializer = (dynamic json)  => CreateAiAnalysisData.fromJson(jsonDecode(json));
  Serializer<CreateAiAnalysisVariables> varsSerializer = (CreateAiAnalysisVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<CreateAiAnalysisData, CreateAiAnalysisVariables>> execute() {
    return ref().execute();
  }

  MutationRef<CreateAiAnalysisData, CreateAiAnalysisVariables> ref() {
    CreateAiAnalysisVariables vars= CreateAiAnalysisVariables(organizationId: organizationId,leadId: leadId,projectId: projectId,title: title,sourceType: sourceType,sourceFileName: sourceFileName,language: language,provider: provider,transcriptionModel: _transcriptionModel,analysisModel: analysisModel,transcriptJson: transcriptJson,analysisJson: analysisJson,createdByName: createdByName,);
    return _dataConnect.mutation("CreateAiAnalysis", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class CreateAiAnalysisAiAnalysisInsert {
  final String id;
  CreateAiAnalysisAiAnalysisInsert.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateAiAnalysisAiAnalysisInsert otherTyped = other as CreateAiAnalysisAiAnalysisInsert;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  CreateAiAnalysisAiAnalysisInsert({
    required this.id,
  });
}

@immutable
class CreateAiAnalysisData {
  final CreateAiAnalysisAiAnalysisInsert aiAnalysis_insert;
  CreateAiAnalysisData.fromJson(dynamic json):
  
  aiAnalysis_insert = CreateAiAnalysisAiAnalysisInsert.fromJson(json['aiAnalysis_insert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateAiAnalysisData otherTyped = other as CreateAiAnalysisData;
    return aiAnalysis_insert == otherTyped.aiAnalysis_insert;
    
  }
  @override
  int get hashCode => aiAnalysis_insert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['aiAnalysis_insert'] = aiAnalysis_insert.toJson();
    return json;
  }

  CreateAiAnalysisData({
    required this.aiAnalysis_insert,
  });
}

@immutable
class CreateAiAnalysisVariables {
  final String organizationId;
  final String leadId;
  final String projectId;
  final String title;
  final String sourceType;
  final String sourceFileName;
  final String language;
  final String provider;
  late final Optional<String>transcriptionModel;
  final String analysisModel;
  final String transcriptJson;
  final String analysisJson;
  final String createdByName;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  CreateAiAnalysisVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  leadId = nativeFromJson<String>(json['leadId']),
  projectId = nativeFromJson<String>(json['projectId']),
  title = nativeFromJson<String>(json['title']),
  sourceType = nativeFromJson<String>(json['sourceType']),
  sourceFileName = nativeFromJson<String>(json['sourceFileName']),
  language = nativeFromJson<String>(json['language']),
  provider = nativeFromJson<String>(json['provider']),
  analysisModel = nativeFromJson<String>(json['analysisModel']),
  transcriptJson = nativeFromJson<String>(json['transcriptJson']),
  analysisJson = nativeFromJson<String>(json['analysisJson']),
  createdByName = nativeFromJson<String>(json['createdByName']) {
  
  
  
  
  
  
  
  
  
  
    transcriptionModel = Optional.optional(nativeFromJson, nativeToJson);
    transcriptionModel.value = json['transcriptionModel'] == null ? null : nativeFromJson<String>(json['transcriptionModel']);
  
  
  
  
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateAiAnalysisVariables otherTyped = other as CreateAiAnalysisVariables;
    return organizationId == otherTyped.organizationId && 
    leadId == otherTyped.leadId && 
    projectId == otherTyped.projectId && 
    title == otherTyped.title && 
    sourceType == otherTyped.sourceType && 
    sourceFileName == otherTyped.sourceFileName && 
    language == otherTyped.language && 
    provider == otherTyped.provider && 
    transcriptionModel == otherTyped.transcriptionModel && 
    analysisModel == otherTyped.analysisModel && 
    transcriptJson == otherTyped.transcriptJson && 
    analysisJson == otherTyped.analysisJson && 
    createdByName == otherTyped.createdByName;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, leadId.hashCode, projectId.hashCode, title.hashCode, sourceType.hashCode, sourceFileName.hashCode, language.hashCode, provider.hashCode, transcriptionModel.hashCode, analysisModel.hashCode, transcriptJson.hashCode, analysisJson.hashCode, createdByName.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['leadId'] = nativeToJson<String>(leadId);
    json['projectId'] = nativeToJson<String>(projectId);
    json['title'] = nativeToJson<String>(title);
    json['sourceType'] = nativeToJson<String>(sourceType);
    json['sourceFileName'] = nativeToJson<String>(sourceFileName);
    json['language'] = nativeToJson<String>(language);
    json['provider'] = nativeToJson<String>(provider);
    if(transcriptionModel.state == OptionalState.set) {
      json['transcriptionModel'] = transcriptionModel.toJson();
    }
    json['analysisModel'] = nativeToJson<String>(analysisModel);
    json['transcriptJson'] = nativeToJson<String>(transcriptJson);
    json['analysisJson'] = nativeToJson<String>(analysisJson);
    json['createdByName'] = nativeToJson<String>(createdByName);
    return json;
  }

  CreateAiAnalysisVariables({
    required this.organizationId,
    required this.leadId,
    required this.projectId,
    required this.title,
    required this.sourceType,
    required this.sourceFileName,
    required this.language,
    required this.provider,
    required this.transcriptionModel,
    required this.analysisModel,
    required this.transcriptJson,
    required this.analysisJson,
    required this.createdByName,
  });
}

