import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_stage.dart';
import '../../../../app/theme/app_palette.dart';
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
          padding: const EdgeInsets.fromLTRB(14, 14, 14, 14),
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
