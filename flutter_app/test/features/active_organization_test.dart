import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/features/organizations/domain/membership.dart';
import 'package:resiliencesoft_briefly_ai/features/organizations/presentation/organization_cubit.dart';

Membership m(String id, {String status = 'active'}) =>
    Membership.fromMap(id, {'organizationName': id, 'role': 'sales', 'status': status});

void main() {
  test('explicit selection wins when still an active member', () {
    expect(resolveActiveOrganization(memberships: [m('a'), m('b')], selected: 'b', lastUsed: 'a'), 'b');
  });

  test('falls back to last used organization', () {
    expect(resolveActiveOrganization(memberships: [m('a'), m('b')], selected: 'gone', lastUsed: 'a'), 'a');
  });

  test('single active membership is chosen automatically', () {
    expect(resolveActiveOrganization(memberships: [m('a'), m('b', status: 'inactive')], selected: null, lastUsed: null), 'a');
  });

  test('deactivated selection is ignored', () {
    expect(resolveActiveOrganization(memberships: [m('a', status: 'inactive'), m('b'), m('c')], selected: 'a', lastUsed: null), isNull);
  });

  test('no memberships → null', () {
    expect(resolveActiveOrganization(memberships: const [], selected: 'a', lastUsed: 'a'), isNull);
  });
}
