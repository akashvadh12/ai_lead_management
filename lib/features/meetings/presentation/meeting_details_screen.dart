import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_stage.dart';
import '../../../app/theme/app_palette.dart';
import '../../../core/errors/app_exception.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../core/utils/formatters.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../ai_analysis/data/ai_service.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../../ai_analysis/presentation/analysis_details_screen.dart';
import '../../authentication/presentation/session_cubit.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/meeting_audio_store.dart';
import '../data/meeting_processor.dart';
import '../data/meeting_repository.dart';
import '../domain/meeting.dart';
import 'meeting_cubits.dart';
import 'widgets/meeting_ui.dart';

/// One meeting: AI insights and transcript, or its processing / failure
/// state with a retry.
class MeetingDetailsScreen extends StatelessWidget {
  const MeetingDetailsScreen({super.key, required this.meetingId});
  final String meetingId;

  @override
  Widget build(BuildContext context) {
    final orgId = context.read<OrganizationCubit>().state.orgId;
    return BlocProvider(
      create: (c) => MeetingCubit(c.read<MeetingRepository>(), orgId, meetingId),
      child: BlocBuilder<MeetingCubit, ViewState<Meeting?>>(
        builder: (context, state) => switch (state) {
          ViewData(data: final meeting?) => _MeetingView(meeting: meeting),
          ViewData() => Scaffold(
              appBar: AppBar(),
              body: const EmptyState(
                icon: Icons.search_off,
                title: 'Meeting not found',
                message: 'It may have been deleted, or you no longer have access.',
              ),
            ),
          _ => Scaffold(
              appBar: AppBar(),
              body: ViewStateView<Meeting?>(
                state: state,
                onRetry: context.read<MeetingCubit>().retry,
                data: (_) => const SizedBox(),
              ),
            ),
        },
      ),
    );
  }
}

class _MeetingView extends StatefulWidget {
  const _MeetingView({required this.meeting});
  final Meeting meeting;

  @override
  State<_MeetingView> createState() => _MeetingViewState();
}

class _MeetingViewState extends State<_MeetingView> {
  AiProgress? _retrying;
  bool _linking = false;

  Meeting get m => widget.meeting;

  ({String orgId, String uid, String name}) _who() {
    final org = context.read<OrganizationCubit>().state;
    return (
      orgId: org.orgId,
      uid: org.uid!,
      name: org.member?.displayName ?? context.read<SessionCubit>().state.displayName,
    );
  }

  bool get _canEdit {
    final org = context.read<OrganizationCubit>().state;
    return m.createdBy == org.uid || org.permissions.can(AppPermission.projectsManage);
  }

  Future<void> _retry() async {
    final who = _who();
    final processor = context.read<MeetingProcessor>();
    final repo = context.read<MeetingRepository>();
    AudioInput? audio;
    if (m.source.isAudio) {
      final file = await context.read<MeetingAudioStore>().fileFor(m.id);
      if (file == null) {
        if (mounted) {
          showSnack(context, 'The recording is not on this device any more. Start a new meeting instead.', isError: true);
        }
        return;
      }
      audio = AiService.audioInput(bytes: await file.readAsBytes(), fileName: file.uri.pathSegments.last);
    } else if (m.transcript == null || m.transcript!.isEmpty) {
      if (mounted) showSnack(context, 'This meeting has no transcript to analyse.', isError: true);
      return;
    }
    setState(() => _retrying = AiProgress.preparing);
    try {
      await repo.markProcessing(orgId: who.orgId, meetingId: m.id, uid: who.uid);
      await processor.process(
        orgId: who.orgId,
        meetingId: m.id,
        uid: who.uid,
        userName: who.name,
        title: m.title,
        language: m.language,
        link: m.link,
        context: ProjectAiContext(name: m.link.projectName, leadName: m.link.leadName),
        audio: audio,
        transcript: audio == null ? m.transcript : null,
        onProgress: (p) => mounted ? setState(() => _retrying = p) : null,
      );
      if (mounted) showSnack(context, 'Meeting analysed');
    } catch (e) {
      if (mounted) showSnack(context, describeError(e), isError: true);
    } finally {
      if (mounted) setState(() => _retrying = null);
    }
  }

  Future<void> _link() async {
    final project = await pickProject(context);
    if (project == null || !mounted) return;
    final who = _who();
    final repo = context.read<MeetingRepository>();
    final processor = context.read<MeetingProcessor>();
    final link = MeetingLink(
      leadId: project.leadId,
      leadName: project.leadName,
      projectId: project.id,
      projectName: project.name,
    );
    setState(() => _linking = true);
    await runGuarded(context, () async {
      String? analysisId;
      if (m.isReady && m.transcript != null) {
        analysisId = await processor.saveToProject(
          orgId: who.orgId,
          uid: who.uid,
          userName: who.name,
          title: m.title,
          language: m.language,
          link: link,
          source: m.source.isAudio ? AiSourceType.audio : AiSourceType.text,
          transcript: m.transcript!,
          analysis: m.analysis!,
          transcriptionModel: m.transcriptionModel,
          analysisModel: m.analysisModel ?? 'gemini',
        );
      }
      await repo.setLink(orgId: who.orgId, meetingId: m.id, uid: who.uid, link: link, analysisId: analysisId);
    }, successMessage: 'Linked to ${project.name}');
    if (mounted) setState(() => _linking = false);
  }

  Future<void> _rename() async {
    final controller = TextEditingController(text: m.title);
    final title = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Rename meeting'),
        content: TextField(
          controller: controller,
          autofocus: true,
          maxLength: 200,
          decoration: const InputDecoration(labelText: 'Meeting name'),
          onSubmitted: (v) => Navigator.pop(context, v),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(context, controller.text), child: const Text('Save')),
        ],
      ),
    );
    controller.dispose();
    if (title == null || title.trim().isEmpty || title.trim() == m.title || !mounted) return;
    final who = _who();
    final repo = context.read<MeetingRepository>();
    await runGuarded(context, () => repo.rename(orgId: who.orgId, meetingId: m.id, uid: who.uid, title: title));
  }

  Future<void> _delete() async {
    final ok = await confirmDialog(
      context,
      title: 'Delete this meeting?',
      message: m.analysisId != null
          ? 'The meeting and its recording on this device are deleted. The copy saved in ${m.link.projectName} stays.'
          : 'The meeting, its transcript and its recording on this device are deleted permanently.',
      confirmLabel: 'Delete',
      destructive: true,
    );
    if (!ok || !mounted) return;
    final who = _who();
    final repo = context.read<MeetingRepository>();
    final audio = context.read<MeetingAudioStore>();
    final router = GoRouter.of(context);
    final deleted = await runGuarded(context, () async {
      await repo.delete(who.orgId, m.id);
      await audio.forget(m.id);
    }, successMessage: 'Meeting deleted');
    if (deleted) router.canPop() ? router.pop() : router.go(AppRoutes.meetings);
  }

  @override
  Widget build(BuildContext context) {
    final canEdit = _canEdit;
    final ready = m.isReady && _retrying == null;
    final appBar = AppBar(
      title: Text(m.title, overflow: TextOverflow.ellipsis),
      actions: [
        if (ready && m.transcript != null)
          IconButton(
            tooltip: 'Copy transcript',
            icon: const Icon(Icons.copy_all_outlined),
            onPressed: () async {
              await Clipboard.setData(ClipboardData(text: m.transcript!.toPromptText()));
              if (context.mounted) showSnack(context, 'Transcript copied');
            },
          ),
        if (canEdit)
          PopupMenuButton<String>(
            onSelected: (v) => switch (v) {
              'rename' => _rename(),
              'delete' => _delete(),
              _ => null,
            },
            itemBuilder: (_) => const [
              PopupMenuItem(value: 'rename', child: ListTile(leading: Icon(Icons.edit_outlined), title: Text('Rename'))),
              PopupMenuItem(value: 'delete', child: ListTile(leading: Icon(Icons.delete_outline), title: Text('Delete'))),
            ],
          ),
      ],
      bottom: ready
          ? const TabBar(tabs: [
              Tab(text: 'Insights', icon: Icon(Icons.insights_outlined, size: 20)),
              Tab(text: 'Transcript', icon: Icon(Icons.subject, size: 20)),
            ])
          : null,
    );

    if (!ready) {
      return Scaffold(appBar: appBar, body: _statusBody(context, canEdit));
    }
    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: appBar,
        body: TabBarView(children: [
          MeetingInsightsView(
            analysis: m.analysis!,
            transcript: m.transcript!,
            header: _LinkCard(meeting: m, canEdit: canEdit, linking: _linking, onLink: _link),
            meta: [
              Formatters.dateTime(m.createdAt),
              m.source.label,
              if (m.durationSeconds > 0) formatDuration(Duration(seconds: m.durationSeconds)),
              m.language.label,
              if (m.createdByName.isNotEmpty) 'by ${m.createdByName}',
            ].join(' · '),
          ),
          TranscriptView(transcript: m.transcript!),
        ]),
      ),
    );
  }

  Widget _statusBody(BuildContext context, bool canEdit) {
    final theme = Theme.of(context);
    final processing = _retrying != null || (m.status == MeetingStatus.processing && !m.isStale());
    return ContentWidth(
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _LinkCard(meeting: m, canEdit: canEdit, linking: _linking, onLink: _link),
          const SizedBox(height: 16),
          if (processing)
            SectionCard(
              child: Column(children: [
                const SizedBox(height: 8),
                const AppLogo(size: 56),
                const SizedBox(height: 16),
                Text('Analysing this meeting…', style: theme.textTheme.titleMedium),
                const SizedBox(height: 12),
                const LinearProgressIndicator(),
                const SizedBox(height: 8),
                Text((_retrying ?? AiProgress.analyzing).label, style: theme.textTheme.bodySmall),
                const SizedBox(height: 8),
              ]),
            )
          else ...[
            InfoBanner(
              color: m.isStale() ? AppPalette.gold : theme.colorScheme.error,
              icon: m.isStale() ? Icons.pause_circle_outline : Icons.error_outline,
              title: m.isStale() ? 'Processing was interrupted' : 'This meeting could not be analysed',
              message: m.isStale()
                  ? 'The app was closed before AI finished. Try again to finish the analysis.'
                  : (m.errorMessage.isEmpty ? 'Something went wrong while analysing.' : m.errorMessage),
            ),
            const SizedBox(height: 16),
            if (canEdit)
              FilledButton.icon(onPressed: _retry, icon: const Icon(Icons.refresh), label: const Text('Try again')),
          ],
        ],
      ),
    );
  }
}

/// Which project the meeting belongs to, with "Link to a project".
class _LinkCard extends StatelessWidget {
  const _LinkCard({required this.meeting, required this.canEdit, required this.linking, required this.onLink});
  final Meeting meeting;
  final bool canEdit;
  final bool linking;
  final VoidCallback onLink;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final link = meeting.link;
    final canRecord = context.select<OrganizationCubit, bool>(
        (c) => c.state.permissions.can(AppPermission.meetingsRecord));
    if (link.hasProject) {
      return Card(
        clipBehavior: Clip.antiAlias,
        child: ListTile(
          leading: const IconBadge(icon: Icons.folder_rounded, color: AppPalette.brand, size: 36),
          title: Text(link.projectName, maxLines: 1, overflow: TextOverflow.ellipsis),
          subtitle: Text(link.leadName, maxLines: 1, overflow: TextOverflow.ellipsis),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => context.go(AppRoutes.project(link.leadId!, link.projectId!)),
        ),
      );
    }
    return Card(
      child: ListTile(
        leading: const IconBadge(icon: Icons.link_off_rounded, color: AppPalette.muted, size: 36),
        title: const Text('Not linked to a project'),
        subtitle: Text('Link it to save the results with a client.', style: theme.textTheme.bodySmall),
        trailing: canEdit && canRecord
            ? (linking
                ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                : TextButton(onPressed: onLink, child: const Text('Link')))
            : null,
      ),
    );
  }
}
