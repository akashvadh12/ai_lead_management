import 'package:fake_cloud_firestore/fake_cloud_firestore.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lead_intel/core/firebase/callable_client.dart';
import 'package:lead_intel/core/state/view_state.dart';
import 'package:lead_intel/features/leads/data/lead_repository.dart';
import 'package:lead_intel/features/leads/domain/lead.dart';
import 'package:lead_intel/features/leads/presentation/lead_cubits.dart';

class RecordingCallable implements CallableClient {
  final calls = <(String, Map<String, dynamic>)>[];
  @override
  Future<Map<String, dynamic>> call(String name, Map<String, dynamic> data) async {
    calls.add((name, data));
    return {'ok': true};
  }
}

void main() {
  late FakeFirebaseFirestore db;
  late RecordingCallable callable;
  late LeadRepository repo;

  setUp(() {
    db = FakeFirebaseFirestore();
    callable = RecordingCallable();
    repo = LeadRepository(db, callable);
  });

  test('createLead stores tenant, authorship and normalised fields', () async {
    final id = await repo.createLead(
      orgId: 'org1',
      uid: 'u1',
      input: const LeadInput(name: '  ABC Hospital ', email: 'INFO@ABC.COM', tags: ['health', 'Health', ' ', 'web']),
    );
    final snap = await db.doc('organizations/org1/leads/$id').get();
    final data = snap.data()!;
    expect(data['organizationId'], 'org1');
    expect(data['createdBy'], 'u1');
    expect(data['updatedBy'], 'u1');
    expect(data['archived'], false);
    expect(data['name'], 'ABC Hospital');
    expect(data['email'], 'info@abc.com');
    expect(data['tags'], ['health', 'web']);
    expect(data['status'], 'new');
  });

  test('update, assign, archive and mark contacted', () async {
    final id = await repo.createLead(orgId: 'org1', uid: 'u1', input: const LeadInput(name: 'A'));
    await repo.updateLead(
      orgId: 'org1',
      leadId: id,
      uid: 'u2',
      input: const LeadInput(name: 'A', status: LeadStatus.proposal, priority: LeadPriority.urgent),
    );
    await repo.assign(orgId: 'org1', leadId: id, uid: 'u2', assigneeId: 'u3', assigneeName: 'Asha');
    await repo.setArchived(orgId: 'org1', leadId: id, uid: 'u2', archived: true);
    await repo.markContacted(orgId: 'org1', leadId: id, uid: 'u2');
    final lead = await repo.watchLead('org1', id).first;
    expect(lead!.status, LeadStatus.proposal);
    expect(lead.priority, LeadPriority.urgent);
    expect(lead.assignedTo, 'u3');
    expect(lead.assignedToName, 'Asha');
    expect(lead.archived, isTrue);
    expect(lead.lastContactedAt, isNotNull);
    expect(lead.updatedBy, 'u2');
  });

  test('watchLeads applies server-side filters and isolates organizations', () async {
    await repo.createLead(orgId: 'org1', uid: 'u1', input: const LeadInput(name: 'One', status: LeadStatus.proposal));
    await repo.createLead(orgId: 'org1', uid: 'u1', input: const LeadInput(name: 'Two'));
    final archivedId = await repo.createLead(orgId: 'org1', uid: 'u1', input: const LeadInput(name: 'Three'));
    await repo.setArchived(orgId: 'org1', leadId: archivedId, uid: 'u1', archived: true);
    await repo.createLead(orgId: 'org2', uid: 'x', input: const LeadInput(name: 'Other org'));

    final active = await repo.watchLeads('org1', const LeadFilter(), limit: 50).first;
    expect(active.map((l) => l.name), unorderedEquals(['One', 'Two']));
    final proposals = await repo.watchLeads('org1', const LeadFilter(status: LeadStatus.proposal), limit: 50).first;
    expect(proposals.single.name, 'One');
    final archived = await repo.watchLeads('org1', const LeadFilter(archived: true), limit: 50).first;
    expect(archived.single.name, 'Three');
  });

  test('deleteLead goes through the cascading Cloud Function when deployed', () async {
    final withFunctions = LeadRepository(db, callable, useCloudFunctions: true);
    await withFunctions.deleteLead(orgId: 'org1', leadId: 'l1');
    expect(callable.calls.single.$1, 'deleteLead');
    expect(callable.calls.single.$2, {'organizationId': 'org1', 'leadId': 'l1'});
  });

  test('without Cloud Functions deleteLead cascades client-side', () async {
    final leadsRepo = LeadRepository(db, callable, useCloudFunctions: false);
    final id = await leadsRepo.createLead(orgId: 'org1', uid: 'u1', input: const LeadInput(name: 'Gone'));
    final lead = db.doc('organizations/org1/leads/$id');
    await lead.collection('notes').doc('n1').set({'content': 'x'});
    await lead.collection('projects').doc('p1').set({'name': 'P'});
    await lead.collection('projects').doc('p1').collection('aiAnalyses').doc('a1').set({'title': 'A'});
    await leadsRepo.deleteLead(orgId: 'org1', leadId: id);
    expect(callable.calls, isEmpty);
    expect((await lead.get()).exists, isFalse);
    expect((await lead.collection('notes').get()).docs, isEmpty);
    expect((await lead.collection('projects').get()).docs, isEmpty);
    expect((await lead.collection('projects').doc('p1').collection('aiAnalyses').get()).docs, isEmpty);
  });

  test('notes are added newest first and can be deleted', () async {
    await repo.addNote(orgId: 'org1', leadId: 'l1', uid: 'u1', authorName: 'Asha', content: ' first ');
    final notes = await repo.watchNotes('org1', 'l1').first;
    expect(notes.single.content, 'first');
    expect(notes.single.authorId, 'u1');
    await repo.deleteNote(orgId: 'org1', leadId: 'l1', noteId: notes.single.id);
    expect(await repo.watchNotes('org1', 'l1').first, isEmpty);
  });

  test('Lead.matches searches name, company, contact, phone and tags', () {
    const lead = Lead(id: '1', organizationId: 'o', name: 'ABC Hospital', companyName: 'ABC Group', phone: '+91 98765', tags: ['healthcare']);
    expect(lead.matches('hosp'), isTrue);
    expect(lead.matches('group'), isTrue);
    expect(lead.matches('98765'), isTrue);
    expect(lead.matches('HEALTH'), isTrue);
    expect(lead.matches('school'), isFalse);
    expect(lead.matches(''), isTrue);
  });

  test('LeadListCubit applies text search client-side and filters server-side', () async {
    await repo.createLead(orgId: 'org1', uid: 'u1', input: const LeadInput(name: 'ABC Hospital'));
    await repo.createLead(orgId: 'org1', uid: 'u1', input: const LeadInput(name: 'XYZ School', priority: LeadPriority.high));
    final cubit = LeadListCubit(repo, 'org1');
    await Future<void>.delayed(const Duration(milliseconds: 50));
    expect(cubit.state.visible.dataOrNull!.length, 2);
    cubit.setQuery('school');
    expect(cubit.state.visible.dataOrNull!.single.name, 'XYZ School');
    cubit.setQuery('');
    cubit.setFilter(const LeadFilter(priority: LeadPriority.high));
    expect(cubit.state.page, isA<ViewLoading<List<Lead>>>());
    await Future<void>.delayed(const Duration(milliseconds: 50));
    expect(cubit.state.visible.dataOrNull!.single.name, 'XYZ School');
    await cubit.close();
  });
}
