import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/core/permissions/app_permissions.dart';

/// The backend's canonical catalogue (functions/src/config/roles.json) must
/// match the Dart copy used for UI gating.
void main() {
  final rolesFile = File('functions/src/config/roles.json').existsSync()
      ? File('functions/src/config/roles.json')
      : File('../functions/src/config/roles.json');
  final json = jsonDecode(rolesFile.readAsStringSync()) as Map<String, dynamic>;
  final serverPermissions = [for (final p in json['permissions'] as List) (p as Map)['key'] as String];
  final serverRoles = {for (final r in json['roles'] as List) (r as Map)['key'] as String: r};

  test('permission catalogue matches backend (same keys, same order)', () {
    expect(AppPermission.all, serverPermissions);
  });

  test('permission labels and groups match backend', () {
    for (final p in json['permissions'] as List) {
      final meta = AppPermission.catalogue[(p as Map)['key']]!;
      expect(meta.label, p['label']);
      expect(meta.group, p['group']);
    }
  });

  test('roles, ranks and default permissions match backend', () {
    expect(OrgRole.values.map((r) => r.key).toList(), serverRoles.keys.toList());
    for (final role in OrgRole.values) {
      final server = serverRoles[role.key] as Map;
      expect(role.rank, server['rank'], reason: role.key);
      expect(role.label, server['label'], reason: role.key);
      final perms = (server['permissions'] as List).cast<String>();
      final expected = perms.contains('*') ? serverPermissions : perms;
      expect(role.defaultPermissions.toSet(), expected.toSet(), reason: role.key);
    }
  });
}
