import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_stage.dart';
import '../../../../app/theme/app_palette.dart';
import '../../../../app/theme/neo.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../shared/widgets/common.dart';
import '../../domain/lead.dart';
import 'lead_ui.dart';

/// Compact lead row for the list.
class LeadCard extends StatelessWidget {
  const LeadCard({super.key, required this.lead, this.onEdit, this.onDelete});
  final Lead lead;
  final VoidCallback? onEdit;
  final VoidCallback? onDelete;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final subtitle = [
      if (lead.companyName.isNotEmpty && lead.companyName != lead.name) lead.companyName,
      if (lead.contactPerson.isNotEmpty) lead.contactPerson,
    ].join(' · ');
    return NeoCard(
      onTap: () => context.push(AppRoutes.lead(lead.id)),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      child: Row(
        children: [
          NameAvatar(name: lead.name, radius: 18),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  lead.name,
                  style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                if (subtitle.isNotEmpty)
                  Text(subtitle, style: theme.textTheme.bodySmall, maxLines: 1, overflow: TextOverflow.ellipsis),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              StatusChip(label: lead.status.label, color: leadStatusColor(lead.status)),
              const SizedBox(height: 4),
              Text(
                Formatters.relative(lead.updatedAt),
                style: theme.textTheme.labelSmall?.copyWith(
                  color: lead.archived ? AppPalette.slate : theme.colorScheme.onSurfaceVariant,
                ),
              ),
            ],
          ),
          if (onEdit != null || onDelete != null)
            PopupMenuButton<String>(
              tooltip: 'Manage lead',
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
