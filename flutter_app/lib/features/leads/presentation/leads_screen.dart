import 'package:flutter/material.dart';
import '../../../shared/widgets/motion.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_stage.dart';
import '../../../app/theme/neo.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../../team/presentation/team_cubits.dart';
import '../data/lead_repository.dart';
import '../domain/lead.dart';
import 'lead_cubits.dart';
import 'widgets/lead_card.dart';

class LeadsScreen extends StatelessWidget {
  const LeadsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    if (!orgState.permissions.can(AppPermission.leadsView)) {
      return Scaffold(
        appBar: AppBar(title: const Text('Leads')),
        body: const EmptyState(
          icon: Icons.lock_outline,
          title: 'No access to leads',
          message: 'Your role does not include viewing leads. Ask an admin if you need access.',
        ),
      );
    }
    return BlocProvider(
      key: ValueKey(orgState.activeOrganizationId),
      create: (context) => LeadListCubit(context.read<LeadRepository>(), orgState.orgId),
      child: const _LeadsView(),
    );
  }
}

class _LeadsView extends StatefulWidget {
  const _LeadsView();

  @override
  State<_LeadsView> createState() => _LeadsViewState();
}

class _LeadsViewState extends State<_LeadsView> {
  final _search = TextEditingController();

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final canCreate = context.select<OrganizationCubit, bool>((c) => c.state.permissions.can(AppPermission.leadsCreate));
    final canUpdate = context.select<OrganizationCubit, bool>((c) => c.state.permissions.can(AppPermission.leadsUpdate));
    final canDelete = context.select<OrganizationCubit, bool>((c) => c.state.permissions.can(AppPermission.leadsDelete));
    return Scaffold(
      appBar: AppBar(
        title: const Text('Leads'),
        actions: [
          BlocBuilder<LeadListCubit, LeadListState>(
            buildWhen: (a, b) => a.filter != b.filter,
            builder: (context, state) => IconButton(
              tooltip: 'Filters',
              icon: Badge(isLabelVisible: state.filter.hasServerFilters, child: const Icon(Icons.filter_list)),
              onPressed: () => _openFilters(context, state.filter),
            ),
          ),
        ],
      ),
      floatingActionButton: canCreate
          ? FloatingActionButton.extended(
              heroTag: null,
              onPressed: () => context.push('${AppRoutes.leads}/new'),
              icon: const Icon(Icons.add),
              label: const Text('New lead'),
            )
          : null,
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
            child: ContentWidth(
              child: TextField(
                controller: _search,
                decoration: InputDecoration(
                  hintText: 'Search name, company, contact, phone, tag…',
                  prefixIcon: const Icon(Icons.search, size: 20),
                  suffixIcon: ValueListenableBuilder<TextEditingValue>(
                    valueListenable: _search,
                    builder: (context, value, _) => value.text.isEmpty
                        ? const SizedBox.shrink()
                        : IconButton(
                            tooltip: 'Clear search',
                            icon: const Icon(Icons.clear),
                            onPressed: () {
                              _search.clear();
                              context.read<LeadListCubit>().setQuery('');
                            },
                          ),
                  ),
                ),
                onChanged: (v) => context.read<LeadListCubit>().setQuery(v),
              ),
            ),
          ),
          const _ActiveFilters(),
          Expanded(
            child: BlocBuilder<LeadListCubit, LeadListState>(
              builder: (context, state) => ViewStateView<List<Lead>>(
                state: state.visible,
                loading: const SkeletonList(),
                onRetry: context.read<LeadListCubit>().retry,
                data: (leads) {
                  if (leads.isEmpty) {
                    final filtered = state.filter.hasServerFilters || state.filter.query.isNotEmpty;
                    return EmptyState(
                      icon: filtered ? Icons.search_off : Icons.people_outline,
                      title: filtered ? 'No matching leads' : 'No leads yet',
                      message: filtered
                          ? (state.mayHaveMore
                              ? 'Search covers the ${state.limit} most recent leads. Load more or refine filters.'
                              : 'Try a different search or clear the filters.')
                          : 'Leads you create appear here.',
                      action: filtered
                          ? OutlinedButton(
                              onPressed: () {
                                _search.clear();
                                context.read<LeadListCubit>()
                                  ..setQuery('')
                                  ..clearFilters();
                              },
                              child: const Text('Clear filters'),
                            )
                          : null,
                    );
                  }
                  return ContentWidth(
                    child: ListView.builder(
                      padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 4, 16, 80)),
                      itemCount: leads.length + (state.mayHaveMore ? 1 : 0),
                      itemBuilder: (context, i) {
                        if (i == leads.length) {
                          return Padding(
                            padding: const EdgeInsets.symmetric(vertical: 8),
                            child: AppButton.secondary(
                              onPressed: context.read<LeadListCubit>().loadMore,
                              icon: Icons.expand_more_rounded,
                              label: 'Load more',
                            ),
                          );
                        }
                        final lead = leads[i];
                        final card = StaggerIn(
                          index: i,
                          child: LeadCard(
                            lead: lead,
                            onEdit: canUpdate ? () => context.push(AppRoutes.editLead(lead.id)) : null,
                            onDelete: canDelete ? () => _confirmDeleteLead(context, lead) : null,
                          ),
                        );
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: canDelete
                              ? Dismissible(
                                  key: ValueKey('lead-${lead.id}'),
                                  direction: DismissDirection.endToStart,
                                  confirmDismiss: (_) => _confirmDeleteLead(context, lead),
                                  background: _SwipeDeleteBackground(),
                                  child: card,
                                )
                              : card,
                        );
                      },
                    ),
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<bool> _confirmDeleteLead(BuildContext context, Lead lead) async {
    final ok = await confirmDialog(
      context,
      title: 'Delete ${lead.name}?',
      message: 'This permanently deletes the lead, its notes and all of its projects. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    );
    if (!ok || !context.mounted) return false;
    final orgId = context.read<OrganizationCubit>().state.orgId;
    final deleted = await runGuarded(
      context,
      () => context.read<LeadRepository>().deleteLead(orgId: orgId, leadId: lead.id),
      successMessage: 'Lead deleted',
    );
    return deleted;
  }

  Future<void> _openFilters(BuildContext context, LeadFilter current) async {
    final cubit = context.read<LeadListCubit>();
    final members = context.read<MembersCubit>().activeMembers;
    final result = await showModalBottomSheet<LeadFilter>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _FilterSheet(initial: current, members: [for (final m in members) (m.userId, m.displayName)]),
    );
    if (result != null) cubit.setFilter(result.copyWith(query: cubit.state.filter.query));
  }
}

class _SwipeDeleteBackground extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      alignment: Alignment.centerRight,
      padding: const EdgeInsets.symmetric(horizontal: 20),
      decoration: BoxDecoration(
        color: scheme.error,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Icon(Icons.delete_outline, color: scheme.onError),
    );
  }
}

class _ActiveFilters extends StatelessWidget {
  const _ActiveFilters();

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<LeadListCubit, LeadListState>(
      buildWhen: (a, b) => a.filter != b.filter,
      builder: (context, state) {
        final f = state.filter;
        if (!f.hasServerFilters) return const SizedBox.shrink();
        final cubit = context.read<LeadListCubit>();
        final members = context.read<MembersCubit>();
        return SizedBox(
          height: 44,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            children: [
              if (f.archived)
                _chip('Archived', () => cubit.setFilter(f.copyWith(archived: false))),
              if (f.status != null) _chip(f.status!.label, () => cubit.setFilter(f.copyWith(status: () => null))),
              if (f.priority != null)
                _chip('${f.priority!.label} priority', () => cubit.setFilter(f.copyWith(priority: () => null))),
              if (f.assignedTo != null)
                _chip(
                  'Assigned: ${members.byId(f.assignedTo)?.displayName ?? 'member'}',
                  () => cubit.setFilter(f.copyWith(assignedTo: () => null)),
                ),
            ],
          ),
        );
      },
    );
  }

  Widget _chip(String label, VoidCallback onRemove) => Padding(
        padding: const EdgeInsets.only(right: 8),
        child: InputChip(
          avatar: const Icon(Icons.filter_alt_outlined, size: 16),
          label: Text(label),
          onDeleted: onRemove,
          visualDensity: VisualDensity.compact,
        ),
      );
}

class _FilterSheet extends StatefulWidget {
  const _FilterSheet({required this.initial, required this.members});
  final LeadFilter initial;
  final List<(String, String)> members;

  @override
  State<_FilterSheet> createState() => _FilterSheetState();
}

class _FilterSheetState extends State<_FilterSheet> {
  late LeadFilter _filter = widget.initial;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.tune_rounded, color: scheme.primary),
                const SizedBox(width: 10),
                Expanded(child: Text('Filter leads', style: theme.textTheme.titleLarge)),
              ],
            ),
            const SizedBox(height: 8),
            Text('Narrow the list by status, priority or assignee.', style: theme.textTheme.bodySmall),
            const SizedBox(height: 20),
            _FilterBlock(
              title: 'Status',
              icon: Icons.flag_outlined,
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final s in LeadStatus.values)
                    FilterChip(
                      avatar: Icon(Icons.circle, size: 10, color: scheme.primary),
                      label: Text(s.label),
                      selected: _filter.status == s,
                      showCheckmark: false,
                      onSelected: (on) => setState(() => _filter = _filter.copyWith(status: () => on ? s : null)),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            _FilterBlock(
              title: 'Priority',
              icon: Icons.priority_high_rounded,
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final p in LeadPriority.values)
                    FilterChip(
                      label: Text(p.label),
                      selected: _filter.priority == p,
                      showCheckmark: false,
                      onSelected: (on) => setState(() => _filter = _filter.copyWith(priority: () => on ? p : null)),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            _FilterBlock(
              title: 'Assignee',
              icon: Icons.person_outline,
              child: DropdownButtonFormField<String?>(
                initialValue: _filter.assignedTo,
                decoration: const InputDecoration(hintText: 'Anyone', isDense: true),
                items: [
                  const DropdownMenuItem<String?>(value: null, child: Text('Anyone')),
                  for (final m in widget.members) DropdownMenuItem<String?>(value: m.$1, child: Text(m.$2)),
                ],
                onChanged: (v) => setState(() => _filter = _filter.copyWith(assignedTo: () => v)),
              ),
            ),
            const SizedBox(height: 8),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              secondary: Icon(Icons.archive_outlined, color: scheme.onSurfaceVariant),
              title: const Text('Show archived'),
              subtitle: const Text('Include leads that were archived'),
              value: _filter.archived,
              onChanged: (v) => setState(() => _filter = _filter.copyWith(archived: v)),
            ),
            const SizedBox(height: 20),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => Navigator.of(context).pop(LeadFilter(query: _filter.query)),
                    child: const Text('Clear all'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: FilledButton.icon(
                    onPressed: () => Navigator.of(context).pop(_filter),
                    icon: const Icon(Icons.check),
                    label: const Text('Apply'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _FilterBlock extends StatelessWidget {
  const _FilterBlock({required this.title, required this.icon, required this.child});
  final String title;
  final IconData icon;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return NeoCard(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 18, color: theme.colorScheme.primary),
              const SizedBox(width: 8),
              Text(title, style: theme.textTheme.titleSmall),
            ],
          ),
          const SizedBox(height: 10),
          child,
        ],
      ),
    );
  }
}
