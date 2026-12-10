part of 'default.dart';

class UpdateOrganizationProfileVariablesBuilder {
  String id;
  String name;
  String industry;
  String website;
  String phone;
  String address;
  String description;

  final FirebaseDataConnect _dataConnect;
  UpdateOrganizationProfileVariablesBuilder(this._dataConnect, {required  this.id,required  this.name,required  this.industry,required  this.website,required  this.phone,required  this.address,required  this.description,});
  Deserializer<UpdateOrganizationProfileData> dataDeserializer = (dynamic json)  => UpdateOrganizationProfileData.fromJson(jsonDecode(json));
  Serializer<UpdateOrganizationProfileVariables> varsSerializer = (UpdateOrganizationProfileVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<UpdateOrganizationProfileData, UpdateOrganizationProfileVariables>> execute() {
    return ref().execute();
  }

  MutationRef<UpdateOrganizationProfileData, UpdateOrganizationProfileVariables> ref() {
    UpdateOrganizationProfileVariables vars= UpdateOrganizationProfileVariables(id: id,name: name,industry: industry,website: website,phone: phone,address: address,description: description,);
    return _dataConnect.mutation("UpdateOrganizationProfile", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class UpdateOrganizationProfileOrganizationUpdate {
  final String id;
  UpdateOrganizationProfileOrganizationUpdate.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateOrganizationProfileOrganizationUpdate otherTyped = other as UpdateOrganizationProfileOrganizationUpdate;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  UpdateOrganizationProfileOrganizationUpdate({
    required this.id,
  });
}

@immutable
class UpdateOrganizationProfileData {
  final UpdateOrganizationProfileOrganizationUpdate? organization_update;
  UpdateOrganizationProfileData.fromJson(dynamic json):
  
  organization_update = json['organization_update'] == null ? null : UpdateOrganizationProfileOrganizationUpdate.fromJson(json['organization_update']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateOrganizationProfileData otherTyped = other as UpdateOrganizationProfileData;
    return organization_update == otherTyped.organization_update;
    
  }
  @override
  int get hashCode => organization_update.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (organization_update != null) {
      json['organization_update'] = organization_update!.toJson();
    }
    return json;
  }

  UpdateOrganizationProfileData({
    this.organization_update,
  });
}

@immutable
class UpdateOrganizationProfileVariables {
  final String id;
  final String name;
  final String industry;
  final String website;
  final String phone;
  final String address;
  final String description;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  UpdateOrganizationProfileVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']),
  name = nativeFromJson<String>(json['name']),
  industry = nativeFromJson<String>(json['industry']),
  website = nativeFromJson<String>(json['website']),
  phone = nativeFromJson<String>(json['phone']),
  address = nativeFromJson<String>(json['address']),
  description = nativeFromJson<String>(json['description']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateOrganizationProfileVariables otherTyped = other as UpdateOrganizationProfileVariables;
    return id == otherTyped.id && 
    name == otherTyped.name && 
    industry == otherTyped.industry && 
    website == otherTyped.website && 
    phone == otherTyped.phone && 
    address == otherTyped.address && 
    description == otherTyped.description;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, name.hashCode, industry.hashCode, website.hashCode, phone.hashCode, address.hashCode, description.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['name'] = nativeToJson<String>(name);
    json['industry'] = nativeToJson<String>(industry);
    json['website'] = nativeToJson<String>(website);
    json['phone'] = nativeToJson<String>(phone);
    json['address'] = nativeToJson<String>(address);
    json['description'] = nativeToJson<String>(description);
    return json;
  }

  UpdateOrganizationProfileVariables({
    required this.id,
    required this.name,
    required this.industry,
    required this.website,
    required this.phone,
    required this.address,
    required this.description,
  });
}

