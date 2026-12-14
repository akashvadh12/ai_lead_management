import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../app/theme/app_palette.dart';
import '../../../core/errors/app_exception.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/utils/firestore_utils.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/scroll_padding.dart';
import '../../../shared/widgets/state_views.dart';
import '../../documents/domain/saved_document.dart';
import '../../documents/presentation/edit_pdf_sheet.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/plan_repository.dart';
import '../domain/project_plan.dart';
import '../export/plan_export_screen.dart';
import 'widgets/plan_progress_card.dart';

/// One plan version rendered via StreamBuilder so edits or delivery sync live.
class PlanDetailScreen extends StatefulWidget {
  const PlanDetailScreen({super.key, required this.projectId, required this.planId});
  final String projectId;
  final String planId;

  @override
  State<PlanDetailScreen> createState() => _PlanDetailScreenState();
}

class _PlanDetailScreenState extends State<PlanDetailScreen> {
  Stream<ProjectPlan>? _stream;
  String? _orgId;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final orgId = context.watch<OrganizationCubit>().state.orgId;
    if (_stream == null || _orgId != orgId) {
      _orgId = orgId;
      _stream = context.read<PlanRepository>().watchPlan(orgId, widget.projectId, widget.planId);
    }
  }

  @override
  Widget build(BuildContext context) {
    final perms = context.watch<OrganizationCubit>().state.permissions;
    final canEdit = perms.can(AppPermission.projectsUpdate);
    final canSend = canEdit || perms.can(AppPermission.projectsShare);
    final orgId = _orgId ?? '';
    return StreamBuilder<ProjectPlan>(
      stream: _stream,
      builder: (context, snapshot) {
        final plan = snapshot.data;
        return Scaffold(
          appBar: AppBar(
            title: Text(plan == null ? 'Plan' : 'Plan v${plan.version}'),
            actions: [
              if (plan != null && canEdit && plan.status == 'draft')
                IconButton(
                  tooltip: 'Mark final',
                  icon: const Icon(Icons.check_circle_outline),
                  onPressed: () => runGuarded(
                    context,
                    () => context.read<PlanRepository>().setStatus(orgId, widget.projectId, widget.planId, 'final'),
                    successMessage: 'Plan marked final',
                  ),
                ),
              if (plan != null && (perms.can('documents.view') || perms.can('documents.edit')))
                EditPdfButton(
                  orgId: orgId,
                  scope: DocumentScope.plan(widget.planId, projectId: widget.projectId),
                  canEdit: perms.can('documents.edit'),
                ),
              if (plan != null)
                IconButton(
                  tooltip: 'Export PDF',
                  icon: const Icon(Icons.picture_as_pdf_outlined),
                  onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(
                    builder: (_) => PlanExportScreen(plan: plan),
                  )),
                ),
              if (plan != null && canSend)
                IconButton(
                  tooltip: 'Send to members',
                  icon: const Icon(Icons.send_outlined),
                  onPressed: () => _send(context, orgId),
                ),
            ],
          ),
          body: Builder(
            builder: (context) {
              if (snapshot.hasError && !snapshot.hasData) {
                return ErrorView(
                  error: snapshot.error!,
                  onRetry: () => SqlSyncBus.instance.notify('plans'),
                );
              }
              if (plan == null) {
                return const LoadingView();
              }
              return _PlanBody(
                plan: plan,
                progress: PlanProgressCard(orgId: orgId, projectId: widget.projectId, planId: widget.planId),
              );
            },
          ),
        );
      },
    );
  }

  Future<void> _send(BuildContext context, String orgId) async {
    final message = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Send plan to project team'),
        content: TextField(
          controller: message,
          maxLines: 3,
          decoration: const InputDecoration(labelText: 'Message (optional)', border: OutlineInputBorder()),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Send')),
        ],
      ),
    );
    final text = message.text;
    message.dispose();
    if (ok != true || !context.mounted) return;
    try {
      final n = await context.read<PlanRepository>().send(orgId, widget.projectId, widget.planId, message: text);
      if (context.mounted) showSnack(context, 'Sent to $n member(s)');
    } catch (e) {
      if (context.mounted) showSnack(context, describeError(e), isError: true);
    }
  }
}

class _PlanBody extends StatelessWidget {
  const _PlanBody({required this.plan, required this.progress});
  final ProjectPlan plan;
  final Widget progress;

  Color _priority(BuildContext context, String p) => switch (p) {
        'high' => AppPalette.danger,
        'low' => AppPalette.success,
        _ => AppPalette.warning,
      };

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ContentWidth(
      child: ListView(
        padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 16, 16, 32)),
        children: [
        progress,
        Text(plan.title, style: theme.textTheme.titleLarge),
        const SizedBox(height: 6),
        Wrap(spacing: 8, runSpacing: 6, children: [
          StatusChip(label: plan.status),
          StatusChip(label: '${plan.phases.length} phases'),
          StatusChip(label: '${plan.taskCount} tasks'),
          StatusChip(label: '${plan.estimateHours.round()} h'),
          if (plan.startDate.isNotEmpty || plan.endDate.isNotEmpty)
            StatusChip(label: '${plan.startDate.isEmpty ? 'TBD' : plan.startDate} → ${plan.endDate.isEmpty ? 'TBD' : plan.endDate}'),
        ]),
        const SizedBox(height: 12),
        if (plan.summary.isNotEmpty) Text(plan.summary),
        if (plan.timelineNotes.isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(plan.timelineNotes, style: theme.textTheme.bodySmall),
        ],
        if (plan.objectives.isNotEmpty) ...[
          const SizedBox(height: 16),
          SectionCard(
            title: 'Objectives',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [for (final o in plan.objectives) Text('• $o')],
            ),
          ),
        ],
        if (plan.inScope.isNotEmpty || plan.outOfScope.isNotEmpty) ...[
          const SizedBox(height: 12),
          SectionCard(
            title: 'Scope',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (plan.inScope.isNotEmpty) ...[
                  Text('In scope', style: theme.textTheme.labelLarge),
                  for (final x in plan.inScope) Text('• $x'),
                ],
                if (plan.outOfScope.isNotEmpty) ...[
                  if (plan.inScope.isNotEmpty) const SizedBox(height: 8),
                  Text('Out of scope', style: theme.textTheme.labelLarge),
                  for (final x in plan.outOfScope) Text('• $x'),
                ],
              ],
            ),
          ),
        ],
        for (final (i, phase) in plan.phases.indexed) ...[
          const SizedBox(height: 12),
          SectionCard(
            title: '${i + 1}. ${phase.name}',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (phase.startDate.isNotEmpty || phase.durationWeeks != null)
                  Text(
                    [
                      if (phase.startDate.isNotEmpty) '${phase.startDate} → ${phase.endDate}',
                      if (phase.durationWeeks != null) '${phase.durationWeeks} weeks',
                    ].join(' · '),
                    style: theme.textTheme.bodySmall,
                  ),
                if (phase.description.isNotEmpty) Text(phase.description),
                for (final t in phase.tasks)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    dense: true,
                    leading: Icon(Icons.flag, size: 18, color: _priority(context, t.priority)),
                    title: Text(t.id.isEmpty ? t.title : '${t.id} · ${t.title}'),
                    subtitle: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (t.description.isNotEmpty) Text(t.description),
                        Text([
                          if (t.owner.isNotEmpty) t.owner,
                          if (t.estimateHours != null) '${t.estimateHours}h',
                          if (t.dueDate.isNotEmpty) 'due ${t.dueDate}',
                          t.status.replaceAll('_', ' '),
                          if (t.dependsOn.isNotEmpty) 'depends on ${t.dependsOn.join(', ')}',
                        ].join(' · ')),
                      ],
                    ),
                  ),
                for (final m in phase.milestoneItems)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('◆ ${[m.title, if (m.dueDate.isNotEmpty) m.dueDate].join(' · ')}',
                            style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                        if (m.description.isNotEmpty) Text(m.description, style: theme.textTheme.bodySmall),
                      ],
                    ),
                  ),
                if (phase.deliverables.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text('Deliverables', style: theme.textTheme.labelLarge),
                  for (final d in phase.deliverables) Text('• $d'),
                ],
              ],
            ),
          ),
        ],
        if (plan.deliverables.isNotEmpty) ...[
          const SizedBox(height: 12),
          SectionCard(
            title: 'Deliverables',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final d in plan.deliverables)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text([d.title, if (d.dueDate.isNotEmpty) d.dueDate].join(' · '),
                            style: const TextStyle(fontWeight: FontWeight.w600)),
                        if (d.description.isNotEmpty) Text(d.description, style: theme.textTheme.bodySmall),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ],
        if (plan.risks.isNotEmpty) ...[
          const SizedBox(height: 12),
          SectionCard(
            title: 'Risks',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final r in plan.risks)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    dense: true,
                    leading: Icon(Icons.warning_amber_rounded, color: _priority(context, r.impact)),
                    title: Text(r.risk),
                    subtitle: r.likelihood.isEmpty && r.mitigation.isEmpty && r.owner.isEmpty
                        ? null
                        : Text([
                            if (r.likelihood.isNotEmpty) 'Likelihood: ${r.likelihood}',
                            if (r.mitigation.isNotEmpty) 'Mitigation: ${r.mitigation}',
                            if (r.owner.isNotEmpty) 'Owner: ${r.owner}',
                          ].join(' · ')),
                  ),
              ],
            ),
          ),
        ],
        for (final (title, items) in [
          (
            'Team',
            [
              for (final t in plan.team)
                [t.role, if (t.name.isNotEmpty) t.name, if (t.allocation.isNotEmpty) t.allocation].join(' — '),
            ],
          ),
          ('Dependencies', plan.dependencies),
          ('Assumptions', plan.assumptions),
        ])
          if (items.isNotEmpty) ...[
            const SizedBox(height: 12),
            SectionCard(
              title: title,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [for (final x in items) Text('• $x')],
              ),
            ),
          ],
        if (plan.openQuestions.isNotEmpty) ...[
          const SizedBox(height: 12),
          SectionCard(
            title: 'Open questions',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [for (final q in plan.openQuestions) Text('• $q')],
            ),
          ),
        ],
        if (plan.nextSteps.isNotEmpty) ...[
          const SizedBox(height: 12),
          SectionCard(
            title: 'Next steps',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [for (final x in plan.nextSteps) Text('• $x')],
            ),
          ),
        ],
        const SizedBox(height: 16),
      ],
    ),
    );
  }
}
