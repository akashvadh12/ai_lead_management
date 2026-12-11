import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../app/theme/app_palette.dart';
import '../../../../core/utils/firestore_utils.dart';
import '../../../../shared/widgets/ai_stage_stepper.dart';
import '../../../../shared/widgets/common.dart';
import '../../data/plan_repository.dart';

/// Live progress of a plan being written section by section. The plan below
/// fills in as each section lands (the screen re-fetches on every change);
/// this card shows the Draft badge, the section checklist and a retry for
/// failed sections. Shows nothing for finished or older plans.
class PlanProgressCard extends StatefulWidget {
  const PlanProgressCard({super.key, required this.orgId, required this.projectId, required this.planId});

  final String orgId;
  final String projectId;
  final String planId;

  @override
  State<PlanProgressCard> createState() => _PlanProgressCardState();
}

class _PlanProgressCardState extends State<PlanProgressCard> {
  Map<String, dynamic>? _job;
  Map<String, dynamic>? _aiStage;
  Timer? _timer;
  Timer? _ticker;
  bool _retrying = false;
  int _marker = -1;

  @override
  void initState() {
    super.initState();
    _load();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      final queued = ((_job?['queued'] as num?) ?? 0) > 0;
      if (mounted && queued) setState(() {});
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _ticker?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    _timer?.cancel();
    try {
      final data = await context.read<PlanRepository>().getProgress(widget.orgId, widget.projectId, widget.planId);
      if (!mounted) return;
      final job = data['job'] is Map ? Map<String, dynamic>.from(data['job'] as Map) : null;
      final aiStage = data['aiStage'] is Map ? Map<String, dynamic>.from(data['aiStage'] as Map) : null;
      setState(() {
        _job = job;
        _aiStage = aiStage;
      });
      if (job == null && aiStage?['active'] != true) return;
      final active = job?['active'] == true || aiStage?['active'] == true;
      final marker = ((job?['done'] as num?)?.toInt() ?? 0) * 10 + (active ? 0 : 1);
      if (_marker != -1 && marker != _marker) SqlSyncBus.instance.notify('plans');
      _marker = marker;
      if (active) _timer = Timer(const Duration(seconds: 3), _load);
    } catch (_) {
      if (mounted && _job?['active'] == true) _timer = Timer(const Duration(seconds: 5), _load);
    }
  }

  Future<void> _retry() async {
    setState(() => _retrying = true);
    try {
      await context.read<PlanRepository>().retryProgress(widget.orgId, widget.projectId, widget.planId);
      await _load();
    } catch (e) {
      if (mounted) showSnack(context, 'Retry failed: $e', isError: true);
    } finally {
      if (mounted) setState(() => _retrying = false);
    }
  }

  static String _countdown(Object? iso) {
    final at = iso is String ? DateTime.tryParse(iso) : null;
    if (at == null) return 'soon';
    final s = at.difference(DateTime.now()).inSeconds.clamp(0, 86400);
    return '${s ~/ 60}:${(s % 60).toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    final job = _job;
    final aiStage = _aiStage;
    if (job == null || job['status'] == 'completed') {
      if (aiStage == null || aiStage['active'] != true) return const SizedBox.shrink();
      return Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: AiStageStepper(stage: aiStage),
      );
    }
    final theme = Theme.of(context);
    final total = (job['total'] as num?)?.toInt() ?? 1;
    final done = (job['done'] as num?)?.toInt() ?? 0;
    final failed = job['status'] == 'failed';
    final quota = job['quota'] == true;
    final queued = job['active'] == true && ((job['queued'] as num?) ?? 0) > 0;
    final sections = (job['sections'] as List? ?? const []).whereType<Map>().toList();
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: SectionCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (aiStage != null) ...[
              AiStageStepper(stage: aiStage),
              const SizedBox(height: 12),
            ],
            Row(children: [
              Expanded(child: Text('Writing the plan section by section', style: theme.textTheme.titleSmall)),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: (failed ? AppPalette.coral : AppPalette.gold).withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  failed ? (quota ? 'AI quota reached' : 'Needs retry') : (queued ? 'Queued · AI limit' : 'Draft'),
                  style: theme.textTheme.labelSmall?.copyWith(color: failed ? AppPalette.coral : AppPalette.gold),
                ),
              ),
            ]),
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: const BorderRadius.all(Radius.circular(4)),
              child: LinearProgressIndicator(
                value: (done / total).clamp(0.05, 1.0).toDouble(),
                color: failed ? AppPalette.coral : (queued ? AppPalette.gold : AppPalette.brand),
              ),
            ),
            const SizedBox(height: 6),
            Text('${job['label'] ?? ''} · $done/$total sections', style: theme.textTheme.bodySmall),
            const SizedBox(height: 10),
            Wrap(spacing: 6, runSpacing: 6, children: [
              for (final s in sections)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: switch (s['status']) {
                      'done' => AppPalette.green.withValues(alpha: 0.14),
                      'failed' => AppPalette.coral.withValues(alpha: 0.14),
                      'queued' => AppPalette.gold.withValues(alpha: 0.2),
                      'running' => AppPalette.sky.withValues(alpha: 0.14),
                      _ => AppPalette.muted.withValues(alpha: 0.14),
                    },
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    '${s['label']}${s['status'] == 'queued' ? ' · Queued · retrying in ${_countdown(s['nextAttemptAt'])}' : ''}',
                    style: theme.textTheme.labelSmall,
                  ),
                ),
            ]),
            if (queued) ...[
              const SizedBox(height: 12),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppPalette.gold.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text('AI limit reached — sections are queued and will continue automatically',
                    style: theme.textTheme.bodySmall?.copyWith(color: AppPalette.gold)),
              ),
              const SizedBox(height: 8),
              AppButton.primary(
                onPressed: _retrying ? null : _retry,
                icon: Icons.refresh_rounded,
                label: _retrying ? 'Retrying…' : 'Retry now',
              ),
            ],
            if (failed) ...[
              const SizedBox(height: 12),
              Text('${job['error'] ?? ''}', style: theme.textTheme.bodySmall?.copyWith(color: AppPalette.coral)),
              const SizedBox(height: 8),
              AppButton.primary(
                onPressed: _retrying ? null : _retry,
                icon: Icons.refresh_rounded,
                label: _retrying ? 'Retrying…' : 'Retry failed sections',
              ),
            ],
          ],
        ),
      ),
    );
  }
}
