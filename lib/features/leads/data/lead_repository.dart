import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../core/firebase/callable_client.dart';
import '../domain/lead.dart';
import '../domain/lead_note.dart';

/// Lead persistence. Create/update/archive/assign are direct Firestore writes
/// validated by Security Rules (permission + field validation). Permanent
/// deletion goes through the `deleteLead` function because sub-collections
/// (notes, projects, …) must be removed in a controlled cascade.
class LeadRepository {
  LeadRepository(this._db, this._callable);

  final FirebaseFirestore _db;
  final CallableClient _callable;

  CollectionReference<Map<String, dynamic>> _leads(String orgId) =>
      _db.collection('organizations').doc(orgId).collection('leads');

  Query<Map<String, dynamic>> buildQuery(String orgId, LeadFilter filter, {required int limit}) {
    Query<Map<String, dynamic>> query = _leads(orgId).where('archived', isEqualTo: filter.archived);
    if (filter.status != null) query = query.where('status', isEqualTo: filter.status!.key);
    if (filter.priority != null) query = query.where('priority', isEqualTo: filter.priority!.key);
    if (filter.assignedTo != null) query = query.where('assignedTo', isEqualTo: filter.assignedTo);
    return query.orderBy('updatedAt', descending: true).limit(limit);
  }

  Stream<List<Lead>> watchLeads(String orgId, LeadFilter filter, {required int limit}) =>
      buildQuery(orgId, filter, limit: limit)
          .snapshots()
          .map((s) => s.docs.map((d) => Lead.fromMap(d.id, d.data())).toList());

  Stream<Lead?> watchLead(String orgId, String leadId) =>
      _leads(orgId).doc(leadId).snapshots().map((s) => s.exists ? Lead.fromMap(s.id, s.data()!) : null);

  Future<String> createLead({required String orgId, required String uid, required LeadInput input}) async {
    final ref = _leads(orgId).doc();
    await ref.set({
      ...input.toMap(),
      'organizationId': orgId,
      'archived': false,
      'lastContactedAt': null,
      'createdBy': uid,
      'createdAt': FieldValue.serverTimestamp(),
      'updatedBy': uid,
      'updatedAt': FieldValue.serverTimestamp(),
    });
    return ref.id;
  }

  Future<void> updateLead({
    required String orgId,
    required String leadId,
    required String uid,
    required LeadInput input,
  }) =>
      _leads(orgId).doc(leadId).update({
        ...input.toMap(),
        'updatedBy': uid,
        'updatedAt': FieldValue.serverTimestamp(),
      });

  Future<void> setArchived({
    required String orgId,
    required String leadId,
    required String uid,
    required bool archived,
  }) =>
      _leads(orgId).doc(leadId).update({
        'archived': archived,
        'updatedBy': uid,
        'updatedAt': FieldValue.serverTimestamp(),
      });

  Future<void> assign({
    required String orgId,
    required String leadId,
    required String uid,
    required String? assigneeId,
    required String? assigneeName,
  }) =>
      _leads(orgId).doc(leadId).update({
        'assignedTo': assigneeId,
        'assignedToName': assigneeId == null ? null : assigneeName,
        'updatedBy': uid,
        'updatedAt': FieldValue.serverTimestamp(),
      });

  Future<void> markContacted({required String orgId, required String leadId, required String uid}) =>
      _leads(orgId).doc(leadId).update({
        'lastContactedAt': FieldValue.serverTimestamp(),
        'updatedBy': uid,
        'updatedAt': FieldValue.serverTimestamp(),
      });

  Future<void> deleteLead({required String orgId, required String leadId}) =>
      _callable.call('deleteLead', {'organizationId': orgId, 'leadId': leadId});

  // ---- Internal notes ----

  CollectionReference<Map<String, dynamic>> _notes(String orgId, String leadId) =>
      _leads(orgId).doc(leadId).collection('notes');

  Stream<List<LeadNote>> watchNotes(String orgId, String leadId) => _notes(orgId, leadId)
      .orderBy('createdAt', descending: true)
      .limit(100)
      .snapshots()
      .map((s) => s.docs.map((d) => LeadNote.fromMap(d.id, d.data())).toList());

  Future<void> addNote({
    required String orgId,
    required String leadId,
    required String uid,
    required String authorName,
    required String content,
  }) =>
      _notes(orgId, leadId).add({
        'content': content.trim(),
        'authorId': uid,
        'authorName': authorName,
        'createdAt': FieldValue.serverTimestamp(),
      });

  Future<void> deleteNote({required String orgId, required String leadId, required String noteId}) =>
      _notes(orgId, leadId).doc(noteId).delete();
}
