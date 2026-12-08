import 'package:flutter/material.dart';

import '../../../core/utils/formatters.dart';
import '../domain/activity_log.dart';

IconData activityIcon(ActivityLog log) => switch (log.entityType) {
      'lead' => Icons.person_outline,
      'project' => Icons.folder_outlined,
      'member' || 'invitation' => Icons.group_outlined,
      'organization' => Icons.apartment_outlined,
      _ => Icons.history,
    };

class ActivityTile extends StatelessWidget {
  const ActivityTile({super.key, required this.log, this.dense = false});
  final ActivityLog log;
  final bool dense;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListTile(
      dense: dense,
      contentPadding: dense ? EdgeInsets.zero : null,
      leading: Icon(activityIcon(log), color: theme.colorScheme.primary),
      title: Text(log.summary),
      subtitle: Text(
        [if (log.actorName.isNotEmpty) log.actorName, Formatters.relative(log.createdAt)].join(' · '),
      ),
    );
  }
}
