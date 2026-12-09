import '../../../core/utils/firestore_utils.dart';

/// `users/{userId}` document.
class UserProfile {
  const UserProfile({
    required this.id,
    required this.name,
    required this.email,
    this.phone = '',
    this.photoUrl,
    this.lastOrganizationId,
    this.createdAt,
    this.updatedAt,
  });

  final String id;
  final String name;
  final String email;
  final String phone;
  final String? photoUrl;
  final String? lastOrganizationId;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  factory UserProfile.fromMap(String id, Map<String, dynamic> data) => UserProfile(
        id: id,
        name: asString(data['name']),
        email: asString(data['email']),
        phone: asString(data['phone']),
        photoUrl: asNullableString(data['photoUrl']),
        lastOrganizationId: asNullableString(data['lastOrganizationId']),
        createdAt: asDateTime(data['createdAt']),
        updatedAt: asDateTime(data['updatedAt']),
      );
}
