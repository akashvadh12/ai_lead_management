import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_stage.dart';
import '../../../../app/theme/app_palette.dart';
import '../../../../app/theme/neo.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../shared/widgets/common.dart';
import '../../domain/project.dart';

Color projectStatusColor(ProjectStatus s) => switch (s) {
      ProjectStatus.discovery => AppPalette.blue,
      ProjectStatus.planning => AppPalette.indigo,
      ProjectStatus.proposal => AppPalette.violet,
      ProjectStatus.approved => AppPalette.teal,
      ProjectStatus.inDevelopment => AppPalette.orange,
      ProjectStatus.testing => AppPalette.amber,
      ProjectStatus.completed => AppPalette.green,
      ProjectStatus.onHold => AppPalette.slate,
      ProjectStatus.cancelled => AppPalette.slate,
    };

class ProjectCard extends StatelessWidget {
  const ProjectCard({super.key, required this.project, this.showLead = true, this.onEdit, this.onDelete});
  final Project project;
  final bool showLead;
  final VoidCallback? onEdit;
  final VoidCallback? onDelete;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return NeoCard(
      onTap: () => context.push(AppRoutes.project(project.leadId, project.id)),
      padding: const EdgeInsets.all(14),
      child: Row(
        children: [
          IconBadge(icon: Icons.folder_rounded, color: projectStatusColor(project.status), size: 44),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(project.name, style: theme.textTheme.titleSmall, maxLines: 1, overflow: TextOverflow.ellipsis),
                Text(
                  [
                    if (showLead && project.leadName.isNotEmpty)
                      project.leads.length > 1
                          ? '${project.leadName} +${project.leads.length - 1}'
                          : project.leadName,
                    project.category.label,
                  ].join(' · '),
                  style: theme.textTheme.bodySmall,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 6),
                StatusChip(label: project.status.label, color: projectStatusColor(project.status)),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Text(Formatters.relative(project.updatedAt), style: theme.textTheme.labelSmall),
          if (onEdit != null || onDelete != null)
            PopupMenuButton<String>(
              tooltip: 'Manage project',
              padding: EdgeInsets.zero,
              iconSize: 20,
              onSelected: (v) {
                if (v == 'edit') onEdit?.call();
                if (v == 'delete') onDelete?.call();
              },
              itemBuilder: (_) => [
                if (onEdit != null)
                  const PopupMenuItem(
                    value: 'edit',
                    child: ListTile(dense: true, contentPadding: EdgeInsets.zero, leading: Icon(Icons.edit_outlined), title: Text('Edit')),
                  ),
                if (onDelete != null)
                  PopupMenuItem(
                    value: 'delete',
                    child: ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      leading: Icon(Icons.delete_outline, color: theme.colorScheme.error),
                      title: Text('Delete', style: TextStyle(color: theme.colorScheme.error)),
                    ),
                  ),
              ],
            ),
        ],
      ),
    );
  }
}
