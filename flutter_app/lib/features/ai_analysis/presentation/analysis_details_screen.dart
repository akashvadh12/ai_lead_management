import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/theme/app_palette.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../core/utils/formatters.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/ai_analysis_repository.dart';
import '../domain/ai_analysis_record.dart';
import '../domain/json_read.dart';
import '../domain/meeting_analysis.dart';
import '../domain/transcript.dart';
import 'ai_cubits.dart';
import 'widgets/ai_ui.dart';

class AnalysisDetailsScreen extends StatelessWidget {
  const AnalysisDetailsScreen({super.key, required this.leadId, required this.projectId, required this.analysisId});
  final String leadId;
  final String projectId;
  final String analysisId;

  @override
  Widget build(BuildContext context) {
    final orgId = context.read<OrganizationCubit>().state.orgId;
    return BlocProvider(
      create: (c) => AnalysisCubit(c.read<AiAnalysisRepository>(), orgId, leadId, projectId, analysisId),
      child: BlocBuilder<AnalysisCubit, ViewState<AiAnalysisRecord?>>(
        builder: (context, state) => switch (state) {
          ViewData(data: final record?) => _DetailsView(record: record),
          ViewData() => Scaffold(
              appBar: AppBar(),
              body: const EmptyState(icon: Icons.search_off, title: 'Analysis not found'),
            ),
          _ => Scaffold(
              appBar: AppBar(),
              body: ViewStateView<AiAnalysisRecord?>(
                state: state,
                onRetry: context.read<AnalysisCubit>().retry,
                data: (_) => const SizedBox(),
              ),
            ),
        },
      ),
    );
  }
}

class _DetailsView extends StatelessWidget {
  const _DetailsView({required this.record});
  final AiAnalysisRecord record;

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final canDelete = record.createdBy == orgState.uid || orgState.permissions.can(AppPermission.projectsManage);
    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          title: Text(record.title, overflow: TextOverflow.ellipsis),
          actions: [
            IconButton(
              tooltip: 'Copy transcript',
              icon: const Icon(Icons.copy_all_outlined),
              onPressed: () async {
                await Clipboard.setData(ClipboardData(text: record.transcript.toPromptText()));
                if (context.mounted) showSnack(context, 'Transcript copied');
              },
            ),
            if (canDelete)
              IconButton(
                tooltip: 'Delete analysis',
                icon: const Icon(Icons.delete_outline),
                onPressed: () => _delete(context),
              ),
          ],
          bottom: const TabBar(tabs: [
            Tab(text: 'Insights', icon: Icon(Icons.insights_outlined, size: 20)),
            Tab(text: 'Transcript', icon: Icon(Icons.subject, size: 20)),
          ]),
        ),
        body: TabBarView(children: [
          MeetingInsightsView(
            analysis: record.analysis,
            transcript: record.transcript,
            meta: [
              Formatters.dateTime(record.createdAt),
              record.sourceType.label,
              if (record.sourceFileName.isNotEmpty) record.sourceFileName,
              record.language.label,
              if (record.transcriptionModel != null) 'Transcribed with ${record.transcriptionModel}',
              'Analysed with ${record.analysisModel}',
            ].join(' · '),
          ),
          TranscriptView(transcript: record.transcript),
        ]),
      ),
    );
  }

  Future<void> _delete(BuildContext context) async {
    final ok = await confirmDialog(
      context,
      title: 'Delete this analysis?',
      message: 'The transcript and extracted insights are removed permanently.',
      confirmLabel: 'Delete',
      destructive: true,
    );
    if (!ok || !context.mounted) return;
    final orgId = context.read<OrganizationCubit>().state.orgId;
    final repo = context.read<AiAnalysisRepository>();
    final router = GoRouter.of(context);
    final deleted = await runGuarded(
      context,
      () => repo.deleteAnalysis(orgId, record.leadId, record.projectId, record.id),
      successMessage: 'Analysis deleted',
    );
    if (deleted) router.pop();
  }
}

/// Meeting intelligence (summary, requirements, sentiment, …). Shared by
/// project AI analyses and meetings.
class MeetingInsightsView extends StatelessWidget {
  const MeetingInsightsView({super.key, required this.analysis, required this.transcript, this.meta = '', this.header});
  final MeetingAnalysis analysis;
  final Transcript transcript;
  final String meta;

  /// Optional widget shown above the summary (e.g. the meeting's link card).
  final Widget? header;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final a = analysis;
    final voice = transcript.voice;

    Widget section(String title, List<String> items) => items.isEmpty
        ? const SizedBox.shrink()
        : Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: SectionCard(title: title, child: BulletList(items)),
          );

    return ContentWidth(
      child: ListView(
        padding: scrollPadding(context, const EdgeInsets.all(16)),
        children: [
          if (header != null) ...[header!, const SizedBox(height: 16)],
          SectionCard(
            title: 'Summary',
            trailing: StatusChip(label: sentimentLabel(a.sentiment.overall), color: sentimentColor(a.sentiment.overall)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              if (a.summary.isNotEmpty) SelectableText(a.summary),
              const SizedBox(height: 8),
              if (meta.isNotEmpty) Text(meta, style: theme.textTheme.bodySmall),
            ]),
          ),
          const SizedBox(height: 16),
          section('Key points', a.keyPoints),
          _ToneCard(sentiment: a.sentiment, voice: voice),
          if (a.projectOverview.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: SectionCard(title: 'Project overview', child: Align(alignment: Alignment.centerLeft, child: SelectableText(a.projectOverview))),
            ),
          section('Client objectives', a.clientObjectives),
          if (a.requirements.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: SectionCard(
                title: 'Requirements (${a.requirements.length})',
                child: Column(children: [for (final r in a.requirements) _RequirementTile(requirement: r)]),
              ),
            ),
          section('Decisions', a.decisions),
          if (a.actionItems.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: SectionCard(
                title: 'Action items',
                child: Column(children: [
                  for (final item in a.actionItems)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: const Icon(Icons.task_alt),
                      title: Text(item.task),
                      subtitle: item.owner.isEmpty && item.dueDate.isEmpty
                          ? null
                          : Text([if (item.owner.isNotEmpty) item.owner, if (item.dueDate.isNotEmpty) 'Due ${item.dueDate}'].join(' · ')),
                    ),
                ]),
              ),
            ),
          section('Pending questions', a.pendingQuestions),
          if (a.budget.discussed || !a.timeline.isEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: SectionCard(
                title: 'Budget & timeline',
                child: Column(children: [
                  if (a.budget.discussed)
                    InfoRow(
                      icon: Icons.payments_outlined,
                      label: 'Budget',
                      value: [
                        if (a.budget.amount != null) Formatters.money(a.budget.amount, a.budget.currency.isEmpty ? 'INR' : a.budget.currency),
                        if (a.budget.notes.isNotEmpty) a.budget.notes,
                      ].join(' — '),
                    ),
                  if (a.timeline.deadline.isNotEmpty) InfoRow(icon: Icons.event, label: 'Deadline', value: a.timeline.deadline),
                  if (a.timeline.notes.isNotEmpty) InfoRow(icon: Icons.schedule, label: 'Timeline', value: a.timeline.notes),
                ]),
              ),
            ),
          section('Deliverables', a.deliverables),
          section('Technology stack', a.technologyStack),
          section('Integrations', a.integrations),
          section('Design preferences', a.designPreferences),
          section('Risks', a.risks),
          section('Dependencies', a.dependencies),
          section('Scope changes', a.scopeChanges),
          Text(
            'AI-generated. Review before sharing with the client.',
            textAlign: TextAlign.center,
            style: theme.textTheme.bodySmall,
          ),
        ],
      ),
    );
  }
}

class _ToneCard extends StatelessWidget {
  const _ToneCard({required this.sentiment, this.voice});
  final Sentiment sentiment;
  final VoiceAnalysis? voice;

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[
      if (sentiment.clientTone.isNotEmpty) InfoRow(icon: Icons.record_voice_over_outlined, label: 'Client tone', value: sentiment.clientTone),
      if (sentiment.engagement.isNotEmpty) InfoRow(icon: Icons.trending_up, label: 'Engagement', value: sentiment.engagement),
      if (sentiment.notes.isNotEmpty) InfoRow(icon: Icons.notes, label: 'Notes', value: sentiment.notes),
      if (voice != null) ...[
        if (voice!.overallMood.isNotEmpty) InfoRow(icon: Icons.mood, label: 'Mood (from audio)', value: voice!.overallMood),
        if (voice!.energy.isNotEmpty) InfoRow(icon: Icons.bolt_outlined, label: 'Energy', value: voice!.energy),
        for (final s in voice!.speakers)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: NameAvatar(name: s.speaker, radius: 16),
            title: Text([s.speaker, if (s.role.isNotEmpty) '(${s.role})'].join(' ')),
            subtitle: Text([
              if (s.tone.isNotEmpty) s.tone,
              if (s.talkSharePercent != null) '${s.talkSharePercent!.round()}% of talk time',
              if (s.notes.isNotEmpty) s.notes,
            ].join(' · ')),
          ),
        if (voice!.notes.isNotEmpty) InfoRow(icon: Icons.graphic_eq, label: 'Voice cues', value: voice!.notes),
      ],
    ];
    if (rows.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: SectionCard(title: voice != null ? 'Tone & voice analysis' : 'Tone', child: Column(children: rows)),
    );
  }
}

class _RequirementTile extends StatelessWidget {
  const _RequirementTile({required this.requirement});
  final ExtractedRequirement requirement;

  @override
  Widget build(BuildContext context) {
    final r = requirement;
    return ListTile(
      contentPadding: EdgeInsets.zero,
      title: Text(r.title),
      subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        if (r.description.isNotEmpty) Text(r.description),
        const SizedBox(height: 4),
        Wrap(spacing: 6, runSpacing: 4, children: [
          StatusChip(label: r.confirmed ? 'Confirmed' : 'Suggested', color: r.confirmed ? AppPalette.green : AppPalette.amber),
          StatusChip(label: r.category.label),
          StatusChip(label: '${r.priority[0].toUpperCase()}${r.priority.substring(1)} priority'),
        ]),
      ]),
    );
  }
}

/// Chat-style transcript: me on the right, others on the left.
class TranscriptView extends StatelessWidget {
  const TranscriptView({
    super.key,
    required this.transcript,
    this.currentUserId,
    this.onSpeakerTap,
  });

  final Transcript transcript;
  final String? currentUserId;
  final void Function(String speakerId)? onSpeakerTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    if (transcript.isEmpty) {
      return const EmptyState(icon: Icons.subject, title: 'No transcript');
    }
    if (transcript.segments.isEmpty) {
      return ContentWidth(
        child: ListView(padding: scrollPadding(context, const EdgeInsets.all(16)), children: [SelectableText(transcript.fullText)]),
      );
    }
    final speakers = transcript.speakers;
    const palette = [AppPalette.indigo, AppPalette.teal, AppPalette.orange, AppPalette.violet, AppPalette.sky, AppPalette.amber];
    final speakerColors = <String, Color>{
      for (final (idx, sp) in speakers.indexed) sp: palette[idx % palette.length],
    };
    Color colorFor(String speaker) => speakerColors[speaker] ?? palette[speaker.hashCode % palette.length];

    return ContentWidth(
      child: ListView.builder(
        padding: scrollPadding(context, const EdgeInsets.all(16)),
        itemCount: transcript.segments.length + 1,
        itemBuilder: (context, i) {
          if (i == 0) {
            return Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Text(
                [
                  if (transcript.language.isNotEmpty) 'Language: ${transcript.language}',
                  '${transcript.segments.length} segments',
                  if (speakers.isNotEmpty)
                    'Speakers: ${speakers.map(transcript.displayNameFor).join(', ')}',
                ].join(' · '),
                style: theme.textTheme.bodySmall,
              ),
            );
          }
          final s = transcript.segments[i - 1];
          final mine = transcript.isMe(s.speaker, currentUserId);
          final name = s.speaker.isEmpty ? '' : transcript.displayNameFor(s.speaker);
          final bubbleColor = mine ? scheme.primaryContainer : scheme.surfaceContainerHighest;
          final align = mine ? CrossAxisAlignment.end : CrossAxisAlignment.start;
          return Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Column(
              crossAxisAlignment: align,
              children: [
                if (name.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 4, left: 4, right: 4),
                    child: GestureDetector(
                      onTap: onSpeakerTap == null || s.speaker.isEmpty ? null : () => onSpeakerTap!(s.speaker),
                      child: Text(
                        name,
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: mine ? scheme.primary : colorFor(s.speaker),
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                Align(
                  alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
                  child: ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.78),
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: bubbleColor,
                        borderRadius: BorderRadius.only(
                          topLeft: const Radius.circular(16),
                          topRight: const Radius.circular(16),
                          bottomLeft: Radius.circular(mine ? 16 : 4),
                          bottomRight: Radius.circular(mine ? 4 : 16),
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            SelectableText(s.text),
                            if (formatTimestamp(s.start).isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 4),
                                child: Text(
                                  formatTimestamp(s.start),
                                  style: theme.textTheme.labelSmall?.copyWith(
                                    color: scheme.onSurfaceVariant,
                                    fontFeatures: const [FontFeature.tabularFigures()],
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
