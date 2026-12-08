import '../../../core/utils/firestore_utils.dart';

/// `organizations/{orgId}/leads/{leadId}/notes/{noteId}` — internal only.
class LeadNote {
  const LeadNote({
    required this.id,
    required this.content,
    required this.authorId,
    required this.authorName,
    this.createdAt,
  });

  final String id;
  final String content;
  final String authorId;
  final String authorName;
  final DateTime? createdAt;

  factory LeadNote.fromMap(String id, Map<String, dynamic> data) => LeadNote(
        id: id,
        content: asString(data['content']),
        authorId: asString(data['authorId']),
        authorName: asString(data['authorName']),
        createdAt: asDateTime(data['createdAt']),
      );
}
