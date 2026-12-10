import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/features/projects/data/project_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/projects/domain/project.dart';

import 'team_repository_test.dart' show RecordingCallable;

void main() {
  late RecordingCallable callable;
  late ProjectRepository repo;

  setUp(() {
    callable = RecordingCallable();
    repo = ProjectRepository(callable);
  });

  test('ProjectInput normalises currency and deduplicates technologies', () {
    const input = ProjectInput(
      name: '  Portal  ',
      budget: 120000,
      currency: 'usd',
      technologies: ['Flutter', ' ', 'Flutter', 'Firebase'],
    );
    final map = input.toMap();
    expect(map['name'], 'Portal');
    expect(map['budget'], 120000);
    expect(map['currency'], 'USD');
    expect(map['technologies'], ['Flutter', 'Firebase']);
  });

  test('deleteProject calls cascading deleteProject Cloud Function', () async {
    await repo.deleteProject(orgId: 'org1', leadId: 'l1', projectId: 'p1');
    expect(callable.calls.single.$1, 'deleteProject');
    expect(callable.calls.single.$2, {'organizationId': 'org1', 'leadId': 'l1', 'projectId': 'p1'});
  });
}
