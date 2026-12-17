import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_stage.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../core/utils/formatters.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/fade_in_list.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../../projects/domain/project.dart';
import '../data/ai_analysis_repository.dart';
import '../domain/ai_analysis_record.dart';
import 'ai_cubits.dart';
import 'widgets/ai_ui.dart';

/// "Meetings" tab on project details: analysed meetings saved to this
/// project, and the entry point to start a new meeting for it.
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
              icon: const Icon(Icons.mic_rounded, size: 20),
              label: const Text('Start meeting'),
            );
            if (items.isEmpty) {
              return EmptyState(
                icon: Icons.graphic_eq,
                title: 'No meetings yet',
                message: canRun
                    ? 'Record a meeting with this client, or upload a recording. AI writes the transcript, '
                        'requirements, decisions and action items.'
                    : 'Meetings analysed by your team will appear here.',
                action: canRun ? newButton : null,
              );
            }
            return ContentWidth(
              child: FadeInListView(
                padding: scrollPadding(context, const EdgeInsets.all(16)),
                itemCount: items.length + (canRun ? 1 : 0),
                itemBuilder: (context, i) {
                  if (canRun && i == 0) {
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Align(alignment: Alignment.centerLeft, child: newButton),
                    );
                  }
                  final a = items[canRun ? i - 1 : i];
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: _AnalysisCard(record: a, project: project),
                  );
                },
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
