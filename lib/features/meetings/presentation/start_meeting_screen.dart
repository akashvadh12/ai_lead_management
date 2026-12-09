import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_stage.dart';
import '../../../app/theme/app_palette.dart';
import '../../../core/errors/app_exception.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../ai_analysis/data/ai_service.dart';
import '../../ai_analysis/data/ai_settings_repository.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../../ai_analysis/domain/ai_exception.dart';
import '../../ai_analysis/presentation/ai_settings_screen.dart';
import '../../authentication/presentation/session_cubit.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../../projects/data/project_repository.dart';
import '../../projects/domain/project.dart';
import '../data/meeting_audio_store.dart';
import '../data/meeting_processor.dart';
import '../data/meeting_recorder.dart';
import '../data/meeting_repository.dart';
import '../domain/meeting.dart';
import 'meeting_session_cubit.dart';
import 'widgets/meeting_ui.dart';

/// Type a meeting name, optionally link a project, and start recording.
/// Uploading an audio file or pasting a transcript are secondary options.
class StartMeetingScreen extends StatelessWidget {
  const StartMeetingScreen({
    super.key,
    this.initialTitle = '',
    this.leadId,
    this.projectId,
    this.autostart = false,
    this.recorderFactory,
  });

  final String initialTitle;
  final String? leadId;
  final String? projectId;

  /// Start recording right away (used by the Home "Start" button).
  final bool autostart;

  /// Test hook.
  final MeetingRecorder Function()? recorderFactory;

  @override
  Widget build(BuildContext context) {
    final org = context.read<OrganizationCubit>().state;
    final session = context.read<SessionCubit>().state;
    return BlocProvider(
      create: (c) => MeetingSessionCubit(
        context: MeetingContext(
          orgId: org.orgId,
          uid: org.uid!,
          userName: org.member?.displayName ?? session.displayName,
        ),
        recorder: recorderFactory?.call() ?? DeviceMeetingRecorder(),
        repository: c.read<MeetingRepository>(),
        processor: c.read<MeetingProcessor>(),
        audioStore: c.read<MeetingAudioStore>(),
      ),
      child: _StartMeetingView(
        initialTitle: initialTitle,
        leadId: leadId,
        projectId: projectId,
        autostart: autostart,
      ),
    );
  }
}

class _StartMeetingView extends StatefulWidget {
  const _StartMeetingView({required this.initialTitle, this.leadId, this.projectId, required this.autostart});
  final String initialTitle;
  final String? leadId;
  final String? projectId;
  final bool autostart;

  @override
  State<_StartMeetingView> createState() => _StartMeetingViewState();
}

class _StartMeetingViewState extends State<_StartMeetingView> {
  late final _title = TextEditingController(text: widget.initialTitle);
  MeetingLanguage _language = MeetingLanguage.auto;
  Project? _project;
  bool _loadingProject = false;
  bool _picking = false;
  bool? _aiConfigured;

  @override
  void initState() {
    super.initState();
    _checkAi();
    if (widget.leadId != null && widget.projectId != null) _loadProject(widget.leadId!, widget.projectId!);
    if (widget.autostart && widget.initialTitle.trim().isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _record());
    }
  }

  Future<void> _checkAi() async {
    final repo = context.read<AiSettingsRepository>();
    final key = await repo.activeKey(repo.loadSettings().provider);
    if (mounted) setState(() => _aiConfigured = key.isConfigured);
  }

  Future<void> _loadProject(String leadId, String projectId) async {
    setState(() => _loadingProject = true);
    try {
      final orgId = context.read<OrganizationCubit>().state.orgId;
      final p = await context.read<ProjectRepository>().watchProject(orgId, leadId, projectId).first;
      if (mounted) setState(() => _project = p);
    } catch (_) {
      // Linking is optional; the user can pick a project instead.
    } finally {
      if (mounted) setState(() => _loadingProject = false);
    }
  }

  @override
  void dispose() {
    _title.dispose();
    super.dispose();
  }

  String get _name => _title.text.trim();

  MeetingLink get _link => _project == null
      ? const MeetingLink()
      : MeetingLink(
          leadId: _project!.leadId,
          leadName: _project!.leadName,
          projectId: _project!.id,
          projectName: _project!.name,
        );

  ProjectAiContext get _aiContext => _project == null
      ? const ProjectAiContext()
      : ProjectAiContext(
          name: _project!.name,
          description: _project!.description,
          leadName: _project!.leadName,
          overview: _project!.overview,
        );

  bool _requireName() {
    if (_name.isNotEmpty) return true;
    showSnack(context, 'Give the meeting a name first.', isError: true);
    return false;
  }

  Future<void> _record() async {
    if (!_requireName()) return;
    FocusScope.of(context).unfocus();
    try {
      final ok = await context.read<MeetingSessionCubit>().startRecording();
      if (!ok && mounted) {
        showSnack(context, 'Microphone access is needed to record. Allow it in the system settings.', isError: true);
      }
    } catch (e) {
      if (mounted) showSnack(context, 'Could not start recording: ${describeError(e)}', isError: true);
    }
  }

  Future<void> _stop() => context.read<MeetingSessionCubit>().stopAndProcess(
        title: _name.isEmpty ? 'Meeting' : _name,
        language: _language,
        link: _link,
        aiContext: _aiContext,
      );

  Future<void> _discard() async {
    final ok = await confirmDialog(
      context,
      title: 'Discard this recording?',
      message: 'The audio recorded so far is deleted.',
      confirmLabel: 'Discard',
      destructive: true,
    );
    if (ok && mounted) await context.read<MeetingSessionCubit>().discard();
  }

  Future<void> _upload() async {
    if (!_requireName()) return;
    setState(() => _picking = true);
    try {
      PlatformFile? file;
      try {
        file = await FilePicker.pickFile(type: FileType.custom, allowedExtensions: AiService.supportedAudioExtensions);
      } catch (_) {
        // Some platforms cannot filter every extension; validate after picking.
        file = await FilePicker.pickFile(type: FileType.any);
      }
      if (file == null) return;
      final size = await file.length();
      if (size != null && size > AiService.maxAudioBytes) {
        throw const AiException(AiErrorKind.fileTooLarge, 'The audio file is larger than 100 MB. Split or compress it first.');
      }
      if (AiService.audioMimeType(file.name) == null) {
        throw AiException(AiErrorKind.unsupportedFile,
            'Unsupported audio format. Use one of: ${AiService.supportedAudioExtensions.join(', ')}.');
      }
      final audio = AiService.audioInput(bytes: await file.readAsBytes(), fileName: file.name);
      if (!mounted) return;
      setState(() => _picking = false);
      await context.read<MeetingSessionCubit>().processFile(
            audio: audio,
            title: _name,
            language: _language,
            link: _link,
            aiContext: _aiContext,
          );
    } catch (e) {
      if (mounted) showSnack(context, describeError(e), isError: true);
    } finally {
      if (mounted) setState(() => _picking = false);
    }
  }

  Future<void> _paste() async {
    if (!_requireName()) return;
    final text = await pasteTranscript(context);
    if (text == null || !mounted) return;
    await context.read<MeetingSessionCubit>().processText(
          text: text,
          title: _name,
          language: _language,
          link: _link,
          aiContext: _aiContext,
        );
  }

  Future<void> _pickProject() async {
    final p = await pickProject(context);
    if (p != null && mounted) setState(() => _project = p);
  }

  void _onState(BuildContext context, MeetingSessionState state) {
    if (state.phase == SessionPhase.done && state.meetingId != null) {
      showSnack(context, 'Meeting analysed and saved');
      context.pushReplacement(AppRoutes.meeting(state.meetingId!));
    } else if (state.phase == SessionPhase.failed && state.meetingId != null) {
      showSnack(context, describeError(state.error ?? 'Processing failed'), isError: true);
      context.pushReplacement(AppRoutes.meeting(state.meetingId!));
    }
  }

  @override
  Widget build(BuildContext context) {
    final canRecord = context.select<OrganizationCubit, bool>(
        (c) => c.state.permissions.can(AppPermission.meetingsRecord));
    return BlocConsumer<MeetingSessionCubit, MeetingSessionState>(
      listenWhen: (a, b) => a.phase != b.phase,
      listener: _onState,
      builder: (context, state) {
        final body = !canRecord
            ? const EmptyState(
                icon: Icons.lock_outline,
                title: 'Not allowed',
                message: 'Your role cannot record or analyse meetings.',
              )
            : switch (state.phase) {
                SessionPhase.recording => _RecordingView(
                    title: _name.isEmpty ? 'Meeting' : _name,
                    projectName: _project?.name,
                    state: state,
                    onPause: context.read<MeetingSessionCubit>().togglePause,
                    onStop: _stop,
                    onDiscard: _discard,
                  ),
                SessionPhase.processing || SessionPhase.done => _ProcessingView(state: state, title: _name),
                _ => _setup(context, state),
              };
        return PopScope(
          canPop: !state.isBusy,
          onPopInvokedWithResult: (didPop, _) {
            if (didPop) return;
            if (state.phase == SessionPhase.recording) {
              _discard().then((_) {
                if (context.mounted && !context.read<MeetingSessionCubit>().state.isBusy) context.pop();
              });
            } else {
              showSnack(context, 'Please wait until the meeting is analysed.');
            }
          },
          child: Scaffold(
            appBar: AppBar(
              title: Text(switch (state.phase) {
                SessionPhase.recording => 'Recording',
                SessionPhase.processing || SessionPhase.done => 'Analysing',
                _ => 'New meeting',
              }),
              automaticallyImplyLeading: !state.isBusy,
            ),
            body: SafeArea(child: body),
          ),
        );
      },
    );
  }

  Widget _setup(BuildContext context, MeetingSessionState state) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    return ContentWidth(
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
        children: [
          if (_aiConfigured == false) ...[
            InfoBanner(
              color: AppPalette.gold,
              icon: Icons.key_off_outlined,
              title: 'AI is not set up',
              message: 'Add a Gemini API key so meetings can be transcribed and analysed.',
              action: TextButton(
                onPressed: () async {
                  // Pushed directly: this screen sits above the tab shell.
                  await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const AiSettingsScreen()));
                  _checkAi();
                },
                child: const Text('Open AI settings'),
              ),
            ),
            const SizedBox(height: 16),
          ],
          if (state.phase == SessionPhase.failed) ...[
            InfoBanner(
              color: Theme.of(context).colorScheme.error,
              icon: Icons.error_outline,
              title: 'That did not work',
              message: describeError(state.error ?? 'Unknown error'),
            ),
            const SizedBox(height: 16),
          ],
          Text('Meeting name', style: theme.textTheme.titleSmall),
          const SizedBox(height: 8),
          TextField(
            controller: _title,
            autofocus: widget.initialTitle.isEmpty,
            maxLength: 200,
            textCapitalization: TextCapitalization.sentences,
            textInputAction: TextInputAction.go,
            onSubmitted: (_) => _record(),
            onChanged: (_) => setState(() {}),
            decoration: const InputDecoration(
              hintText: 'e.g. Kickoff with ABC Hospital',
              prefixIcon: Icon(Icons.edit_note_rounded),
              counterText: '',
            ),
          ),
          const SizedBox(height: 12),
          _LinkTile(
            project: _project,
            loading: _loadingProject,
            onPick: _pickProject,
            onClear: () => setState(() => _project = null),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Icon(Icons.translate_rounded, size: 20, color: scheme.onSurfaceVariant),
              const SizedBox(width: 12),
              Expanded(child: Text('Language', style: theme.textTheme.bodyMedium)),
              DropdownButton<MeetingLanguage>(
                value: _language,
                underline: const SizedBox(),
                borderRadius: BorderRadius.circular(12),
                items: [for (final l in MeetingLanguage.values) DropdownMenuItem(value: l, child: Text(l.label))],
                onChanged: (l) => setState(() => _language = l ?? MeetingLanguage.auto),
              ),
            ],
          ),
          const SizedBox(height: 28),
          Center(
            child: _RecordButton(enabled: _name.isNotEmpty, onPressed: _record),
          ),
          const SizedBox(height: 12),
          Center(
            child: Text(
              _name.isEmpty ? 'Type a name to start' : 'Tap to start recording',
              style: theme.textTheme.bodyMedium?.copyWith(color: scheme.onSurfaceVariant),
            ),
          ),
          const SizedBox(height: 28),
          Row(children: [
            const Expanded(child: Divider()),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Text('or use an existing recording', style: theme.textTheme.bodySmall),
            ),
            const Expanded(child: Divider()),
          ]),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _picking ? null : _upload,
                  icon: _picking
                      ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.upload_file_rounded),
                  label: const Text('Upload audio'),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _paste,
                  icon: const Icon(Icons.notes_rounded),
                  label: const Text('Paste text'),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _LinkTile extends StatelessWidget {
  const _LinkTile({required this.project, required this.loading, required this.onPick, required this.onClear});
  final Project? project;
  final bool loading;
  final VoidCallback onPick;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final p = project;
    return Material(
      color: theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.5),
      borderRadius: BorderRadius.circular(12),
      child: ListTile(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        leading: Icon(p == null ? Icons.link_rounded : Icons.folder_rounded, color: theme.colorScheme.primary),
        title: Text(p == null ? 'Link to a project' : p.name, maxLines: 1, overflow: TextOverflow.ellipsis),
        subtitle: Text(p == null ? 'Optional' : p.leadName, maxLines: 1, overflow: TextOverflow.ellipsis),
        trailing: loading
            ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
            : p == null
                ? const Icon(Icons.chevron_right)
                : IconButton(tooltip: 'Remove link', icon: const Icon(Icons.close), onPressed: onClear),
        onTap: loading ? null : onPick,
      ),
    );
  }
}

/// Large round brand-gradient microphone button.
class _RecordButton extends StatelessWidget {
  const _RecordButton({required this.enabled, required this.onPressed});
  final bool enabled;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: 'Start recording',
      child: AnimatedOpacity(
        duration: const Duration(milliseconds: 200),
        opacity: enabled ? 1 : 0.45,
        child: Container(
          width: 112,
          height: 112,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: const LinearGradient(
              colors: [AppPalette.brand, AppPalette.accent],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            boxShadow: [
              BoxShadow(color: AppPalette.brand.withValues(alpha: 0.22), blurRadius: 20, offset: const Offset(0, 6)),
            ],
          ),
          child: Material(
            type: MaterialType.transparency,
            shape: const CircleBorder(),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: onPressed,
              child: const Icon(Icons.mic_rounded, size: 48, color: Colors.white),
            ),
          ),
        ),
      ),
    );
  }
}

class _RecordingView extends StatelessWidget {
  const _RecordingView({
    required this.title,
    required this.projectName,
    required this.state,
    required this.onPause,
    required this.onStop,
    required this.onDiscard,
  });

  final String title;
  final String? projectName;
  final MeetingSessionState state;
  final VoidCallback onPause;
  final VoidCallback onStop;
  final VoidCallback onDiscard;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final paused = state.paused;
    return ContentWidth(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
        child: Column(
          children: [
            Text(title, style: theme.textTheme.titleLarge, textAlign: TextAlign.center, maxLines: 2, overflow: TextOverflow.ellipsis),
            if (projectName != null) ...[
              const SizedBox(height: 4),
              Text(projectName!, style: theme.textTheme.bodyMedium?.copyWith(color: scheme.onSurfaceVariant)),
            ],
            const Spacer(),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.circle, size: 12, color: paused ? AppPalette.gold : AppPalette.recording),
                const SizedBox(width: 8),
                Text(paused ? 'Paused' : 'Recording',
                    style: theme.textTheme.labelLarge?.copyWith(color: scheme.onSurfaceVariant)),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              formatDuration(state.elapsed),
              style: theme.textTheme.displayMedium?.copyWith(
                fontWeight: FontWeight.w600,
                fontFeatures: const [FontFeature.tabularFigures()],
                color: scheme.onSurface,
              ),
            ),
            const SizedBox(height: 20),
            LevelMeter(level: state.level, active: !paused, color: AppPalette.accent),
            const Spacer(),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                _RoundAction(icon: Icons.delete_outline, label: 'Discard', onPressed: onDiscard),
                _RoundAction(
                  icon: paused ? Icons.play_arrow_rounded : Icons.pause_rounded,
                  label: paused ? 'Resume' : 'Pause',
                  onPressed: onPause,
                  large: true,
                ),
                _RoundAction(icon: Icons.stop_rounded, label: 'Stop', onPressed: onStop, primary: true),
              ],
            ),
            const SizedBox(height: 16),
            Text('Stop to transcribe and analyse with AI.', style: theme.textTheme.bodySmall),
          ],
        ),
      ),
    );
  }
}

class _RoundAction extends StatelessWidget {
  const _RoundAction({
    required this.icon,
    required this.label,
    required this.onPressed,
    this.large = false,
    this.primary = false,
  });
  final IconData icon;
  final String label;
  final VoidCallback onPressed;
  final bool large;
  final bool primary;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final size = large ? 84.0 : 64.0;
    final bg = primary ? AppPalette.recording : (large ? scheme.primaryContainer : scheme.surfaceContainerHighest);
    final fg = primary ? Colors.white : (large ? scheme.onPrimaryContainer : scheme.onSurfaceVariant);
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        SizedBox(
          width: size,
          height: size,
          child: Material(
            color: bg,
            shape: const CircleBorder(),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: onPressed,
              child: Icon(icon, color: fg, size: large ? 40 : 28),
            ),
          ),
        ),
        const SizedBox(height: 8),
        Text(label, style: Theme.of(context).textTheme.labelMedium),
      ],
    );
  }
}

class _ProcessingView extends StatelessWidget {
  const _ProcessingView({required this.state, required this.title});
  final MeetingSessionState state;
  final String title;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: ContentWidth(
        maxWidth: 420,
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const AppLogo(size: 64),
              const SizedBox(height: 24),
              Text(title.isEmpty ? 'Analysing your meeting' : title,
                  style: theme.textTheme.titleLarge, textAlign: TextAlign.center),
              const SizedBox(height: 16),
              const LinearProgressIndicator(),
              const SizedBox(height: 12),
              Text((state.progress ?? AiProgress.preparing).label, style: theme.textTheme.bodyMedium),
              const SizedBox(height: 8),
              Text(
                'This can take a minute or two for long meetings. Keep the app open.',
                style: theme.textTheme.bodySmall,
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
