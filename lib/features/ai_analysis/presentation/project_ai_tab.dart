import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_stage.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../core/utils/formatters.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../../projects/domain/project.dart';
import '../data/ai_analysis_repository.dart';
import '../domain/ai_analysis_record.dart';
import 'ai_cubits.dart';
import 'widgets/ai_ui.dart';

/// "AI" tab on project details: saved transcripts/analyses and the entry
/// point for a new analysis (audio upload or pasted transcript).
class ProjectAiTab extends StatelessWidget {
  const ProjectAiTab({super.key, required this.project});
  final Project project;

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final canRun = orgState.permissions.can(AppPermission.meetingsRecord);
    return BlocProvider(
      create: (c) => ProjectAnalysesCubit(c.read<AiAnalysisRepository>(), orgState.orgId, project.leadId, project.id),
      child: BlocBuilder<ProjectAnalysesCubit, ViewState<List<AiAnalysisRecord>>>(
        builder: (context, state) => ViewStateView<List<AiAnalysisRecord>>(
          state: state,
          onRetry: context.read<ProjectAnalysesCubit>().retry,
          data: (items) {
            final newButton = FilledButton.icon(
              onPressed: () => context.push(AppRoutes.newAiAnalysis(project.leadId, project.id)),
              icon: const Icon(Icons.auto_awesome),
              label: const Text('New AI analysis'),
            );
            if (items.isEmpty) {
              return EmptyState(
                icon: Icons.auto_awesome_outlined,
                title: 'No AI analyses yet',
                message: canRun
                    ? 'Upload a meeting recording or paste a transcript. AI generates the transcript, '
                        'voice analysis, requirements, decisions and action items.'
                    : 'Analyses created by your team will appear here.',
                action: canRun ? newButton : null,
              );
            }
            return ContentWidth(
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (canRun) Align(alignment: Alignment.centerLeft, child: newButton),
                  if (canRun) const SizedBox(height: 12),
                  for (final a in items) _AnalysisCard(record: a, project: project),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

class _AnalysisCard extends StatelessWidget {
  const _AnalysisCard({required this.record, required this.project});
  final AiAnalysisRecord record;
  final Project project;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final a = record.analysis;
    Widget count(IconData icon, int n, String label) => Chip(
          avatar: Icon(icon, size: 16),
          label: Text('$n $label'),
          visualDensity: VisualDensity.compact,
        );
    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: () => context.push(AppRoutes.aiAnalysis(project.leadId, project.id, record.id)),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Icon(record.sourceType == AiSourceType.audio ? Icons.graphic_eq : Icons.notes, size: 20),
              const SizedBox(width: 8),
              Expanded(child: Text(record.title, style: theme.textTheme.titleMedium, overflow: TextOverflow.ellipsis)),
              StatusChip(label: sentimentLabel(a.sentiment.overall), color: sentimentColor(a.sentiment.overall)),
            ]),
            const SizedBox(height: 4),
            Text(
              [
                Formatters.dateTime(record.createdAt),
                if (record.createdByName.isNotEmpty) record.createdByName,
                if (record.sourceFileName.isNotEmpty) record.sourceFileName,
              ].join(' · '),
              style: theme.textTheme.bodySmall,
            ),
            if (a.summary.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(a.summary, maxLines: 3, overflow: TextOverflow.ellipsis),
            ],
            const SizedBox(height: 8),
            Wrap(spacing: 6, runSpacing: 6, children: [
              count(Icons.checklist, a.requirements.length, 'requirements'),
              count(Icons.gavel_outlined, a.decisions.length, 'decisions'),
              count(Icons.task_alt, a.actionItems.length, 'action items'),
              count(Icons.help_outline, a.pendingQuestions.length, 'questions'),
            ]),
          ]),
        ),
      ),
    );
  }
}
