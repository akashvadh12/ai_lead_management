import '../../../core/network/api_client.dart';
import '../../../core/utils/firestore_utils.dart';
import '../domain/lead.dart';
import '../domain/lead_note.dart';

/// Lead persistence via `/api/v1/organizations/{orgId}/leads`.
class LeadRepository {
  LeadRepository(this._api);

  final ApiClient _api;

  Lead _fromMap(Map<String, dynamic> r) => Lead(
        id: asString(r['id']),
        organizationId: asString(r['organizationId']),
        name: asString(r['name']),
        companyName: asString(r['companyName']),
        contactPerson: asString(r['contactPerson']),
        email: asString(r['email']),
        phone: asString(r['phone']),
        whatsapp: asString(r['whatsapp']),
        source: LeadSource.fromKey(asString(r['source'])),
        status: LeadStatus.fromKey(asString(r['status'])),
        priority: LeadPriority.fromKey(asString(r['priority'])),
        assignedTo: asNullableString(r['assignedToUid'] ?? r['assignedTo']),
        assignedToName: asNullableString(r['assignedToName']),
        description: asString(r['description']),
        tags: r['tags'] is List ? asStringList(r['tags']) : decodeStringList(r['tagsJson'] as String?),
        archived: r['archived'] == true,
        lastContactedAt: asDateTime(r['lastContactedAt']),
        createdBy: asString(r['createdBy']),
        createdAt: asDateTime(r['createdAt']),
        updatedAt: asDateTime(r['updatedAt']),
      );

  LeadNote _noteFromMap(Map<String, dynamic> n) => LeadNote(
        id: asString(n['id']),
        content: asString(n['content']),
        authorId: asString(n['authorId']),
        authorName: asString(n['authorName']),
        createdAt: asDateTime(n['createdAt']),
      );

  Stream<List<Lead>> watchLeads(String orgId, LeadFilter filter, {required int limit}) =>
      watchSql<List<Lead>>(() async {
        final query = <String, String>{
          'archived': filter.archived.toString(),
          'limit': '$limit',
          if (filter.status != null) 'status': filter.status!.key,
          if (filter.priority != null) 'priority': filter.priority!.key,
        };
        final data = await _api.get('/organizations/$orgId/leads', query: query);
        return (data['items'] as List? ?? const [])
            .whereType<Map>()
            .map((m) => _fromMap(Map<String, dynamic>.from(m)))
            .where((l) => filter.assignedTo == null || l.assignedTo == filter.assignedTo)
            .toList();
      }, const ['leads']);

  Stream<Lead?> watchLead(String orgId, String leadId) => watchSql<Lead?>(() async {
        final data = await _api.get('/organizations/$orgId/leads/$leadId');
        if (asString(data['organizationId']) != orgId && data['id'] == null) return null;
        return _fromMap(data);
      }, const ['leads']);

  Future<String> createLead({required String orgId, required String uid, required LeadInput input}) async {
    final res = await _api.post('/organizations/$orgId/leads', {
      'name': input.name.trim(),
      'companyName': input.companyName.trim(),
      'contactPerson': input.contactPerson.trim(),
      'email': input.email.trim(),
      'phone': input.phone.trim(),
      'whatsapp': input.whatsapp.trim(),
      'source': input.source.key,
      'status': input.status.key,
      'priority': input.priority.key,
      'description': input.description.trim(),
      'tags': input.tags,
      'assignedToUid': input.assignedTo,
      'assignedToName': input.assignedToName,
    });
    SqlSyncBus.instance.notify('leads');
    return asString(res['id']);
  }

  Future<void> updateLead({
    required String orgId,
    required String leadId,
    required String uid,
    required LeadInput input,
  }) async {
    await _api.patch('/organizations/$orgId/leads/$leadId', {
      'name': input.name.trim(),
      'companyName': input.companyName.trim(),
      'contactPerson': input.contactPerson.trim(),
      'email': input.email.trim(),
      'phone': input.phone.trim(),
      'whatsapp': input.whatsapp.trim(),
      'source': input.source.key,
      'status': input.status.key,
      'priority': input.priority.key,
      'assignedToUid': input.assignedTo,
      'assignedToName': input.assignedToName,
      'description': input.description.trim(),
      'tags': input.tags,
    });
    SqlSyncBus.instance.notify('leads');
  }

  Future<void> setArchived({
    required String orgId,
    required String leadId,
    required String uid,
    required bool archived,
  }) async {
    await _api.patch('/organizations/$orgId/leads/$leadId', {'archived': archived});
    SqlSyncBus.instance.notify('leads');
  }

  Future<void> assign({
    required String orgId,
    required String leadId,
    required String uid,
    required String? assigneeId,
    required String? assigneeName,
  }) async {
    await _api.patch('/organizations/$orgId/leads/$leadId', {
      'assignedToUid': assigneeId,
      'assignedToName': assigneeId == null ? null : assigneeName,
    });
    SqlSyncBus.instance.notify('leads');
  }

  Future<void> markContacted({required String orgId, required String leadId, required String uid}) async {
    await _api.patch('/organizations/$orgId/leads/$leadId', {'status': 'contacted'});
    SqlSyncBus.instance.notify('leads');
  }

  Future<void> deleteLead({required String orgId, required String leadId}) async {
    await _api.delete('/organizations/$orgId/leads/$leadId');
    SqlSyncBus.instance.notify('leads');
    SqlSyncBus.instance.notify('projects');
    SqlSyncBus.instance.notify('analyses');
    SqlSyncBus.instance.notify('activity');
  }

  Stream<List<LeadNote>> watchNotes(String orgId, String leadId) => watchSql<List<LeadNote>>(() async {
        final data = await _api.get('/organizations/$orgId/leads/$leadId');
        return (data['notes'] as List? ?? const [])
            .whereType<Map>()
            .map((n) => _noteFromMap(Map<String, dynamic>.from(n)))
            .toList();
      }, const ['lead_notes']);

  Future<void> addNote({
    required String orgId,
    required String leadId,
    required String uid,
    required String authorName,
    required String content,
  }) async {
    await _api.post('/organizations/$orgId/leads/$leadId/notes', {
      'content': content.trim(),
    });
    SqlSyncBus.instance.notify('lead_notes');
  }

  Future<void> deleteNote({required String orgId, required String leadId, required String noteId}) async {
    await _api.delete('/organizations/$orgId/leads/$leadId/notes/$noteId');
    SqlSyncBus.instance.notify('lead_notes');
  }
}
