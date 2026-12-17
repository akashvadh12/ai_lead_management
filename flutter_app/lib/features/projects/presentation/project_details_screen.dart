import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../documents/domain/saved_document.dart';
import '../../documents/presentation/edit_pdf_sheet.dart';

import '../../../app/app_stage.dart';
import '../../../app/theme/neo.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../core/utils/formatters.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/fade_in_list.dart';
import '../../../shared/widgets/scroll_padding.dart';
import '../../../shared/widgets/state_views.dart';
import '../../ai_analysis/data/ai_analysis_repository.dart';
import '../../ai_analysis/data/ai_service.dart';
import '../../meetings/data/meeting_repository.dart';
import '../../meetings/domain/meeting.dart';
import '../../meetings/presentation/meeting_cubits.dart';
import '../../meetings/presentation/widgets/meeting_ui.dart';
import '../../organizations/domain/org_member.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../../team/presentation/team_cubits.dart';
import '../data/project_repository.dart';
import '../domain/project.dart';
import 'project_cubits.dart';
import 'widgets/project_card.dart';

class ProjectDetailsScreen extends StatelessWidget {
  const ProjectDetailsScreen({
    super.key,
    required this.leadId,
    required this.projectId,
  });
  final String leadId;
  final String projectId;

  @override
  Widget build(BuildContext context) {
    final org = context.read<OrganizationCubit>().state;
    final canViewAll = canViewAllMeetings(org);
    return MultiBlocProvider(
      providers: [
        BlocProvider(
          create: (c) => ProjectCubit(
            c.read<ProjectRepository>(),
            org.orgId,
            leadId,
            projectId,
          ),
        ),
        BlocProvider(
          create: (c) => MeetingListCubit(
            c.read<MeetingRepository>(),
            orgId: org.orgId,
            uid: org.uid!,
            canViewAll: canViewAll,
            projectId: projectId,
            limit: 100,
          ),
        ),
      ],
      child: BlocBuilder<ProjectCubit, ViewState<Project?>>(
        builder: (context, state) => switch (state) {
          ViewData(data: final project?) => _ProjectDetailsView(
            project: project,
          ),
          ViewData() => Scaffold(
            appBar: AppBar(),
            body: const EmptyState(
              icon: Icons.search_off,
              title: 'Project not found',
              message:
                  'It may have been deleted, or you no longer have access.',
            ),
          ),
          _ => Scaffold(
            appBar: AppBar(),
            body: ViewStateView<Project?>(
              state: state,
              onRetry: context.read<ProjectCubit>().retry,
              data: (_) => const SizedBox(),
            ),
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
    final canRecord = p.can(AppPermission.meetingsRecord);
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: InkWell(
          borderRadius: BorderRadius.circular(8),
          onTap: () => _openDetailsSheet(context),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 2),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Flexible(
                  child: Text(project.name, overflow: TextOverflow.ellipsis),
                ),
                const SizedBox(width: 4),
                Icon(
                  Icons.keyboard_arrow_down_rounded,
                  size: 20,
                  color: theme.colorScheme.onSurfaceVariant,
                ),
              ],
            ),
          ),
        ),
        actions: [
          if (p.can('documents.view'))
            EditPdfButton(
              orgId: context.read<OrganizationCubit>().state.orgId,
              scope: DocumentScope.project(project.id),
              canEdit: p.can('documents.edit'),
            ),
          IconButton(
            tooltip: 'Project plans',
            icon: const Icon(Icons.assignment_outlined),
            onPressed: () => context.push(
              AppRoutes.projectPlans(project.leadId, project.id),
            ),
          ),
          // The rest sit in a menu so the project name keeps room on phones.
          PopupMenuButton<VoidCallback>(
            tooltip: 'More',
            onSelected: (action) => action(),
            itemBuilder: (_) => [
              PopupMenuItem(
                value: () => _openDetailsSheet(context),
                child: const Text('Project details & team'),
              ),
              if (p.can(AppPermission.projectsUpdate))
                PopupMenuItem(
                  value: () => context.push(
                    AppRoutes.editProject(project.leadId, project.id),
                  ),
                  child: const Text('Edit project'),
                ),
              if (p.can(AppPermission.projectsDelete))
                PopupMenuItem(
                  value: () => _delete(context),
                  child: const Text('Delete project'),
                ),
            ],
          ),
        ],
      ),
      floatingActionButton: canRecord
          ? FloatingActionButton.extended(
              heroTag: null,
              onPressed: () => context.push(
                AppRoutes.startMeeting(
                  leadId: project.leadId,
                  projectId: project.id,
                ),
              ),
              icon: const Icon(Icons.mic_rounded),
              label: const Text('New meeting'),
            )
          : null,
      body: ContentWidth(
        child: BlocBuilder<MeetingListCubit, ViewState<List<Meeting>>>(
          builder: (context, meetingState) {
            return ListView(
              padding: scrollPadding(
                context,
                const EdgeInsets.fromLTRB(16, 12, 16, 88),
              ),
              children: [
                _ProjectHeaderCard(
                  project: project,
                  onTap: () => _openDetailsSheet(context),
                ),
                const SizedBox(height: 16),
                const SectionLabel('Sessions & meetings'),
                const SizedBox(height: 4),
                switch (meetingState) {
                  ViewLoading() => const Padding(
                    padding: EdgeInsets.symmetric(vertical: 32),
                    child: LoadingView(),
                  ),
                  ViewFailure(:final error) => ErrorView(
                    error: error,
                    onRetry: context.read<MeetingListCubit>().retry,
                  ),
                  ViewData(data: final meetings) =>
                    meetings.isEmpty
                        ? EmptyState(
                            icon: Icons.graphic_eq,
                            title: 'No sessions yet',
                            message: canRecord
                                ? 'Tap "New meeting" to record or upload a session for this project.'
                                : 'Sessions recorded for this project will appear here.',
                            compact: true,
                          )
                        : FadeInListView(
                            shrinkWrap: true,
                            physics: const NeverScrollableScrollPhysics(),
                            itemCount: meetings.length,
                            separatorHeight: 8,
                            itemBuilder: (_, i) => MeetingTile(meeting: meetings[i]),
                          ),
                },
              ],
            );
          },
        ),
      ),
    );
  }

  void _openDetailsSheet(BuildContext context) {
    final projectCubit = context.read<ProjectCubit>();
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      useSafeArea: true,
      builder: (_) => BlocProvider.value(
        value: projectCubit,
        child: DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.85,
          minChildSize: 0.5,
          maxChildSize: 0.95,
          builder: (sheetCtx, scrollController) =>
              BlocBuilder<ProjectCubit, ViewState<Project?>>(
                builder: (ctx, state) {
                  final current = state.dataOrNull ?? project;
                  return _ProjectDetailsSheet(
                    project: current,
                    scrollController: scrollController,
                  );
                },
              ),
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
      () => context.read<ProjectRepository>().deleteProject(
        orgId: orgId,
        leadId: project.leadId,
        projectId: project.id,
      ),
      successMessage: 'Project deleted',
    );
    if (deleted && context.mounted) context.go(AppRoutes.projects);
  }
}

class _ProjectHeaderCard extends StatelessWidget {
  const _ProjectHeaderCard({required this.project, required this.onTap});
  final Project project;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final leadSummary = project.leads.length > 1
        ? '${project.leadName} +${project.leads.length - 1}'
        : project.leadName;
    return NeoCard(
      onTap: onTap,
      padding: const EdgeInsets.all(16),
      child: Row(
        children: [
          IconBadge(
            icon: Icons.folder_rounded,
            color: projectStatusColor(project.status),
            size: 46,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        project.name,
                        style: theme.textTheme.titleMedium,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    const SizedBox(width: 8),
                    StatusChip(
                      label: project.status.label,
                      color: projectStatusColor(project.status),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  [
                    if (leadSummary.isNotEmpty) leadSummary,
                    project.category.label,
                    '${project.assignedTeam.length} team',
                  ].join(' · '),
                  style: theme.textTheme.bodySmall,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 4),
                Text(
                  'Tap for full project details & team',
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: theme.colorScheme.primary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 6),
          Icon(
            Icons.chevron_right_rounded,
            color: theme.colorScheme.onSurfaceVariant,
          ),
        ],
      ),
    );
  }
}

class _ProjectDetailsSheet extends StatelessWidget {
  const _ProjectDetailsSheet({
    required this.project,
    required this.scrollController,
  });
  final Project project;
  final ScrollController scrollController;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final orgState = context.watch<OrganizationCubit>().state;
    final canManageTeam = orgState.permissions.can(
      AppPermission.projectsManage,
    );

    Widget textSection(String label, String value) => value.isEmpty
        ? const SizedBox.shrink()
        : Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: SectionCard(
              title: label,
              child: Align(alignment: Alignment.centerLeft, child: Text(value)),
            ),
          );

    return ContentWidth(
      child: ListView(
        controller: scrollController,
        padding: scrollPadding(
          context,
          const EdgeInsets.fromLTRB(16, 4, 16, 32),
        ),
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
                      child: Text(
                        project.name,
                        style: theme.textTheme.headlineSmall,
                      ),
                    ),
                    const SizedBox(width: 8),
                    StatusChip(
                      label: project.status.label,
                      color: projectStatusColor(project.status),
                    ),
                  ],
                ),
                if (project.leads.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      for (final lead in project.leads)
                        ActionChip(
                          avatar: const Icon(Icons.person_outline, size: 16),
                          label: Text(
                            lead.name.isNotEmpty ? lead.name : 'Lead',
                          ),
                          visualDensity: VisualDensity.compact,
                          onPressed: () {
                            Navigator.of(context).pop();
                            context.push(AppRoutes.lead(lead.id));
                          },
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
                    _Meta(
                      icon: Icons.category_outlined,
                      label: project.category.label,
                    ),
                    _Meta(
                      icon: Icons.payments_outlined,
                      label: Formatters.money(project.budget, project.currency),
                    ),
                    if (project.timeline.isNotEmpty)
                      _Meta(icon: Icons.schedule, label: project.timeline),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          SectionCard(
            title: 'Details',
            child: Column(
              children: [
                InfoRow(
                  icon: Icons.event_outlined,
                  label: 'Created',
                  value: Formatters.dateTime(project.createdAt),
                ),
                InfoRow(
                  icon: Icons.update,
                  label: 'Updated',
                  value: Formatters.dateTime(project.updatedAt),
                ),
                if (project.technologies.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: [
                          for (final t in project.technologies)
                            Chip(
                              label: Text(t),
                              visualDensity: VisualDensity.compact,
                            ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          textSection('Description', project.description),
          textSection('Client objectives', project.objectives),
          textSection('Scope', project.scope),
          textSection('Deliverables', project.deliverables),
          SectionCard(
            title: 'Team',
            icon: Icons.group_outlined,
            trailing: canManageTeam
                ? BlocBuilder<MembersCubit, ViewState<List<OrgMember>>>(
                    builder: (context, state) {
                      final members =
                          state.dataOrNull?.where((m) => m.isActive).toList() ??
                          const <OrgMember>[];
                      return TextButton.icon(
                        onPressed: members.isEmpty
                            ? null
                            : () => _editTeam(context, members),
                        icon: const Icon(Icons.group_add_outlined, size: 18),
                        label: const Text('Manage'),
                      );
                    },
                  )
                : null,
            child: BlocBuilder<MembersCubit, ViewState<List<OrgMember>>>(
              builder: (context, state) => ViewStateView<List<OrgMember>>(
                state: state,
                onRetry: context.read<MembersCubit>().retry,
                data: (members) {
                  final assigned = members
                      .where((m) => project.assignedTeam.contains(m.userId))
                      .toList();
                  if (assigned.isEmpty) {
                    return Text(
                      'No team members assigned yet.',
                      style: theme.textTheme.bodySmall,
                    );
                  }
                  return Column(
                    children: [
                      for (final m in assigned)
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          dense: true,
                          leading: NameAvatar(name: m.displayName, radius: 18),
                          title: Text(m.displayName),
                          subtitle: Text(m.role.label),
                        ),
                    ],
                  );
                },
              ),
            ),
          ),
          const SizedBox(height: 16),
          SectionCard(
            title:
                'Consolidated overview${project.overviewVersion > 0 ? ' · v${project.overviewVersion}' : ''}',
            icon: Icons.auto_awesome_outlined,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (project.overview.isEmpty)
                  const EmptyState(
                    icon: Icons.auto_awesome_outlined,
                    title: 'No AI overview yet',
                    message: 'Record or analyse sessions, then generate the consolidated project overview here.',
                    compact: true,
                  )
                else
                  SelectableText(
                    project.overview,
                    style: theme.textTheme.bodyLarge?.copyWith(height: 1.45),
                  ),
                if (orgState.permissions.can(AppPermission.projectsUpdate)) ...[
                  const SizedBox(height: 12),
                  BusyButton(
                    outlined: true,
                    icon: Icons.auto_awesome,
                    label: project.overview.isEmpty
                        ? 'Generate overview with AI'
                        : 'Refresh overview with AI',
                    onPressed: () => _generateOverview(context),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _generateOverview(BuildContext context) async {
    final orgState = context.read<OrganizationCubit>().state;
    final analysesRepo = context.read<AiAnalysisRepository>();
    final ai = context.read<AiService>();
    await runGuarded(context, () async {
      final analyses = await analysesRepo.recentAnalyses(
        orgState.orgId,
        project.leadId,
        project.id,
      );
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
          'budget': project.budget == null
              ? ''
              : Formatters.money(project.budget, project.currency),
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
    }, successMessage: 'Project overview updated');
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
                  return SwitchListTile(
                    value: selected.contains(m.userId),
                    title: Text(m.displayName),
                    subtitle: Text(m.role.label),
                    onChanged: (v) => setState(
                      () => v == true
                          ? selected.add(m.userId)
                          : selected.remove(m.userId),
                    ),
                  );
                },
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.of(context).pop(selected),
              child: const Text('Save'),
            ),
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
