import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_stage.dart';
import '../../../../app/theme/app_palette.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../shared/widgets/common.dart';
import '../../domain/lead.dart';
import 'lead_ui.dart';

class LeadCard extends StatelessWidget {
  const LeadCard({super.key, required this.lead});
  final Lead lead;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final subtitle = [
      if (lead.companyName.isNotEmpty && lead.companyName != lead.name) lead.companyName,
      if (lead.contactPerson.isNotEmpty) lead.contactPerson,
    ].join(' · ');
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.go(AppRoutes.lead(lead.id)),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              NameAvatar(name: lead.name),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(lead.name, style: theme.textTheme.titleSmall, maxLines: 1, overflow: TextOverflow.ellipsis),
                    if (subtitle.isNotEmpty)
                      Text(subtitle, style: theme.textTheme.bodySmall, maxLines: 1, overflow: TextOverflow.ellipsis),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 4,
                      children: [
                        StatusChip(label: lead.status.label, color: leadStatusColor(lead.status)),
                        StatusChip(label: lead.priority.label, color: leadPriorityColor(lead.priority)),
                        if (lead.archived) const StatusChip(label: 'Archived', color: AppPalette.slate),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(Formatters.relative(lead.updatedAt), style: theme.textTheme.labelSmall),
                  if (lead.assignedToName != null) ...[
                    const SizedBox(height: 6),
                    Text(lead.assignedToName!, style: theme.textTheme.labelSmall),
                  ],
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
