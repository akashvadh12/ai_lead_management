import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_stage.dart';
import '../../../core/errors/app_exception.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../authentication/presentation/session_cubit.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../../projects/data/project_repository.dart';
import '../../projects/domain/project.dart';
import '../../projects/presentation/project_cubits.dart';
import '../data/ai_analysis_repository.dart';
import '../data/ai_service.dart';
import '../data/ai_settings_repository.dart';
import '../domain/ai_analysis_record.dart';
import '../domain/ai_exception.dart';
import '../domain/ai_settings.dart';
import 'ai_run_cubit.dart';

/// Upload a recording or paste a transcript, then run transcription and
/// meeting analysis for a project.
class NewAnalysisScreen extends StatelessWidget {
  const NewAnalysisScreen({super.key, required this.leadId, required this.projectId});
  final String leadId;
  final String projectId;

  @override
  Widget build(BuildContext context) {
    final orgId = context.read<OrganizationCubit>().state.orgId;
    return MultiBlocProvider(
      providers: [
        BlocProvider(create: (c) => ProjectCubit(c.read<ProjectRepository>(), orgId, leadId, projectId)),
        BlocProvider(
          create: (c) => AiRunCubit(
            service: c.read<AiService>(),
            settings: c.read<AiSettingsRepository>(),
            repository: c.read<AiAnalysisRepository>(),
          ),
        ),
      ],
      child: BlocBuilder<ProjectCubit, ViewState<Project?>>(
        builder: (context, state) => switch (state) {
          ViewData(data: final project?) => _NewAnalysisView(project: project),
          ViewData() => Scaffold(
              appBar: AppBar(),
              body: const EmptyState(icon: Icons.search_off, title: 'Project not found'),
            ),
          _ => Scaffold(
              appBar: AppBar(title: const Text('New AI analysis')),
              body: ViewStateView<Project?>(
                state: state,
                onRetry: context.read<ProjectCubit>().retry,
                data: (_) => const SizedBox(),
              ),
            ),
        },
      ),
    );
  }
}

class _NewAnalysisView extends StatefulWidget {
  const _NewAnalysisView({required this.project});
  final Project project;

  @override
  State<_NewAnalysisView> createState() => _NewAnalysisViewState();
}

class _NewAnalysisViewState extends State<_NewAnalysisView> {
  final _title = TextEditingController();
  final _transcript = TextEditingController();
  AiSourceType _source = AiSourceType.audio;
  MeetingLanguage _language = MeetingLanguage.auto;
  AudioInput? _audio;
  bool _picking = false;
  late Future<(AiSettings, ActiveAiKey)> _config = _loadConfig();

  Future<(AiSettings, ActiveAiKey)> _loadConfig() async {
    final repo = context.read<AiSettingsRepository>();
    final settings = repo.loadSettings();
    return (settings, await repo.activeKey(settings.provider));
  }

  @override
  void dispose() {
    _title.dispose();
    _transcript.dispose();
    super.dispose();
  }

  Future<void> _pickAudio() async {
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
      final bytes = await file.readAsBytes();
      final audio = AiService.audioInput(bytes: bytes, fileName: file.name);
      if (mounted) setState(() => _audio = audio);
    } catch (e) {
      if (mounted) showSnack(context, describeError(e), isError: true);
    } finally {
      if (mounted) setState(() => _picking = false);
    }
  }

  Future<void> _run() async {
    if (_source == AiSourceType.audio && _audio == null) {
      showSnack(context, 'Choose an audio file first.', isError: true);
      return;
    }
    if (_source == AiSourceType.text && _transcript.text.trim().length < 20) {
      showSnack(context, 'Paste or type the meeting transcript (at least a few sentences).', isError: true);
      return;
    }
    final orgState = context.read<OrganizationCubit>().state;
    final session = context.read<SessionCubit>().state;
    final p = widget.project;
    await context.read<AiRunCubit>().run(
          orgId: orgState.orgId,
          leadId: p.leadId,
          projectId: p.id,
          uid: orgState.uid!,
          userName: orgState.member?.displayName ?? session.displayName,
          title: _title.text,
          language: _language,
          context: ProjectAiContext(
            name: p.name,
            description: p.description,
            leadName: p.leadName,
            overview: p.overview,
          ),
          audio: _source == AiSourceType.audio ? _audio : null,
          transcriptText: _source == AiSourceType.text ? _transcript.text : null,
        );
  }

  String _size(int bytes) =>
      bytes >= 1024 * 1024 ? '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB' : '${(bytes / 1024).ceil()} KB';

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final canRun = context.watch<OrganizationCubit>().state.permissions.can(AppPermission.meetingsRecord);
    return BlocConsumer<AiRunCubit, AiRunState>(
      listener: (context, state) {
        if (state is AiRunSuccess) {
          showSnack(context, 'Analysis saved');
          context.pushReplacement(AppRoutes.aiAnalysis(widget.project.leadId, widget.project.id, state.analysisId));
        }
      },
      builder: (context, run) {
        final busy = run is AiRunInProgress;
        return PopScope(
          canPop: !busy,
          child: Scaffold(
            appBar: AppBar(title: Text('New AI analysis · ${widget.project.name}', overflow: TextOverflow.ellipsis)),
            body: !canRun
                ? const EmptyState(
                    icon: Icons.lock_outline,
                    title: 'Not allowed',
                    message: 'Your role cannot record or analyse meetings.',
                  )
                : ContentWidth(
                    child: ListView(
                      padding: const EdgeInsets.all(16),
                      children: [
                        _ConfigCard(future: _config, onOpenSettings: () async {
                          await context.push(AppRoutes.aiSettings);
                          if (mounted) setState(() => _config = _loadConfig());
                        }),
                        const SizedBox(height: 16),
                        TextField(
                          controller: _title,
                          enabled: !busy,
                          maxLength: 200,
                          decoration: const InputDecoration(
                            labelText: 'Meeting title (optional)',
                            helperText: 'Leave empty to let AI suggest one.',
                          ),
                        ),
                        const SizedBox(height: 12),
                        DropdownButtonFormField<MeetingLanguage>(
                          initialValue: _language,
                          decoration: const InputDecoration(labelText: 'Meeting language'),
                          items: [
                            for (final l in MeetingLanguage.values) DropdownMenuItem(value: l, child: Text(l.label)),
                          ],
                          onChanged: busy ? null : (l) => setState(() => _language = l ?? MeetingLanguage.auto),
                        ),
                        const SizedBox(height: 16),
                        SegmentedButton<AiSourceType>(
                          segments: const [
                            ButtonSegment(value: AiSourceType.audio, label: Text('Audio file'), icon: Icon(Icons.audio_file_outlined)),
                            ButtonSegment(value: AiSourceType.text, label: Text('Paste transcript'), icon: Icon(Icons.notes)),
                          ],
                          selected: {_source},
                          onSelectionChanged: busy ? null : (s) => setState(() => _source = s.first),
                        ),
                        const SizedBox(height: 16),
                        if (_source == AiSourceType.audio)
                          SectionCard(
                            title: 'Recording',
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              if (_audio != null)
                                ListTile(
                                  contentPadding: EdgeInsets.zero,
                                  leading: const Icon(Icons.audio_file),
                                  title: Text(_audio!.fileName, overflow: TextOverflow.ellipsis),
                                  subtitle: Text('${_size(_audio!.bytes.length)} · ${_audio!.mimeType}'),
                                  trailing: IconButton(
                                    tooltip: 'Remove',
                                    icon: const Icon(Icons.close),
                                    onPressed: busy ? null : () => setState(() => _audio = null),
                                  ),
                                ),
                              OutlinedButton.icon(
                                onPressed: busy || _picking ? null : _pickAudio,
                                icon: _picking
                                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                                    : const Icon(Icons.upload_file),
                                label: Text(_audio == null ? 'Choose audio file' : 'Choose another file'),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                'Supported: ${AiService.supportedAudioExtensions.join(', ')} · up to 100 MB. '
                                'English, Hindi and Hinglish are supported.',
                                style: theme.textTheme.bodySmall,
                              ),
                            ]),
                          )
                        else
                          TextField(
                            controller: _transcript,
                            enabled: !busy,
                            minLines: 8,
                            maxLines: 20,
                            decoration: const InputDecoration(
                              labelText: 'Meeting transcript or notes',
                              alignLabelWithHint: true,
                              border: OutlineInputBorder(),
                            ),
                          ),
                        const SizedBox(height: 20),
                        if (run is AiRunInProgress) ...[
                          const LinearProgressIndicator(),
                          const SizedBox(height: 8),
                          Text(run.progress.label, style: theme.textTheme.bodyMedium),
                          const SizedBox(height: 4),
                          Text('This can take a minute or two for long recordings. Keep this screen open.',
                              style: theme.textTheme.bodySmall),
                        ],
                        if (run is AiRunFailure)
                          Card(
                            color: theme.colorScheme.errorContainer,
                            child: ListTile(
                              leading: Icon(Icons.error_outline, color: theme.colorScheme.onErrorContainer),
                              title: Text(describeError(run.error),
                                  style: TextStyle(color: theme.colorScheme.onErrorContainer)),
                            ),
                          ),
                        const SizedBox(height: 12),
                        FilledButton.icon(
                          onPressed: busy ? null : _run,
                          icon: const Icon(Icons.auto_awesome),
                          label: Text(_source == AiSourceType.audio ? 'Transcribe & analyse' : 'Analyse transcript'),
                        ),
                      ],
                    ),
                  ),
          ),
        );
      },
    );
  }
}

class _ConfigCard extends StatelessWidget {
  const _ConfigCard({required this.future, required this.onOpenSettings});
  final Future<(AiSettings, ActiveAiKey)> future;
  final VoidCallback onOpenSettings;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return FutureBuilder<(AiSettings, ActiveAiKey)>(
      future: future,
      builder: (context, snap) {
        final data = snap.data;
        if (data == null) return const SizedBox(height: 56);
        final (settings, key) = data;
        return Card(
          child: ListTile(
            leading: Icon(key.isConfigured ? Icons.auto_awesome : Icons.key_off_outlined,
                color: key.isConfigured ? theme.colorScheme.primary : theme.colorScheme.error),
            title: Text(key.isConfigured
                ? '${settings.provider.label} · ${key.source.label} (${key.masked})'
                : 'No AI API key configured'),
            subtitle: Text('Transcription: ${settings.transcriptionModel}\nAnalysis: ${settings.analysisModel}'),
            isThreeLine: true,
            trailing: TextButton(onPressed: onOpenSettings, child: const Text('Change')),
          ),
        );
      },
    );
  }
}
