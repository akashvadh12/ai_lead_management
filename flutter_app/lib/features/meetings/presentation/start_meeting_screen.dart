import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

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
import '../../ai_analysis/domain/ai_settings.dart';
import '../../ai_analysis/presentation/ai_settings_screen.dart';
import '../../authentication/presentation/session_cubit.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../../projects/data/project_repository.dart';
import '../../projects/domain/project.dart';
import '../data/meeting_audio_store.dart';
import '../data/meeting_processor.dart';
import '../data/meeting_recorder.dart';
import '../data/meeting_repository.dart';
import '../data/meeting_storage_service.dart';
import '../domain/meeting.dart';
import 'meeting_session_cubit.dart';
import 'widgets/meeting_ui.dart';

T? _tryRead<T>(BuildContext context) {
  try {
    return context.read<T>();
  } catch (_) {
    return null;
  }
}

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
        storageService: _tryRead<MeetingStorageService>(c),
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
    ActiveAiKey key;
    try {
      key = await repo.activeKey(repo.loadSettings().provider, forceRefresh: true);
    } catch (_) {
      key = const ActiveAiKey.none();
    }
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

  Future<void> _stop() => context.read<MeetingSessionCubit>().stopAndSave(
        title: _name.isEmpty ? 'Meeting' : _name,
        link: _link,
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
      await context.read<MeetingSessionCubit>().saveFile(audio: audio, title: _name, link: _link);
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
          language: MeetingLanguage.auto,
          link: _link,
          aiContext: _aiContext,
        );
  }

  Future<void> _pickProject() async {
    final p = await pickProject(context);
    if (p != null && mounted) setState(() => _project = p);
  }

  void _onState(BuildContext context, MeetingSessionState state) {
    if (state.phase == SessionPhase.saved && state.meetingId != null) {
      if (state.error != null) {
        showSnack(
          context,
          'Saved on this device, but the cloud upload failed (${describeError(state.error!)}). '
          'It will be retried when you tap "Transcribe with Agent".',
          isError: true,
        );
      } else {
        showSnack(context, 'Audio saved and uploaded. Tap "Transcribe with Agent" when you are ready.');
      }
      context.pushReplacement(AppRoutes.meeting(state.meetingId!));
    } else if (state.phase == SessionPhase.done && state.meetingId != null) {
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
            appBar: state.phase == SessionPhase.recording && canRecord
                ? null
                : AppBar(
                    title: Text(switch (state.phase) {
                      SessionPhase.processing || SessionPhase.done => state.progress == AiProgress.saving ? 'Saving' : 'Analysing',
                      _ => 'New meeting',
                    }),
                    automaticallyImplyLeading: !state.isBusy,
                  ),
            body: state.phase == SessionPhase.recording && canRecord ? body : SafeArea(child: body),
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
        padding: scrollPadding(context, const EdgeInsets.fromLTRB(20, 12, 20, 32)),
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
          const SizedBox(height: 28),
          ValueListenableBuilder<TextEditingValue>(
            valueListenable: _title,
            builder: (context, value, _) {
              final hasName = value.text.trim().isNotEmpty;
              return Column(
                children: [
                  Center(child: _RecordButton(enabled: hasName, onPressed: _record)),
                  const SizedBox(height: 12),
                  Center(
                    child: Text(
                      hasName ? 'Tap to start recording' : 'Type a name to start',
                      style: theme.textTheme.bodyMedium?.copyWith(color: scheme.onSurfaceVariant),
                    ),
                  ),
                ],
              );
            },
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
    final dark = scheme.brightness == Brightness.dark;
    final glow = Color.alphaBlend(AppPalette.brand.withValues(alpha: dark ? 0.34 : 0.24), scheme.surface);
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [scheme.surface, scheme.surface, glow],
          stops: const [0.0, 0.38, 1.0],
        ),
      ),
      child: SafeArea(
        child: ContentWidth(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 28),
            child: Column(
              children: [
                Row(
                  children: [
                    IconButton.filledTonal(
                      tooltip: 'Discard recording',
                      onPressed: onDiscard,
                      icon: const Icon(Icons.close_rounded),
                    ),
                    Expanded(
                      child: Center(
                        child: projectName == null
                            ? const SizedBox.shrink()
                            : Container(
                                constraints: const BoxConstraints(maxWidth: 220),
                                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                                decoration: BoxDecoration(
                                  color: scheme.surfaceContainerLowest,
                                  borderRadius: BorderRadius.circular(20),
                                  border: Border.all(color: scheme.outlineVariant),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(Icons.folder_outlined, size: 16, color: scheme.primary),
                                    const SizedBox(width: 6),
                                    Flexible(
                                      child: Text(projectName!,
                                          maxLines: 1, overflow: TextOverflow.ellipsis, style: theme.textTheme.labelLarge),
                                    ),
                                  ],
                                ),
                              ),
                      ),
                    ),
                    const SizedBox(width: 48),
                  ],
                ),
                const Spacer(flex: 2),
                Text(
                  title,
                  textAlign: TextAlign.center,
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w600, height: 1.2),
                ),
                const SizedBox(height: 28),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.circle, size: 9, color: paused ? AppPalette.gold : AppPalette.recording),
                    const SizedBox(width: 8),
                    Text(paused ? 'Paused' : 'Recording',
                        style: theme.textTheme.labelLarge?.copyWith(color: scheme.onSurfaceVariant)),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  formatDuration(state.elapsed),
                  style: theme.textTheme.displayLarge?.copyWith(
                    fontSize: 60,
                    fontWeight: FontWeight.w500,
                    letterSpacing: -1,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
                const SizedBox(height: 36),
                SizedBox(
                  height: 96,
                  child: _ScrollingWave(level: state.level, active: !paused),
                ),
                const Spacer(flex: 3),
                Row(
                  children: [
                    Expanded(
                      flex: 2,
                      child: OutlinedButton.icon(
                        onPressed: onPause,
                        style: OutlinedButton.styleFrom(
                          minimumSize: const Size(0, 56),
                          shape: const StadiumBorder(),
                          backgroundColor: scheme.surfaceContainerLowest.withValues(alpha: 0.7),
                        ),
                        icon: Icon(paused ? Icons.play_arrow_rounded : Icons.pause_rounded),
                        label: Text(paused ? 'Resume' : 'Pause'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      flex: 3,
                      child: DecoratedBox(
                        decoration: const BoxDecoration(
                          gradient: AppPalette.actionGradient,
                          borderRadius: BorderRadius.all(Radius.circular(28)),
                        ),
                        child: FilledButton.icon(
                          onPressed: onStop,
                          style: FilledButton.styleFrom(
                            minimumSize: const Size(0, 56),
                            shape: const StadiumBorder(),
                            backgroundColor: Colors.transparent,
                            foregroundColor: Colors.white,
                            shadowColor: Colors.transparent,
                          ),
                          icon: const Icon(Icons.stop_rounded),
                          label: const Text('Stop & save'),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Text('The audio is saved on this device. Transcribe it afterwards.', style: theme.textTheme.bodySmall),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Recent microphone levels as bars marching toward a playhead; the area
/// after the playhead is a dim baseline, like a timeline still to be filled.
class _ScrollingWave extends StatefulWidget {
  const _ScrollingWave({required this.level, required this.active});
  final double level;
  final bool active;

  @override
  State<_ScrollingWave> createState() => _ScrollingWaveState();
}

class _ScrollingWaveState extends State<_ScrollingWave> {
  static const _maxSamples = 80;
  final List<double> _samples = [];

  static double _amp(double db) => ((db + 60) / 60).clamp(0.0, 1.0);

  @override
  void initState() {
    super.initState();
    _samples.add(_amp(widget.level));
  }

  @override
  void didUpdateWidget(_ScrollingWave old) {
    super.didUpdateWidget(old);
    if (widget.active && widget.level != old.level) {
      _samples.add(_amp(widget.level));
      if (_samples.length > _maxSamples) _samples.removeAt(0);
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return RepaintBoundary(
      child: CustomPaint(
        size: Size.infinite,
        willChange: widget.active,
        painter: _WavePainter(
          samples: List.of(_samples),
          past: scheme.onSurface,
          future: scheme.onSurface.withValues(alpha: 0.18),
          playhead: scheme.primary,
        ),
      ),
    );
  }
}

class _WavePainter extends CustomPainter {
  _WavePainter({required this.samples, required this.past, required this.future, required this.playhead});
  final List<double> samples;
  final Color past;
  final Color future;
  final Color playhead;

  static const _step = 6.0;

  @override
  void paint(Canvas canvas, Size size) {
    final mid = size.height / 2;
    final headX = size.width * 0.64;
    final bar = Paint()
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 2.6;
    // Newest sample sits at the playhead and older ones trail to the left.
    for (var i = 0; i < samples.length; i++) {
      final x = headX - (samples.length - 1 - i) * _step;
      if (x < 0) continue;
      final fade = (x / headX).clamp(0.25, 1.0);
      final h = 4 + samples[i] * (size.height - 8);
      bar.color = past.withValues(alpha: 0.85 * fade);
      canvas.drawLine(Offset(x, mid - h / 2), Offset(x, mid + h / 2), bar);
    }
    bar.color = future;
    for (var x = headX + _step; x < size.width; x += _step) {
      canvas.drawLine(Offset(x, mid - 2), Offset(x, mid + 2), bar);
    }
    canvas.drawLine(
      Offset(headX, 0),
      Offset(headX, size.height),
      Paint()
        ..color = playhead
        ..strokeWidth = 2.5
        ..strokeCap = StrokeCap.round,
    );
  }

  @override
  bool shouldRepaint(_WavePainter old) => true;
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
