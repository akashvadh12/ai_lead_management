import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_stage.dart';
import '../../../core/errors/app_exception.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/scroll_padding.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/plan_repository.dart';
import '../domain/project_plan.dart';
import 'plan_cubits.dart';

/// Versioned AI project plans for one project, with "Generate plan".
class ProjectPlansScreen extends StatelessWidget {
  const ProjectPlansScreen({super.key, required this.leadId, required this.projectId});
  final String leadId;
  final String projectId;

  @override
  Widget build(BuildContext context) {
    final orgId = context.read<OrganizationCubit>().state.orgId;
    return BlocProvider(
      create: (c) => ProjectPlansCubit(c.read<PlanRepository>(), orgId: orgId, projectId: projectId),
      child: _PlansView(leadId: leadId, projectId: projectId),
    );
  }
}

class _PlansView extends StatelessWidget {
  const _PlansView({required this.leadId, required this.projectId});
  final String leadId;
  final String projectId;

  @override
  Widget build(BuildContext context) {
    final canEdit = context.watch<OrganizationCubit>().state.permissions.can(AppPermission.projectsUpdate);
    final cubit = context.read<ProjectPlansCubit>();
    return Scaffold(
      appBar: AppBar(title: const Text('Project plans')),
      floatingActionButton: canEdit
          ? FloatingActionButton.extended(
              onPressed: () => _generate(context, cubit.state.dataOrNull?.firstOrNull),
              icon: const Icon(Icons.auto_awesome),
              label: const Text('Generate plan'),
            )
          : null,
      body: BlocBuilder<ProjectPlansCubit, ViewState<List<ProjectPlan>>>(
        builder: (context, state) => ViewStateView<List<ProjectPlan>>(
          state: state,
          onRetry: cubit.load,
          data: (plans) => plans.isEmpty
              ? const EmptyState(
                  icon: Icons.assignment_outlined,
                  title: 'No plans yet',
                  message: 'Analyse this project\'s meetings, then generate a structured project plan.',
                )
              : RefreshIndicator(
                  onRefresh: cubit.load,
                  child: ContentWidth(
                    child: ListView.separated(
                      padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 16, 16, 96)),
                      itemCount: plans.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 8),
                      itemBuilder: (context, i) {
                        final p = plans[i];
                        return Card(
                          child: ListTile(
                            leading: CircleAvatar(child: Text('v${p.version}')),
                            title: Text(p.title, maxLines: 1, overflow: TextOverflow.ellipsis),
                            subtitle: Text(
                              '${p.phases.length} phases · ${p.taskCount} tasks · ${p.estimateHours.round()}h'
                              '${p.createdByName.isNotEmpty ? ' · ${p.createdByName}' : ''}',
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                            ),
                            trailing: StatusChip(label: p.status),
                            onTap: () => context.push(AppRoutes.projectPlan(leadId, projectId, p.id)),
                          ),
                        );
                      },
                    ),
                  ),
                ),
        ),
      ),
    );
  }

  Future<void> _generate(BuildContext context, ProjectPlan? latest) async {
    final instructions = TextEditingController();
    var revise = false;
    final go = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) => AlertDialog(
          title: const Text('Generate project plan'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('Uses the analyses of this project\'s meetings. A new version is created.'),
              const SizedBox(height: 12),
              TextField(
                controller: instructions,
                maxLines: 3,
                decoration: const InputDecoration(labelText: 'Instructions (optional)', border: OutlineInputBorder()),
              ),
              if (latest != null)
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: revise,
                  onChanged: (v) => setState(() => revise = v ?? false),
                  title: Text('Revise from v${latest.version}'),
                ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Generate')),
          ],
        ),
      ),
    );
    final instructionText = instructions.text;
    instructions.dispose();
    if (go != true || !context.mounted) return;
    final cubit = context.read<ProjectPlansCubit>();
    showSnack(context, 'Generating plan… this can take up to a minute', type: SnackType.info);
    try {
      final created = await cubit.generate(
        instructions: instructionText,
        reviseFromPlanId: revise ? latest?.id : null,
      );
      if (context.mounted) {
        showSnack(context, 'Plan v${created.version} generated');
        context.push(AppRoutes.projectPlan(leadId, projectId, created.id));
      }
    } catch (e) {
      if (context.mounted) showSnack(context, describeError(e), isError: true);
    }
  }
}
