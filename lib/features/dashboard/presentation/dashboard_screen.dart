import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_stage.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../authentication/presentation/session_cubit.dart';
import '../../leads/data/lead_repository.dart';
import '../../leads/domain/lead.dart';
import '../../leads/presentation/lead_cubits.dart';
import '../../leads/presentation/widgets/lead_card.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/dashboard_repository.dart';
import 'dashboard_cubit.dart';

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final permissions = orgState.permissions;
    final canLeads = permissions.can(AppPermission.leadsView);
    return MultiBlocProvider(
      key: ValueKey('${orgState.activeOrganizationId}:${permissions.permissions.length}'),
      providers: [
        BlocProvider(
          create: (context) => DashboardCubit(
            context.read<DashboardRepository>(),
            orgId: orgState.orgId,
            uid: orgState.uid!,
            permissions: permissions,
          ),
        ),
        if (canLeads)
          BlocProvider(create: (context) => LeadListCubit(context.read<LeadRepository>(), orgState.orgId)),
      ],
      child: _DashboardView(canLeads: canLeads),
    );
  }
}

class _DashboardView extends StatelessWidget {
  const _DashboardView({required this.canLeads});
  final bool canLeads;

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final name = context.select<SessionCubit, String>((c) => c.state.displayName);
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(orgState.organization?.name ?? '', style: theme.textTheme.titleMedium),
            Text(orgState.permissions.role.label, style: theme.textTheme.labelSmall),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Switch organization',
            icon: const Icon(Icons.swap_horiz),
            onPressed: () => context.go(AppRoutes.organizations),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => context.read<DashboardCubit>().refresh(),
        child: ContentWidth(
          maxWidth: 900,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(16),
            children: [
              Text('Hello, ${name.split(' ').first}', style: theme.textTheme.headlineSmall),
              const SizedBox(height: 16),
              BlocBuilder<DashboardCubit, ViewState<DashboardStats>>(
                builder: (context, state) => switch (state) {
                  ViewLoading() => const Padding(padding: EdgeInsets.all(32), child: LoadingView()),
                  ViewFailure(:final error) => ErrorView(error: error, onRetry: context.read<DashboardCubit>().refresh),
                  ViewData(data: final stats) => _StatsGrid(stats: stats),
                },
              ),
              const SizedBox(height: 24),
              if (canLeads) ...[
                Row(
                  children: [
                    Expanded(child: Text('Recent leads', style: theme.textTheme.titleMedium)),
                    TextButton(onPressed: () => context.go(AppRoutes.leads), child: const Text('View all')),
                  ],
                ),
                const SizedBox(height: 8),
                BlocBuilder<LeadListCubit, LeadListState>(
                  builder: (context, state) => ViewStateView<List<Lead>>(
                    state: state.page,
                    onRetry: context.read<LeadListCubit>().retry,
                    data: (leads) => leads.isEmpty
                        ? EmptyState(
                            icon: Icons.person_add_alt,
                            title: 'No leads yet',
                            message: 'Add your first lead to start tracking conversations.',
                            action: orgState.permissions.can(AppPermission.leadsCreate)
                                ? FilledButton.icon(
                                    onPressed: () => context.go('${AppRoutes.leads}/new'),
                                    icon: const Icon(Icons.add),
                                    label: const Text('Add lead'),
                                  )
                                : null,
                          )
                        : Column(
                            children: [
                              for (final lead in leads.take(5))
                                Padding(padding: const EdgeInsets.only(bottom: 8), child: LeadCard(lead: lead)),
                            ],
                          ),
                  ),
                ),
              ],
              const SizedBox(height: 16),
              Text(
                'Meetings, recordings, AI processing and tasks will appear here once those modules are released.',
                style: theme.textTheme.bodySmall,
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StatsGrid extends StatelessWidget {
  const _StatsGrid({required this.stats});
  final DashboardStats stats;

  @override
  Widget build(BuildContext context) {
    final tiles = <(String, int, IconData, String?)>[
      if (stats.totalLeads != null) ('Leads', stats.totalLeads!, Icons.people_alt_outlined, AppRoutes.leads),
      if (stats.openLeads != null) ('Open leads', stats.openLeads!, Icons.trending_up, AppRoutes.leads),
      if (stats.convertedLeads != null) ('Converted', stats.convertedLeads!, Icons.verified_outlined, AppRoutes.leads),
      if (stats.myLeads != null) ('Assigned to me', stats.myLeads!, Icons.assignment_ind_outlined, AppRoutes.leads),
      if (stats.activeProjects != null) ('Active projects', stats.activeProjects!, Icons.rocket_launch_outlined, AppRoutes.projects),
      if (stats.totalProjects != null) ('All projects', stats.totalProjects!, Icons.folder_outlined, AppRoutes.projects),
      if (stats.activeMembers != null) ('Team members', stats.activeMembers!, Icons.group_outlined, AppRoutes.team),
    ];
    return LayoutBuilder(
      builder: (context, constraints) {
        final columns = constraints.maxWidth > 700 ? 4 : 2;
        return GridView.count(
          crossAxisCount: columns,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 12,
          crossAxisSpacing: 12,
          childAspectRatio: 1.6,
          children: [
            for (final t in tiles)
              Card(
                clipBehavior: Clip.antiAlias,
                child: InkWell(
                  onTap: t.$4 == null ? null : () => context.go(t.$4!),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Icon(t.$3, color: Theme.of(context).colorScheme.primary),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${t.$2}', style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700)),
                            Text(t.$1, style: Theme.of(context).textTheme.bodySmall),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}
