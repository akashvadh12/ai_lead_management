import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_stage.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../core/utils/formatters.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../ai_analysis/data/ai_analysis_repository.dart';
import '../../ai_analysis/data/ai_service.dart';
import '../../ai_analysis/presentation/project_ai_tab.dart';
import '../../organizations/domain/org_member.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../../team/presentation/team_cubits.dart';
import '../data/project_repository.dart';
import '../domain/project.dart';
import 'project_cubits.dart';
import 'widgets/project_card.dart';

class ProjectDetailsScreen extends StatelessWidget {
  const ProjectDetailsScreen({super.key, required this.leadId, required this.projectId});
  final String leadId;
  final String projectId;

  @override
  Widget build(BuildContext context) {
    final orgId = context.read<OrganizationCubit>().state.orgId;
    return BlocProvider(
      create: (c) => ProjectCubit(c.read<ProjectRepository>(), orgId, leadId, projectId),
      child: BlocBuilder<ProjectCubit, ViewState<Project?>>(
        builder: (context, state) => switch (state) {
          ViewData(data: final project?) => _ProjectDetailsView(project: project),
          ViewData() => Scaffold(
              appBar: AppBar(),
              body: const EmptyState(
                icon: Icons.search_off,
                title: 'Project not found',
                message: 'It may have been deleted, or you no longer have access.',
              ),
            ),
          _ => Scaffold(
              appBar: AppBar(),
              body: ViewStateView<Project?>(state: state, onRetry: context.read<ProjectCubit>().retry, data: (_) => const SizedBox()),
            ),
        },
      ),
    );
  }
}

class _ProjectDetailsView extends StatelessWidget {
  const _ProjectDetailsView({required this.project});
  final Project project;

  @override
  Widget build(BuildContext context) {
    final p = context.watch<OrganizationCubit>().state.permissions;
    const tabs = <(String, IconData)>[
      ('Overview', Icons.dashboard_outlined),
      ('Meetings', Icons.graphic_eq),
      ('Team', Icons.group_outlined),
    ];
    return DefaultTabController(
      length: tabs.length,
      child: Scaffold(
        appBar: AppBar(
          title: Text(project.name, overflow: TextOverflow.ellipsis),
          actions: [
            IconButton(
              tooltip: 'Project plans',
              icon: const Icon(Icons.assignment_outlined),
              onPressed: () => context.push(AppRoutes.projectPlans(project.leadId, project.id)),
            ),
            if (p.can(AppPermission.leadsView))
              IconButton(
                tooltip: 'Open lead',
                icon: const Icon(Icons.person_outline),
                onPressed: () => context.go(AppRoutes.lead(project.leadId)),
              ),
            if (p.can(AppPermission.projectsUpdate))
              IconButton(
                tooltip: 'Edit project',
                icon: const Icon(Icons.edit_outlined),
                onPressed: () => context.push(AppRoutes.editProject(project.leadId, project.id)),
              ),
            if (p.can(AppPermission.projectsDelete))
              IconButton(
                tooltip: 'Delete project',
                icon: const Icon(Icons.delete_outline),
                onPressed: () => _delete(context),
              ),
          ],
          bottom: TabBar(
            tabs: [for (final t in tabs) Tab(text: t.$1, icon: Icon(t.$2, size: 20))],
          ),
        ),
        body: TabBarView(
          children: [
            _OverviewTab(project: project),
            ProjectAiTab(project: project),
            _TeamTab(project: project),
          ],
        ),
      ),
    );
  }

  Future<void> _delete(BuildContext context) async {
    final ok = await confirmDialog(
      context,
      title: 'Delete ${project.name}?',
      message: 'This permanently deletes the project and everything stored under it. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    );
    if (!ok || !context.mounted) return;
    final orgId = context.read<OrganizationCubit>().state.orgId;
    final deleted = await runGuarded(
      context,
      () => context.read<ProjectRepository>().deleteProject(orgId: orgId, leadId: project.leadId, projectId: project.id),
      successMessage: 'Project deleted',
    );
    if (deleted && context.mounted) context.go(AppRoutes.projects);
  }
}

class _OverviewTab extends StatelessWidget {
  const _OverviewTab({required this.project});
  final Project project;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    Widget text(String label, String value) => value.isEmpty
        ? const SizedBox.shrink()
        : Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: SectionCard(title: label, child: Align(alignment: Alignment.centerLeft, child: Text(value))),
          );
    return ContentWidth(
      child: ListView(
        padding: scrollPadding(context, const EdgeInsets.all(16)),
        children: [
          SectionCard(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(project.name, style: theme.textTheme.headlineSmall),
                    ),
                    StatusChip(label: project.status.label, color: projectStatusColor(project.status)),
                  ],
                ),
                if (project.leads.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      for (final lead in project.leads)
                        ActionChip(
                          avatar: const Icon(Icons.person_outline, size: 16),
                          label: Text(lead.name.isNotEmpty ? lead.name : 'Lead'),
                          visualDensity: VisualDensity.compact,
                          onPressed: () => context.push(AppRoutes.lead(lead.id)),
                        ),
                    ],
                  ),
                ] else if (project.leadName.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(project.leadName, style: theme.textTheme.bodyMedium),
                ],
                const SizedBox(height: 12),
                Wrap(
                  spacing: 16,
                  runSpacing: 8,
                  children: [
                    _Meta(icon: Icons.category_outlined, label: project.category.label),
                    _Meta(icon: Icons.payments_outlined, label: Formatters.money(project.budget, project.currency)),
                    if (project.timeline.isNotEmpty) _Meta(icon: Icons.schedule, label: project.timeline),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          SectionCard(
            title: 'Details',
            child: Column(children: [
              InfoRow(icon: Icons.event_outlined, label: 'Created', value: Formatters.dateTime(project.createdAt)),
              InfoRow(icon: Icons.update, label: 'Updated', value: Formatters.dateTime(project.updatedAt)),
              if (project.technologies.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: Wrap(spacing: 6, runSpacing: 6, children: [
                      for (final t in project.technologies) Chip(label: Text(t), visualDensity: VisualDensity.compact),
                    ]),
                  ),
                ),
            ]),
          ),
          const SizedBox(height: 16),
          text('Description', project.description),
          text('Client objectives', project.objectives),
          text('Scope', project.scope),
          text('Deliverables', project.deliverables),
          SectionCard(
            title: 'Consolidated overview${project.overviewVersion > 0 ? ' · v${project.overviewVersion}' : ''}',
            icon: Icons.auto_awesome_outlined,
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              if (project.overview.isEmpty)
                const EmptyState(
                  icon: Icons.auto_awesome_outlined,
                  title: 'No AI overview yet',
                  message: 'Record or analyse meetings (Meetings tab), then generate the consolidated project overview here.',
                )
              else
                SelectableText(project.overview, style: theme.textTheme.bodyLarge?.copyWith(height: 1.45)),
              if (context.watch<OrganizationCubit>().state.permissions.can(AppPermission.projectsUpdate)) ...[
                const SizedBox(height: 12),
                BusyButton(
                  outlined: true,
                  icon: Icons.auto_awesome,
                  label: project.overview.isEmpty ? 'Generate overview with AI' : 'Refresh overview with AI',
                  onPressed: () => _generateOverview(context),
                ),
              ],
            ]),
          ),
        ],
      ),
    );
  }
}

class _Meta extends StatelessWidget {
  const _Meta({required this.icon, required this.label});
  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 16, color: theme.colorScheme.onSurfaceVariant),
        const SizedBox(width: 6),
        Text(label, style: theme.textTheme.labelMedium),
      ],
    );
  }
}

extension on _OverviewTab {
  Future<void> _generateOverview(BuildContext context) async {
    final orgState = context.read<OrganizationCubit>().state;
    final analysesRepo = context.read<AiAnalysisRepository>();
    final ai = context.read<AiService>();
    await runGuarded(
      context,
      () async {
        final analyses = await analysesRepo.recentAnalyses(orgState.orgId, project.leadId, project.id);
        final overview = await ai.generateProjectOverview(
          project: {
            'name': project.name,
            'client': project.leadName,
            'category': project.category.label,
            'status': project.status.label,
            'description': project.description,
            'objectives': project.objectives,
            'scope': project.scope,
            'deliverables': project.deliverables,
            'budget': project.budget == null ? '' : Formatters.money(project.budget, project.currency),
            'timeline': project.timeline,
            'technologies': project.technologies,
          },
          analyses: analyses,
        );
        await analysesRepo.updateProjectOverview(
          orgId: orgState.orgId,
          leadId: project.leadId,
          projectId: project.id,
          uid: orgState.uid!,
          overview: overview,
          currentVersion: project.overviewVersion,
        );
      },
      successMessage: 'Project overview updated',
    );
  }
}

class _TeamTab extends StatelessWidget {
  const _TeamTab({required this.project});
  final Project project;

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final canManage = orgState.permissions.can(AppPermission.projectsManage);
    return BlocBuilder<MembersCubit, ViewState<List<OrgMember>>>(
      builder: (context, state) => ViewStateView<List<OrgMember>>(
        state: state,
        onRetry: context.read<MembersCubit>().retry,
        data: (members) {
          final assigned = members.where((m) => project.assignedTeam.contains(m.userId)).toList();
          return ContentWidth(
            child: ListView(
              padding: scrollPadding(context, const EdgeInsets.all(16)),
              children: [
                Text(
                  'Assigned members can open this project even if their role cannot see all projects '
                  '(e.g. developers, testers, designers).',
                  style: Theme.of(context).textTheme.bodySmall,
                ),
                const SizedBox(height: 12),
                if (canManage)
                  OutlinedButton.icon(
                    onPressed: () => _editTeam(context, members.where((m) => m.isActive).toList()),
                    icon: const Icon(Icons.group_add_outlined),
                    label: const Text('Manage team'),
                  ),
                const SizedBox(height: 12),
                if (assigned.isEmpty)
                  const EmptyState(icon: Icons.group_outlined, title: 'No team members assigned')
                else
                  for (final m in assigned)
                    Card(
                      child: ListTile(
                        leading: NameAvatar(name: m.displayName),
                        title: Text(m.displayName),
                        subtitle: Text(m.role.label),
                      ),
                    ),
              ],
            ),
          );
        },
      ),
    );
  }

  Future<void> _editTeam(BuildContext context, List<OrgMember> members) async {
    final selected = {...project.assignedTeam};
    final result = await showDialog<Set<String>>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setState) => AlertDialog(
          title: const Text('Project team'),
          content: SizedBox(
            width: 400,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 420),
              child: ListView.builder(
                shrinkWrap: true,
                itemCount: members.length,
                itemBuilder: (context, i) {
                  final m = members[i];
                  return CheckboxListTile(
                    value: selected.contains(m.userId),
                    title: Text(m.displayName),
                    subtitle: Text(m.role.label),
                    onChanged: (v) => setState(() => v == true ? selected.add(m.userId) : selected.remove(m.userId)),
                  );
                },
              ),
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Cancel')),
            FilledButton(onPressed: () => Navigator.of(context).pop(selected), child: const Text('Save')),
          ],
        ),
      ),
    );
    if (result == null || !context.mounted) return;
    final orgState = context.read<OrganizationCubit>().state;
    await runGuarded(
      context,
      () => context.read<ProjectRepository>().setTeam(
            orgId: orgState.orgId,
            leadId: project.leadId,
            projectId: project.id,
            uid: orgState.uid!,
            memberIds: result.toList(),
          ),
      successMessage: 'Team updated',
    );
  }
}
