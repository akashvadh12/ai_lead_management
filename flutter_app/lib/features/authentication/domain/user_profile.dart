import '../../../core/utils/firestore_utils.dart';

/// User profile & preferences stored in Firebase SQL Connect.
class UserProfile {
  const UserProfile({
    required this.id,
    required this.name,
    required this.email,
    this.phone = '',
    this.photoUrl,
    this.themeMode = 'system',
    this.lastOrganizationId,
    this.createdAt,
    this.updatedAt,
  });

  final String id;
  final String name;
  final String email;
  final String phone;
  final String? photoUrl;
  final String themeMode;
  final String? lastOrganizationId;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  factory UserProfile.fromMap(String id, Map<String, dynamic> data) => UserProfile(
        id: id,
        name: asString(data['name']),
        email: asString(data['email']),
        phone: asString(data['phone']),
        photoUrl: asNullableString(data['photoUrl']),
        themeMode: asString(data['themeMode'], 'system'),
        lastOrganizationId: asNullableString(data['activeOrganizationId'] ?? data['lastOrganizationId']),
        createdAt: asDateTime(data['createdAt']),
        updatedAt: asDateTime(data['updatedAt']),
      );
}
