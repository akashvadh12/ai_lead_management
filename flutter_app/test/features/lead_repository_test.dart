import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/core/firebase/callable_client.dart';
import 'package:resiliencesoft_briefly_ai/features/leads/data/lead_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/leads/domain/lead.dart';

class RecordingCallable implements CallableClient {
  final calls = <(String, Map<String, dynamic>)>[];
  @override
  Future<Map<String, dynamic>> call(String name, Map<String, dynamic> data) async {
    calls.add((name, data));
    return {'ok': true};
  }
}

void main() {
  late RecordingCallable callable;
  late LeadRepository repo;

  setUp(() {
    callable = RecordingCallable();
    repo = LeadRepository(callable);
  });

  test('LeadInput normalises name, email and deduplicates tags', () {
    const input = LeadInput(
      name: '  ABC Hospital ',
      email: 'INFO@ABC.COM',
      tags: ['health', 'Health', ' ', 'web'],
    );
    final map = input.toMap();
    expect(map['name'], 'ABC Hospital');
    expect(map['email'], 'info@abc.com');
    expect(map['tags'], ['health', 'web']);
    expect(map['status'], 'new');
  });

  test('LeadFilter detects active server filters', () {
    expect(const LeadFilter().hasServerFilters, isFalse);
    expect(const LeadFilter(archived: true).hasServerFilters, isTrue);
    expect(const LeadFilter(status: LeadStatus.proposal).hasServerFilters, isTrue);
  });

  test('deleteLead delegates cascade deletion to Cloud Function', () async {
    await repo.deleteLead(orgId: 'org1', leadId: 'l1');
    expect(callable.calls.single.$1, 'deleteLead');
    expect(callable.calls.single.$2, {'organizationId': 'org1', 'leadId': 'l1'});
  });
}
