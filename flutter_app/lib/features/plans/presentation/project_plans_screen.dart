import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_stage.dart';
import '../../../core/errors/app_exception.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/utils/firestore_utils.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/fade_in_list.dart';
import '../../../shared/widgets/scroll_padding.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/plan_repository.dart';
import '../domain/project_plan.dart';

/// Versioned AI project plans for one project, driven in real time via StreamBuilder.
class ProjectPlansScreen extends StatefulWidget {
  const ProjectPlansScreen({super.key, required this.leadId, required this.projectId});
  final String leadId;
  final String projectId;

  @override
  State<ProjectPlansScreen> createState() => _ProjectPlansScreenState();
}

class _ProjectPlansScreenState extends State<ProjectPlansScreen> {
  Stream<List<ProjectPlan>>? _stream;
  String? _orgId;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final orgId = context.watch<OrganizationCubit>().state.orgId;
    if (_stream == null || _orgId != orgId) {
      _orgId = orgId;
      _stream = context.read<PlanRepository>().watchProjectPlans(orgId, widget.projectId);
    }
  }

  @override
  Widget build(BuildContext context) {
    final canEdit = context.watch<OrganizationCubit>().state.permissions.can(AppPermission.projectsUpdate);
    final orgId = _orgId ?? '';
    return StreamBuilder<List<ProjectPlan>>(
      stream: _stream,
      builder: (context, snapshot) {
        final plans = snapshot.data ?? const <ProjectPlan>[];
        return Scaffold(
          appBar: AppBar(title: const Text('Project plans')),
          floatingActionButton: canEdit
              ? FloatingActionButton.extended(
              heroTag: null,
                  onPressed: () => _generate(context, orgId, plans.firstOrNull),
                  icon: const Icon(Icons.auto_awesome),
                  label: const Text('Generate plan'),
                )
              : null,
          body: Builder(
            builder: (context) {
              if (snapshot.hasError && !snapshot.hasData) {
                return ErrorView(
                  error: snapshot.error!,
                  onRetry: () => SqlSyncBus.instance.notify('plans'),
                );
              }
              if (!snapshot.hasData) {
                return const LoadingView();
              }
              if (plans.isEmpty) {
                return const EmptyState(
                  icon: Icons.assignment_outlined,
                  title: 'No plans yet',
                  message: 'Analyse this project\'s meetings, then generate a structured project plan.',
                );
              }
              return RefreshIndicator(
                onRefresh: () async => SqlSyncBus.instance.notify('plans'),
                child: ContentWidth(
                  child: FadeInListView(
                    padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 16, 16, 96)),
                    itemCount: plans.length,
                    separatorHeight: 8,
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
                          onTap: () => context.push(AppRoutes.projectPlan(widget.leadId, widget.projectId, p.id)),
                        ),
                      );
                    },
                  ),
                ),
              );
            },
          ),
        );
      },
    );
  }

  Future<void> _generate(BuildContext context, String orgId, ProjectPlan? latest) async {
    final instructions = TextEditingController();
    var revise = false;
    var language = latest?.language ?? 'en';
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
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: language,
                decoration: const InputDecoration(labelText: 'Plan language', border: OutlineInputBorder()),
                items: const [
                  DropdownMenuItem(value: 'en', child: Text('English')),
                  DropdownMenuItem(value: 'hi', child: Text('Hindi (हिन्दी)')),
                  DropdownMenuItem(value: 'hinglish', child: Text('Hinglish (Roman Hindi)')),
                ],
                onChanged: (v) => setState(() => language = v ?? 'en'),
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
    final repo = context.read<PlanRepository>();
    showSnack(context, 'Starting the plan… sections appear as they are written', type: SnackType.info);
    try {
      final created = await repo.generate(
        orgId,
        widget.projectId,
        instructions: instructionText,
        reviseFromPlanId: revise ? latest?.id : null,
        language: language,
      );
      if (context.mounted) {
        showSnack(
          context,
          created.summary.isEmpty && created.phases.isEmpty
              ? 'Plan v${created.version} started'
              : 'Plan v${created.version} generated',
        );
        context.push(AppRoutes.projectPlan(widget.leadId, widget.projectId, created.id));
      }
    } catch (e) {
      if (context.mounted) showSnack(context, describeError(e), isError: true);
    }
  }
}
