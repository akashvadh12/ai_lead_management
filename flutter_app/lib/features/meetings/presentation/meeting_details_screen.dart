import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_config.dart';
import '../../../app/app_stage.dart';
import '../../../app/theme/app_palette.dart';
import '../../../core/errors/app_exception.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../core/utils/firestore_utils.dart';
import '../../../core/utils/formatters.dart';
import '../../../shared/pdf/pdf_document.dart';
import '../../../shared/pdf/pdf_viewer_screen.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../ai_analysis/data/ai_service.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../../ai_analysis/domain/transcript.dart';
import '../../ai_analysis/presentation/analysis_details_screen.dart';
import '../../authentication/presentation/session_cubit.dart';
import '../../documents/domain/saved_document.dart';
import '../../documents/presentation/edit_pdf_sheet.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/meeting_audio_store.dart';
import '../data/meeting_storage_service.dart';
import '../export/meeting_export.dart';
import '../export/meeting_export_screen.dart';
import '../data/meeting_processor.dart';
import '../data/meeting_repository.dart';
import '../domain/meeting.dart';
import 'meeting_cubits.dart';
import 'widgets/long_meeting_progress.dart';
import 'widgets/meeting_audio_player.dart';
import 'widgets/meeting_actions.dart';
import 'widgets/manage_speakers_sheet.dart';
import 'widgets/meeting_client_asks_card.dart';
import 'widgets/meeting_insights_card.dart';
import 'widgets/meeting_ui.dart';
import 'widgets/move_to_project_sheet.dart';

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
  MeetingLanguage? _transcribing;
  MeetingLanguage? _viewLanguage;
  bool _linking = false;
  String? _lastNotifiedStatusKey;
  Timer? _bgPollTimer;
  int _bgPollAttempts = 0;
  bool _longJobActive = false;

  Meeting get m => widget.meeting;

  @override
  void initState() {
    super.initState();
    _notifyStatusIfNeeded();
    _syncBackgroundPolling();
  }

  @override
  void didUpdateWidget(covariant _MeetingView oldWidget) {
    super.didUpdateWidget(oldWidget);
    _notifyStatusIfNeeded();
    _syncBackgroundPolling();
  }

  @override
  void dispose() {
    _bgPollTimer?.cancel();
    super.dispose();
  }

  /// Server work this screen should refresh for: extra languages, or the
  /// automatic background run that starts once the recording is uploaded.
  bool get _hasBackgroundWork =>
      m.pendingLanguages.isNotEmpty || (m.status == MeetingStatus.processing && !m.isStale());

  void _syncBackgroundPolling() {
    if (!_hasBackgroundWork || SqlSyncBus.instance.isRealtimeConnected) {
      _bgPollTimer?.cancel();
      _bgPollTimer = null;
      _bgPollAttempts = 0;
      return;
    }
    if (_bgPollTimer != null) return;
    _bgPollAttempts = 0;
    _bgPollTimer = Timer.periodic(const Duration(seconds: 8), (timer) {
      if (!mounted ||
          !_hasBackgroundWork ||
          SqlSyncBus.instance.isRealtimeConnected ||
          ++_bgPollAttempts > 150) {
        timer.cancel();
        _bgPollTimer = null;
        return;
      }
      SqlSyncBus.instance.notify('meetings');
    });
  }

  void _notifyStatusIfNeeded() {
    final processing = _retrying != null || (m.status == MeetingStatus.processing && !m.isStale());
    if (m.isReady || processing) return;
    if (m.source.isAudio && m.isAudioOnly) return;

    final stale = m.isStale();
    final key = '${m.id}:${m.status.name}:$stale:${m.errorMessage}';
    if (_lastNotifiedStatusKey == key) return;
    _lastNotifiedStatusKey = key;

    final message = stale
        ? (m.source.isAudio
            ? 'Transcription was interrupted. Transcribe again to finish.'
            : 'Processing was interrupted. Try again to finish the analysis.')
        : (m.errorMessage.isNotEmpty
            ? m.errorMessage
            : (m.source.isAudio
                ? 'This meeting could not be transcribed.'
                : 'This meeting could not be analysed.'));

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      showSnack(context, message, type: stale ? SnackType.warning : SnackType.error);
    });
  }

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

  /// Languages shown in the transcript tab, and the one selected.
  List<MeetingLanguage> get _available => m.transcripts.isEmpty ? const [] : m.transcripts.keys.toList();

  MeetingLanguage get _selectedLanguage {
    final available = _available;
    if (available.isEmpty) return MeetingLanguage.english;
    if (_viewLanguage != null && available.contains(_viewLanguage)) return _viewLanguage!;
    return available.contains(MeetingLanguage.english) ? MeetingLanguage.english : available.first;
  }

  /// Finishes analysis of a pasted transcript that failed.
  Future<void> _retryText() async {
    if (m.transcript == null || m.transcript!.isEmpty) {
      showSnack(context, 'This meeting has no transcript to analyse.', isError: true);
      return;
    }
    final who = _who();
    final processor = context.read<MeetingProcessor>();
    final repo = context.read<MeetingRepository>();
    setState(() => _retrying = AiProgress.analyzing);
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
        transcript: m.transcript,
        onProgress: (p) => mounted ? setState(() => _retrying = p) : null,
      );
      if (mounted) showSnack(context, 'Meeting analysed');
    } catch (e) {
      if (mounted) showSnack(context, describeError(e), isError: true);
    } finally {
      if (mounted) setState(() => _retrying = null);
    }
  }

  /// "Transcribe with Agent": transcribes the primary/detected language first
  /// for an immediate Insights report, then generates remaining languages in background.
  Future<void> _transcribe(List<MeetingLanguage> languages, {bool onlyMissing = false}) async {
    final who = _who();
    final processor = context.read<MeetingProcessor>();
    final repo = context.read<MeetingRepository>();

    if (onlyMissing) {
      try {
        await processor.transcribeMeeting(
          orgId: who.orgId,
          meetingId: m.id,
          uid: who.uid,
          userName: who.name,
          title: m.title,
          link: m.link,
          context: ProjectAiContext(name: m.link.projectName, leadName: m.link.leadName),
          languages: languages,
          existingTranscripts: m.transcripts,
          existingAnalysis: m.analysis,
          onlyMissing: true,
        );
        if (mounted) {
          showSnack(context, 'Generating ${languages.map((l) => l.label).join(', ')} in background…');
        }
      } catch (e) {
        if (mounted) showSnack(context, describeError(e), isError: true);
      }
      return;
    }

    AudioInput? audio;
    if ((m.audioStoragePath ?? '').isEmpty) {
      final store = context.read<MeetingAudioStore>();
      var file = await store.fileFor(m.id);
      if (!mounted) return;
      if (file == null) {
        setState(() => _retrying = null);
        showSnack(context, 'The recording is not available on this device or cloud storage.', isError: true);
        return;
      }
      audio = AiService.audioInput(bytes: await file.readAsBytes(), fileName: file.uri.pathSegments.last);
    }

    setState(() => _retrying = AiProgress.preparing);
    try {
      if (m.analysis == null) await repo.markProcessing(orgId: who.orgId, meetingId: m.id, uid: who.uid);
      final updated = await processor.transcribeMeeting(
        orgId: who.orgId,
        meetingId: m.id,
        uid: who.uid,
        userName: who.name,
        title: m.title,
        link: m.link,
        context: ProjectAiContext(name: m.link.projectName, leadName: m.link.leadName),
        audio: audio,
        languages: languages,
        primaryHint: languages.length > 1 ? m.language : languages.first,
        existingTranscripts: m.transcripts,
        existingAnalysis: m.analysis,
        onProgress: (p) => mounted ? setState(() => _retrying = p) : null,
        onLanguage: (l) => mounted ? setState(() => _transcribing = l) : null,
      );
      if (mounted) {
        final msg = updated.status == MeetingStatus.processing
            ? 'Long recording: processing it in parts. Results appear here as each part finishes.'
            : updated.pendingLanguages.isNotEmpty
            ? 'Report ready! Remaining languages are generating in the background.'
            : (m.analysis == null ? 'Transcribed and analysed' : 'Transcript updated');
        showSnack(context, msg);
      }
    } catch (e) {
      if (mounted) showSnack(context, describeError(e), isError: true);
    } finally {
      if (mounted) {
        setState(() {
          _retrying = null;
          _transcribing = null;
        });
      }
    }
  }

  Future<void> _chooseRetranscribe() async {
    final picked = await showModalBottomSheet<List<MeetingLanguage>>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
              child: Align(
                alignment: Alignment.centerLeft,
                child: Text('Re-transcribe from the saved audio', style: Theme.of(context).textTheme.titleMedium),
              ),
            ),
            for (final l in transcriptLanguages)
              ListTile(
                leading: const Icon(Icons.translate_rounded),
                title: Text(l.label),
                subtitle: Text(m.transcripts.containsKey(l) ? 'Replaces the current ${l.label} transcript' : 'Adds a ${l.label} transcript'),
                onTap: () => Navigator.pop(context, [l]),
              ),
            ListTile(
              leading: const Icon(Icons.layers_outlined),
              title: const Text('All three languages'),
              onTap: () => Navigator.pop(context, transcriptLanguages),
            ),
          ],
        ),
      ),
    );
    if (picked != null && mounted) await _transcribe(picked);
  }

  /// Moves the meeting into a project (existing or new); the server re-points its analyses and PDFs.
  Future<void> _link() async {
    await moveMeetingFlow(context, m, onBusy: (busy) {
      if (mounted) setState(() => _linking = busy);
    });
  }

  Future<void> _rename() async {
    final title = await askMeetingName(context, m.title);
    if (title == null || !mounted) return;
    final who = _who();
    final repo = context.read<MeetingRepository>();
    await runGuarded(context, () => repo.rename(orgId: who.orgId, meetingId: m.id, uid: who.uid, title: title));
  }

  /// Sends this meeting's analysis to the project team (in-app inbox + email when configured).
  Future<void> _sendAnalysis() async {
    final ok = await confirmDialog(
      context,
      title: 'Send analysis?',
      message: m.link.projectName.isNotEmpty
          ? 'The analysis is sent to the members assigned to ${m.link.projectName}.'
          : 'The analysis is sent to the members of your organisation.',
      confirmLabel: 'Send',
    );
    if (!ok || !mounted) return;
    final who = _who();
    final repo = context.read<MeetingRepository>();
    try {
      final n = await repo.sendAnalysis(orgId: who.orgId, meetingId: m.id);
      if (mounted) showSnack(context, 'Sent to $n member(s)');
    } catch (e) {
      if (mounted) showSnack(context, describeError(e), isError: true);
    }
  }

  /// Builds the team-version PDF (every section) in English.
  Future<({Uint8List bytes, String fileName})?> _buildPdf() async {
    const version = ExportVersion.team;
    const language = MeetingLanguage.english;
    try {
      final head = meetingPdfHeader(m, version, AppConfig.appName, language);
      final bytes = await buildPdfBytes(
        title: head.title,
        subtitle: head.subtitle,
        brandName: AppConfig.appName,
        footer: head.footer,
        sections: buildExportSections(m, version, language),
        logoBase64Png: await loadPdfLogoBase64(),
      );
      return (bytes: bytes, fileName: exportFileName(m, version, language));
    } catch (e) {
      if (mounted) showSnack(context, 'Could not create the PDF: ${describeError(e)}', isError: true);
      return null;
    }
  }

  bool get _canOpenDocuments {
    final perms = context.read<OrganizationCubit>().state.permissions;
    return perms.can('documents.view') || perms.can('documents.edit');
  }

  /// Asks for the client or team version, then opens the PDF editor.
  void _editPdf() {
    final perms = context.read<OrganizationCubit>().state.permissions;
    showEditPdfSheet(
      context,
      orgId: m.organizationId,
      scope: DocumentScope.meeting(m.id),
      canView: perms.can('documents.view'),
      canEdit: perms.can('documents.edit'),
    );
  }

  /// The screen where sections are switched on or off and reordered.
  void _exportPdf() => Navigator.of(context).push(MaterialPageRoute<void>(
        builder: (_) => MeetingExportScreen(meeting: m, initialVersion: ExportVersion.team),
      ));

  Future<void> _previewPdf() async {
    final pdf = await _buildPdf();
    if (pdf == null || !mounted) return;
    await PdfViewerScreen.open(context, bytes: pdf.bytes, fileName: pdf.fileName, title: m.title, onEdit: _canOpenDocuments ? _editPdf : null);
  }

  Future<void> _downloadPdf() async {
    final pdf = await _buildPdf();
    if (pdf != null && mounted) await PdfViewerScreen.download(context, pdf.bytes, pdf.fileName);
  }

  Future<void> _sendPdf() async {
    final pdf = await _buildPdf();
    if (pdf != null && mounted) await PdfViewerScreen.share(context, pdf.bytes, pdf.fileName);
  }

  Future<void> _copyTranscript(Transcript t) async {
    await Clipboard.setData(ClipboardData(text: t.toPromptText()));
    if (mounted) showSnack(context, 'Transcript copied');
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
    MeetingStorageService? storage;
    try {
      storage = context.read<MeetingStorageService>();
    } catch (_) {}
    final router = GoRouter.of(context);
    final deleted = await runGuarded(context, () async {
      await repo.delete(who.orgId, m.id);
      await audio.forget(m.id);
      await storage?.deleteByPath(m.audioStoragePath);
    }, successMessage: 'Meeting deleted');
    if (deleted) router.canPop() ? router.pop() : router.go(AppRoutes.meetings);
  }

  /// Opens the player at the moment the client said something.
  void _playFrom(Duration position) {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (_) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          child: MeetingAudioPlayer(
            orgId: m.organizationId,
            meetingId: m.id,
            defaultName: m.title,
            audioStoragePath: m.audioStoragePath,
            audioFileName: m.audioFileName,
            durationSeconds: m.durationSeconds,
            startAt: position,
          ),
        ),
      ),
    );
  }

  /// The transcript on screen for the selected language, falling back to primary.
  Transcript? get _shownTranscript {
    final language = _selectedLanguage;
    return m.transcripts[language] ?? m.transcript;
  }

  @override
  Widget build(BuildContext context) {
    final canEdit = _canEdit;
    final canMove = canMoveMeeting(context.watch<OrganizationCubit>().state, m);
    final ready = m.isReady && _retrying == null;
    final shown = _shownTranscript;
    final appBar = AppBar(
      title: Text(m.title, overflow: TextOverflow.ellipsis),
      actions: [
        if (ready)
          IconButton(tooltip: 'Preview PDF', icon: const Icon(Icons.picture_as_pdf_outlined), onPressed: _previewPdf),
        if (ready || canEdit || canMove)
          PopupMenuButton<String>(
            onSelected: (v) => switch (v) {
              'pdf_edit' => _editPdf(),
              'pdf_preview' => _previewPdf(),
              'pdf_download' => _downloadPdf(),
              'pdf_send' => _sendPdf(),
              'pdf_export' => _exportPdf(),
              'send' => _sendAnalysis(),
              'copy' => _copyTranscript(shown!),
              'rename' => _rename(),
              'move' => _link(),
              'delete' => _delete(),
              _ => null,
            },
            itemBuilder: (_) => [
              if (ready) ...[
                const PopupMenuItem(value: 'pdf_preview', child: ListTile(leading: Icon(Icons.picture_as_pdf_outlined), title: Text('Preview PDF'))),
                if (_canOpenDocuments)
                  const PopupMenuItem(value: 'pdf_edit', child: ListTile(leading: Icon(Icons.edit_document), title: Text('Edit PDF'))),
                const PopupMenuItem(value: 'pdf_export', child: ListTile(leading: Icon(Icons.tune_outlined), title: Text('Export PDF'))),
                const PopupMenuItem(value: 'pdf_download', child: ListTile(leading: Icon(Icons.download_outlined), title: Text('Download PDF'))),
                const PopupMenuItem(value: 'pdf_send', child: ListTile(leading: Icon(Icons.share_outlined), title: Text('Send PDF'))),
                const PopupMenuDivider(),
              ],
              if (m.analysis != null)
                const PopupMenuItem(value: 'send', child: ListTile(leading: Icon(Icons.send_outlined), title: Text('Send analysis to team'))),
              if (ready && shown != null)
                const PopupMenuItem(value: 'copy', child: ListTile(leading: Icon(Icons.copy_all_outlined), title: Text('Copy transcript'))),
              if (canEdit)
                const PopupMenuItem(value: 'rename', child: ListTile(leading: Icon(Icons.edit_outlined), title: Text('Rename'))),
              if (canMove)
                const PopupMenuItem(
                  value: 'move',
                  child: ListTile(leading: Icon(Icons.drive_file_move_outlined), title: Text('Move to project')),
                ),
              if (canEdit)
                const PopupMenuItem(value: 'delete', child: ListTile(leading: Icon(Icons.delete_outline), title: Text('Delete'))),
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
            transcript: m.transcript ?? shown!,
            header: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _LinkCard(meeting: m, canEdit: canEdit, linking: _linking, onLink: _link),
                MeetingClientAsksCard(
                  orgId: m.organizationId,
                  meetingId: m.id,
                  initial: m.analysis?.clientAsks,
                  canGenerate: canEdit && m.transcript != null,
                  onPlay: m.source.isAudio ? _playFrom : null,
                ),
                MeetingGapsQaCard(
                  orgId: m.organizationId,
                  meetingId: m.id,
                  meetingTitle: m.title,
                  initialInsights: m.analysis?.insights,
                ),
              ],
            ),
            meta: [
              Formatters.dateTime(m.createdAt),
              m.source.label,
              if (m.durationSeconds > 0) formatDuration(Duration(seconds: m.durationSeconds)),
              if (m.createdByName.isNotEmpty) 'by ${m.createdByName}',
            ].join(' · '),
          ),
          Column(
            children: [
              _transcriptHeader(context, canEdit),
              Expanded(
                child: shown == null
                    ? const EmptyState(icon: Icons.subject, title: 'No transcript')
                    : TranscriptView(
                        transcript: shown,
                        currentUserId: context.read<OrganizationCubit>().state.uid,
                        onSpeakerTap: canEdit ? (_) => _manageSpeakers(context) : null,
                      ),
              ),
            ],
          ),
        ]),
      ),
    );
  }

  /// Language switcher, live background generation chips, and "Re-transcribe".
  Widget _transcriptHeader(BuildContext context, bool canEdit) {
    final languages = _available;
    final missing = transcriptLanguages
        .where((l) => !languages.contains(l) && !m.pendingLanguages.contains(l))
        .toList();
    return ContentWidth(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
        child: Wrap(
          spacing: 8,
          runSpacing: 8,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            for (final l in languages)
              ChoiceChip(
                label: Text(l.label),
                selected: l == _selectedLanguage,
                onSelected: (_) => setState(() => _viewLanguage = l),
              ),
            for (final l in m.pendingLanguages)
              Chip(
                avatar: const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2)),
                label: Text('${l.label} · Generating…'),
              ),
            if (canEdit && m.transcript != null)
              for (final l in missing)
                ActionChip(
                  avatar: const Icon(Icons.add, size: 16),
                  label: Text(l.label),
                  onPressed: () => _transcribe([l], onlyMissing: true),
                ),
            if (canEdit && m.source.isAudio)
              ActionChip(
                avatar: const Icon(Icons.refresh_rounded, size: 18),
                label: const Text('Re-transcribe'),
                onPressed: _chooseRetranscribe,
              ),
            if (canEdit && shownHasSegments)
              ActionChip(
                avatar: const Icon(Icons.group_rounded, size: 18),
                label: const Text('Manage speakers'),
                onPressed: () => _manageSpeakers(context),
              ),
          ],
        ),
      ),
    );
  }

  bool get shownHasSegments => (_shownTranscript?.segments.isNotEmpty ?? false);

  Future<void> _manageSpeakers(BuildContext context) async {
    final shown = _shownTranscript;
    if (shown == null || shown.segments.isEmpty) return;
    final org = context.read<OrganizationCubit>().state;
    final session = context.read<SessionCubit>().state;
    final updated = await showManageSpeakersSheet(
      context: context,
      transcript: shown,
      currentUserId: org.uid ?? '',
      currentUserName: org.member?.displayName ?? session.displayName,
    );
    if (updated == null || !mounted) return;
    final lang = _selectedLanguage;
    final all = <MeetingLanguage, Transcript>{
      for (final e in m.transcripts.entries)
        e.key: e.key == lang ? updated : e.value.withSpeakerMap(updated.speakerMap),
      if (!m.transcripts.containsKey(lang)) lang: updated,
    };
    final primary = (m.transcript == null || lang == MeetingLanguage.english) ? updated : m.transcript!.withSpeakerMap(updated.speakerMap);
    await runGuarded(
      context,
      () => context.read<MeetingRepository>().saveSpeakerMap(
            orgId: org.orgId,
            meetingId: m.id,
            transcripts: all,
            primary: primary,
          ),
      successMessage: 'Speakers updated',
    );
  }

  Widget _statusBody(BuildContext context, bool canEdit) {
    final theme = Theme.of(context);
    final processing = _retrying != null || (m.status == MeetingStatus.processing && !m.isStale());
    final audioFlow = m.source.isAudio;
    return ContentWidth(
      child: ListView(
        padding: scrollPadding(context, const EdgeInsets.all(16)),
        children: [
          _LinkCard(meeting: m, canEdit: canEdit, linking: _linking, onLink: _link),
          const SizedBox(height: 16),
          if (m.source.isAudio && (processing || m.status == MeetingStatus.failed))
            LongMeetingProgressCard(
              orgId: m.organizationId,
              meetingId: m.id,
              status: m.status.name,
              onActiveChanged: (active) {
                if (mounted && active != _longJobActive) setState(() => _longJobActive = active);
              },
            ),
          if (_longJobActive)
            const SizedBox.shrink()
          else if (processing)
            SectionCard(
              child: Column(children: [
                const SizedBox(height: 8),
                const IconBadge(icon: Icons.auto_awesome_rounded, size: 56),
                const SizedBox(height: 16),
                Text(
                  _transcribing != null ? 'Transcribing in ${_transcribing!.label}…' : 'Analysing this meeting…',
                  style: theme.textTheme.titleMedium,
                ),
                const SizedBox(height: 16),
                const ClipRRect(
                  borderRadius: BorderRadius.all(Radius.circular(4)),
                  child: LinearProgressIndicator(),
                ),
                const SizedBox(height: 8),
                Text((_retrying ?? AiProgress.analyzing).label, style: theme.textTheme.bodySmall),
                const SizedBox(height: 8),
              ]),
            )
          else if (audioFlow) ...[
            MeetingAudioPlayer(
              orgId: m.organizationId,
              meetingId: m.id,
              defaultName: m.title,
              audioStoragePath: m.audioStoragePath,
              audioFileName: m.audioFileName,
              durationSeconds: m.durationSeconds,
            ),
            const SizedBox(height: 16),
            if (canEdit)
              AppButton.primary(
                key: const Key('transcribe-with-agent'),
                onPressed: () => _transcribe(transcriptLanguages),
                icon: Icons.auto_awesome_rounded,
                label: 'Transcribe with Agent',
              ),
            const SizedBox(height: 12),
            Text(
              'The agent transcribes in English, Hindi and Hinglish, then analyses the meeting. You can re-transcribe later, as long as the audio stays on this device.',
              style: theme.textTheme.bodySmall,
              textAlign: TextAlign.center,
            ),
          ] else ...[
            if (canEdit)
              AppButton.primary(onPressed: _retryText, icon: Icons.refresh_rounded, label: 'Try again'),
          ],
        ],
      ),
    );
  }
}

/// Which project the meeting belongs to, with "Move" to put it in another (or a first) project.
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
    final canMove = context.select<OrganizationCubit, bool>((c) => canMoveMeeting(c.state, meeting));
    final moveButton = linking
        ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
        : TextButton(onPressed: onLink, child: const Text('Move'));
    if (link.hasProject) {
      return Card(
        clipBehavior: Clip.antiAlias,
        child: ListTile(
          leading: const IconBadge(icon: Icons.folder_rounded, color: AppPalette.brand, size: 36),
          title: Text(link.projectName, maxLines: 1, overflow: TextOverflow.ellipsis),
          subtitle: Text(link.leadName, maxLines: 1, overflow: TextOverflow.ellipsis),
          trailing: Row(
            mainAxisSize: MainAxisSize.min,
            children: [if (canMove) moveButton, const Icon(Icons.chevron_right)],
          ),
          onTap: () => context.go(AppRoutes.project(link.leadId!, link.projectId!)),
        ),
      );
    }
    return Card(
      child: ListTile(
        leading: const IconBadge(icon: Icons.link_off_rounded, color: AppPalette.muted, size: 36),
        title: const Text('Not linked to a project'),
        subtitle: Text('Link it to save the results with a client.', style: theme.textTheme.bodySmall),
        trailing: canMove ? moveButton : null,
      ),
    );
  }
}
