import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_stage.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/project_repository.dart';
import '../domain/project.dart';
import 'project_cubits.dart';
import 'widgets/project_card.dart';

class ProjectsScreen extends StatelessWidget {
  const ProjectsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final canViewAll = orgState.permissions.can(AppPermission.projectsView);
    return BlocProvider(
      key: ValueKey('${orgState.activeOrganizationId}:$canViewAll'),
      create: (context) => ProjectListCubit(
        context.read<ProjectRepository>(),
        orgId: orgState.orgId,
        uid: orgState.uid!,
        canViewAll: canViewAll,
      ),
      child: _ProjectsView(canViewAll: canViewAll),
    );
  }
}

class _ProjectsView extends StatelessWidget {
  const _ProjectsView({required this.canViewAll});
  final bool canViewAll;

  @override
  Widget build(BuildContext context) {
    final p = context.watch<OrganizationCubit>().state.permissions;
    final canCreate = p.can(AppPermission.projectsCreate) && p.can(AppPermission.leadsView);
    final canUpdate = p.can(AppPermission.projectsUpdate);
    final canDelete = p.can(AppPermission.projectsDelete);
    return BlocBuilder<ProjectListCubit, ProjectListState>(
      builder: (context, state) {
        final cubit = context.read<ProjectListCubit>();
        return Scaffold(
          appBar: AppBar(
            title: Text(canViewAll ? 'Projects' : 'My projects'),
            actions: [
              PopupMenuButton<ProjectStatus?>(
                tooltip: 'Filter by status',
                icon: Badge(
                  isLabelVisible: state.status != null,
                  smallSize: 8,
                  child: const Icon(Icons.filter_list_rounded),
                ),
                onSelected: cubit.setStatus,
                itemBuilder: (_) => [
                  CheckedPopupMenuItem<ProjectStatus?>(value: null, checked: state.status == null, child: const Text('All statuses')),
                  for (final s in ProjectStatus.values)
                    CheckedPopupMenuItem<ProjectStatus?>(value: s, checked: state.status == s, child: Text(s.label)),
                ],
              ),
            ],
          ),
          floatingActionButton: canCreate
              ? FloatingActionButton.extended(
                  onPressed: () => context.push(AppRoutes.newProjectStandalone),
                  icon: const Icon(Icons.add),
                  label: const Text('New project'),
                )
              : null,
          body: Column(
            children: [
              if (state.status != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: InputChip(
                      label: Text(state.status!.label),
                      onDeleted: () => cubit.setStatus(null),
                    ),
                  ),
                ),
              Expanded(
                child: ViewStateView<List<Project>>(
                  state: state.page,
                  onRetry: cubit.retry,
                  data: (projects) => projects.isEmpty
                      ? EmptyState(
                          icon: Icons.folder_open,
                          title: state.status == null ? 'No projects yet' : 'No ${state.status!.label} projects',
                          message: canViewAll
                              ? (canCreate ? 'Tap "New project" to create a project.' : 'Projects will appear here.')
                              : 'Projects you are assigned to will appear here.',
                        )
                      : ContentWidth(
                          child: ListView.builder(
                            padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 8, 16, 80)),
                            itemCount: projects.length + (state.mayHaveMore ? 1 : 0),
                            itemBuilder: (context, i) {
                              if (i == projects.length) {
                                return AppButton.secondary(onPressed: cubit.loadMore, icon: Icons.expand_more_rounded, label: 'Load more');
                              }
                              final project = projects[i];
                              final card = ProjectCard(
                                project: project,
                                onEdit: canUpdate ? () => context.push(AppRoutes.editProject(project.leadId, project.id)) : null,
                                onDelete: canDelete ? () => _confirmDeleteProject(context, project) : null,
                              );
                              return Padding(
                                padding: const EdgeInsets.only(bottom: 8),
                                child: canDelete
                                    ? Dismissible(
                                        key: ValueKey('project-${project.id}'),
                                        direction: DismissDirection.endToStart,
                                        confirmDismiss: (_) => _confirmDeleteProject(context, project),
                                        background: const _SwipeDeleteBackground(),
                                        child: card,
                                      )
                                    : card,
                              );
                            },
                          ),
                        ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Future<bool> _confirmDeleteProject(BuildContext context, Project project) async {
    final ok = await confirmDialog(
      context,
      title: 'Delete ${project.name}?',
      message: 'This permanently deletes the project and its analyses. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    );
    if (!ok || !context.mounted) return false;
    final orgId = context.read<OrganizationCubit>().state.orgId;
    return runGuarded(
      context,
      () => context.read<ProjectRepository>().deleteProject(
            orgId: orgId,
            leadId: project.leadId,
            projectId: project.id,
          ),
      successMessage: 'Project deleted',
    );
  }
}

class _SwipeDeleteBackground extends StatelessWidget {
  const _SwipeDeleteBackground();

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
