import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_stage.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../shared/widgets/common.dart';
import '../../domain/project.dart';

Color projectStatusColor(ProjectStatus s) => switch (s) {
      ProjectStatus.discovery => Colors.blue,
      ProjectStatus.planning => Colors.indigo,
      ProjectStatus.proposal => Colors.purple,
      ProjectStatus.approved => Colors.teal,
      ProjectStatus.inDevelopment => Colors.orange,
      ProjectStatus.testing => Colors.amber.shade800,
      ProjectStatus.completed => Colors.green,
      ProjectStatus.onHold => Colors.blueGrey,
      ProjectStatus.cancelled => Colors.grey,
    };

class ProjectCard extends StatelessWidget {
  const ProjectCard({super.key, required this.project, this.showLead = true});
  final Project project;
  final bool showLead;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push(AppRoutes.project(project.leadId, project.id)),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              CircleAvatar(
                backgroundColor: theme.colorScheme.tertiaryContainer,
                child: Icon(Icons.folder_outlined, color: theme.colorScheme.onTertiaryContainer),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(project.name, style: theme.textTheme.titleSmall, maxLines: 1, overflow: TextOverflow.ellipsis),
                    Text(
                      [if (showLead && project.leadName.isNotEmpty) project.leadName, project.category.label].join(' · '),
                      style: theme.textTheme.bodySmall,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 6),
                    StatusChip(label: project.status.label, color: projectStatusColor(project.status)),
                  ],
                ),
              ),
              Text(Formatters.relative(project.updatedAt), style: theme.textTheme.labelSmall),
            ],
          ),
        ),
      ),
    );
  }
}
