import 'dart:async';

import 'package:audio_waveforms/audio_waveforms.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../app/theme/app_palette.dart';
import '../../../../shared/widgets/common.dart';
import '../../data/meeting_audio_store.dart';
import '../../data/meeting_storage_service.dart';
import 'meeting_ui.dart';

/// Plays the recording kept on this device (or downloads it from Firebase
/// Storage if synced from another device): waveform you can tap or drag to
/// seek, play/pause, elapsed time, and a rename button.
class MeetingAudioPlayer extends StatefulWidget {
  const MeetingAudioPlayer({
    super.key,
    required this.orgId,
    required this.meetingId,
    required this.defaultName,
    this.audioStoragePath,
    this.audioFileName,
    this.durationSeconds = 0,
    this.startAt,
  });
  final String orgId;
  final String meetingId;
  final String defaultName;
  final String? audioStoragePath;
  final String? audioFileName;
  final int durationSeconds;

  /// When set, playback starts from here as soon as the audio is ready.
  final Duration? startAt;

  @override
  State<MeetingAudioPlayer> createState() => _MeetingAudioPlayerState();
}

class _MeetingAudioPlayerState extends State<MeetingAudioPlayer> {
  final _player = PlayerController();
  final _elapsed = ValueNotifier<Duration>(Duration.zero);
  SavedAudio? _info;
  var _loading = true;
  var _failed = false;
  var _playing = false;
  final _subs = <StreamSubscription<dynamic>>[];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final store = context.read<MeetingAudioStore>();
    MeetingStorageService? storage;
    try {
      storage = context.read<MeetingStorageService>();
    } catch (_) {}
    var info = await store.infoFor(widget.meetingId);
    if (info == null && widget.audioStoragePath != null && widget.audioStoragePath!.isNotEmpty && storage != null) {
      try {
        info = await storage.downloadToLocal(
          orgId: widget.orgId,
          meetingId: widget.meetingId,
          storagePath: widget.audioStoragePath!,
          audioStore: store,
          fileName: widget.audioFileName,
          durationSeconds: widget.durationSeconds,
        );
      } catch (_) {}
    }
    if (!mounted) return;
    if (info == null) {
      setState(() {
        _loading = false;
        _info = null;
      });
      return;
    }
    try {
      await _player.preparePlayer(path: info.path, shouldExtractWaveform: true, noOfSamplesPerSecond: 20);
      _player.setFinishMode(finishMode: FinishMode.pause);
      _subs
        ..add(_player.onPlayerStateChanged.listen((s) {
          if (mounted) setState(() => _playing = s == PlayerState.playing);
        }))
        ..add(_player.onCurrentDurationChanged.listen((ms) {
          if (mounted) _elapsed.value = Duration(milliseconds: ms);
        }))
        ..add(_player.onCompletion.listen((_) {
          if (mounted) _elapsed.value = Duration.zero;
        }));
      final startAt = widget.startAt;
      if (startAt != null) {
        await _player.seekTo(startAt.inMilliseconds);
        await _player.startPlayer();
      }
    } catch (_) {
      _failed = true;
    }
    if (mounted) {
      setState(() {
        _info = info;
        _loading = false;
      });
    }
  }

  @override
  void dispose() {
    for (final s in _subs) {
      s.cancel();
    }
    _elapsed.dispose();
    _player.dispose();
    super.dispose();
  }

  Future<void> _toggle() async {
    if (_playing) {
      await _player.pausePlayer();
    } else {
      await _player.startPlayer();
    }
  }

  Future<void> _rename() async {
    final info = _info;
    if (info == null) return;
    final controller = TextEditingController(text: info.name.isEmpty ? widget.defaultName : info.name);
    final store = context.read<MeetingAudioStore>();
    final name = await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Rename audio'),
        content: TextField(
          controller: controller,
          autofocus: true,
          textCapitalization: TextCapitalization.sentences,
          decoration: const InputDecoration(labelText: 'Audio name'),
          onSubmitted: (v) => Navigator.of(dialogContext).pop(v),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.of(dialogContext).pop(controller.text), child: const Text('Save')),
        ],
      ),
    );
    controller.dispose();
    if (name == null || name.trim().isEmpty) return;
    await store.rename(widget.meetingId, name);
    final updated = await store.infoFor(widget.meetingId);
    if (mounted) setState(() => _info = updated);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final info = _info;
    if (_loading) {
      return const Card(child: Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator())));
    }
    if (info == null) {
      return Card(
        child: ListTile(
          leading: const IconBadge(icon: Icons.mic_off_outlined, color: AppPalette.muted, size: 36),
          title: const Text('Audio not on this device'),
          subtitle: Text(
            'It was recorded on another device or deleted, so it cannot be played or transcribed here.',
            style: theme.textTheme.bodySmall,
          ),
        ),
      );
    }
    final total = Duration(milliseconds: _player.maxDuration > 0 ? _player.maxDuration : info.durationSeconds * 1000);
    final name = info.name.isEmpty ? widget.defaultName : info.name;
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 8, 16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(
              child: Text(name, style: theme.textTheme.titleSmall, maxLines: 1, overflow: TextOverflow.ellipsis),
            ),
            IconButton(
              key: const Key('rename-audio'),
              tooltip: 'Rename audio',
              icon: const Icon(Icons.edit_outlined, size: 20),
              onPressed: _rename,
            ),
          ]),
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: Row(children: [
              IconButton.filled(
                key: const Key('play-audio'),
                onPressed: _failed ? null : _toggle,
                icon: Icon(_playing ? Icons.pause_rounded : Icons.play_arrow_rounded),
                style: IconButton.styleFrom(
                  backgroundColor: theme.colorScheme.primary,
                  foregroundColor: theme.colorScheme.onPrimary,
                  minimumSize: const Size(44, 44),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _failed
                    ? Text('This audio could not be loaded.', style: theme.textTheme.bodySmall)
                    : RepaintBoundary(
                        child: LayoutBuilder(
                          builder: (context, box) => AudioFileWaveforms(
                            size: Size(box.maxWidth, 56),
                            playerController: _player,
                            waveformType: WaveformType.fitWidth,
                            playerWaveStyle: const PlayerWaveStyle(
                              fixedWaveColor: AppPalette.lavender,
                              liveWaveColor: AppPalette.brand,
                              seekLineColor: AppPalette.accent,
                              backgroundColor: Colors.transparent,
                              waveThickness: 3,
                              spacing: 5,
                              scaleFactor: 90,
                            ),
                          ),
                        ),
                      ),
              ),
            ]),
          ),
          Padding(
            padding: const EdgeInsets.only(left: 56, right: 8),
            child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              ValueListenableBuilder<Duration>(
                valueListenable: _elapsed,
                builder: (context, elapsed, _) => Text(
                  '${formatDuration(elapsed)} / ${formatDuration(total)}',
                  style: theme.textTheme.bodySmall?.copyWith(fontFeatures: const [FontFeature.tabularFigures()]),
                ),
              ),
              Text('${(info.bytes / (1024 * 1024)).toStringAsFixed(1)} MB', style: theme.textTheme.bodySmall),
            ]),
          ),
        ]),
      ),
    );
  }
}
