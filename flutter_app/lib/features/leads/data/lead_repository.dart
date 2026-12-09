import 'dart:convert';

import '../../../core/firebase/callable_client.dart';
import '../../../core/utils/firestore_utils.dart';
import '../../../generated/dataconnect/default.dart';
import '../domain/lead.dart';
import '../domain/lead_note.dart';

/// Lead persistence backed by Firebase SQL Connect + Cloud Functions.
class LeadRepository {
  LeadRepository(this._callable, [DefaultConnector? connector]) : _connector = connector;

  final CallableClient _callable;
  final DefaultConnector? _connector;

  DefaultConnector get _dc => _connector ?? DefaultConnector.instance;

  Lead _fromSql(ListLeadsLeads r) => Lead(
        id: r.id,
        organizationId: r.organizationId,
        name: r.name,
        companyName: r.companyName,
        contactPerson: r.contactPerson,
        email: r.email,
        phone: r.phone,
        whatsapp: r.whatsapp,
        source: LeadSource.fromKey(r.source),
        status: LeadStatus.fromKey(r.status),
        priority: LeadPriority.fromKey(r.priority),
        assignedTo: r.assignedToUid,
        assignedToName: r.assignedToName,
        description: r.description,
        tags: decodeStringList(r.tagsJson),
        archived: r.archived,
        lastContactedAt: r.lastContactedAt?.toDateTime(),
        createdBy: r.createdBy,
        createdAt: r.createdAt.toDateTime(),
        updatedAt: r.updatedAt.toDateTime(),
      );

  Lead _fromSingleSql(GetLeadLead r) => Lead(
        id: r.id,
        organizationId: r.organizationId,
        name: r.name,
        companyName: r.companyName,
        contactPerson: r.contactPerson,
        email: r.email,
        phone: r.phone,
        whatsapp: r.whatsapp,
        source: LeadSource.fromKey(r.source),
        status: LeadStatus.fromKey(r.status),
        priority: LeadPriority.fromKey(r.priority),
        assignedTo: r.assignedToUid,
        assignedToName: r.assignedToName,
        description: r.description,
        tags: decodeStringList(r.tagsJson),
        archived: r.archived,
        lastContactedAt: r.lastContactedAt?.toDateTime(),
        createdBy: r.createdBy,
        createdAt: r.createdAt.toDateTime(),
        updatedAt: r.updatedAt.toDateTime(),
      );

  Stream<List<Lead>> watchLeads(String orgId, LeadFilter filter, {required int limit}) =>
      watchSql<List<Lead>>(() async {
        final res = await _dc.listLeads(organizationId: orgId, archived: filter.archived).execute();
        return res.data.leads
            .map(_fromSql)
            .where((l) => filter.status == null || l.status == filter.status)
            .where((l) => filter.priority == null || l.priority == filter.priority)
            .where((l) => filter.assignedTo == null || l.assignedTo == filter.assignedTo)
            .take(limit)
            .toList();
      }, const ['leads']);

  Stream<Lead?> watchLead(String orgId, String leadId) => watchSql<Lead?>(() async {
        final res = await _dc.getLead(id: leadId).execute();
        final row = res.data.lead;
        if (row == null || row.organizationId != orgId) return null;
        return _fromSingleSql(row);
      }, const ['leads']);

  Future<String> createLead({required String orgId, required String uid, required LeadInput input}) async {
    final builder = _dc.createLead(
      organizationId: orgId,
      name: input.name.trim(),
      companyName: input.companyName.trim(),
      contactPerson: input.contactPerson.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      whatsapp: input.whatsapp.trim(),
      source: input.source.key,
      status: input.status.key,
      priority: input.priority.key,
      description: input.description.trim(),
      tagsJson: jsonEncode(input.tags),
    )
      ..assignedToUid(input.assignedTo)
      ..assignedToName(input.assignedToName);
    final res = await builder.execute();
    SqlSyncBus.instance.notify('leads');
    return res.data.lead_insert.id;
  }

  Future<void> updateLead({
    required String orgId,
    required String leadId,
    required String uid,
    required LeadInput input,
  }) async {
    final builder = _dc.updateLead(id: leadId)
      ..name(input.name.trim())
      ..companyName(input.companyName.trim())
      ..contactPerson(input.contactPerson.trim())
      ..email(input.email.trim())
      ..phone(input.phone.trim())
      ..whatsapp(input.whatsapp.trim())
      ..source(input.source.key)
      ..status(input.status.key)
      ..priority(input.priority.key)
      ..assignedToUid(input.assignedTo)
      ..assignedToName(input.assignedToName)
      ..description(input.description.trim())
      ..tagsJson(jsonEncode(input.tags));
    await builder.execute();
    SqlSyncBus.instance.notify('leads');
  }

  Future<void> setArchived({
    required String orgId,
    required String leadId,
    required String uid,
    required bool archived,
  }) async {
    final builder = _dc.updateLead(id: leadId)..archived(archived);
    await builder.execute();
    SqlSyncBus.instance.notify('leads');
  }

  Future<void> assign({
    required String orgId,
    required String leadId,
    required String uid,
    required String? assigneeId,
    required String? assigneeName,
  }) async {
    final builder = _dc.updateLead(id: leadId)
      ..assignedToUid(assigneeId)
      ..assignedToName(assigneeId == null ? null : assigneeName);
    await builder.execute();
    SqlSyncBus.instance.notify('leads');
  }

  Future<void> markContacted({required String orgId, required String leadId, required String uid}) async {
    await (_dc.updateLead(id: leadId)..status('contacted')).execute();
    SqlSyncBus.instance.notify('leads');
  }

  Future<void> deleteLead({required String orgId, required String leadId}) async {
    await _callable.call('deleteLead', {'organizationId': orgId, 'leadId': leadId});
    SqlSyncBus.instance.notify('leads');
    SqlSyncBus.instance.notify('projects');
    SqlSyncBus.instance.notify('analyses');
    SqlSyncBus.instance.notify('activity');
  }

  Stream<List<LeadNote>> watchNotes(String orgId, String leadId) => watchSql<List<LeadNote>>(() async {
        final res = await _dc.listLeadNotes(leadId: leadId).execute();
        return res.data.leadNotes
            .map(
              (n) => LeadNote(
                id: n.id,
                content: n.content,
                authorId: n.authorId,
                authorName: n.authorName,
                createdAt: n.createdAt.toDateTime(),
              ),
            )
            .toList();
      }, const ['lead_notes']);

  Future<void> addNote({
    required String orgId,
    required String leadId,
    required String uid,
    required String authorName,
    required String content,
  }) async {
    await _dc
        .addLeadNote(
          organizationId: orgId,
          leadId: leadId,
          content: content.trim(),
          authorName: authorName,
        )
        .execute();
    SqlSyncBus.instance.notify('lead_notes');
  }

  Future<void> deleteNote({required String orgId, required String leadId, required String noteId}) async {
    await _dc.deleteLeadNote(id: noteId).execute();
    SqlSyncBus.instance.notify('lead_notes');
  }
}
