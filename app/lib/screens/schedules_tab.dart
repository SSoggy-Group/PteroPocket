import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../app_state.dart';
import '../format.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';

class SchedulesTab extends StatefulWidget {
  const SchedulesTab({super.key, required this.app, required this.server});

  final AppState app;
  final ServerSummary server;

  @override
  State<SchedulesTab> createState() => _SchedulesTabState();
}

class _SchedulesTabState extends State<SchedulesTab> {
  List<ScheduleEntry> _schedules = const <ScheduleEntry>[];
  bool _loading = true;
  int? _runningId;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final api = widget.app.api;
    if (api == null) return;
    setState(() => _loading = true);
    try {
      final rows = await api.schedules(widget.server.uuid);
      if (!mounted) return;
      setState(() {
        _schedules = rows;
        _error = null;
      });
    } on ApiException catch (failure) {
      if (!mounted) return;
      setState(() => _error = failure.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _run(ScheduleEntry schedule) async {
    final api = widget.app.api;
    if (api == null || _runningId != null) return;
    HapticFeedback.selectionClick();
    setState(() => _runningId = schedule.id);
    try {
      await api.runSchedule(widget.server.uuid, schedule.id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Started "${schedule.name}"'),
          duration: const Duration(seconds: 2),
        ),
      );
      await Future<void>.delayed(const Duration(milliseconds: 1200));
      if (mounted) await _load();
    } on ApiException catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(failure.message)));
    } finally {
      if (mounted) setState(() => _runningId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      color: Palette.accent,
      backgroundColor: Palette.cardHigh,
      onRefresh: _load,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 6, 16, 36),
        children: [
          if (_error != null) ...[
            ErrorBanner(message: _error!, onRetry: _load),
            const SizedBox(height: 14),
          ],
          if (_loading && _schedules.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 60),
              child: Center(
                child: SizedBox(
                  width: 22,
                  height: 22,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
              ),
            )
          else if (_schedules.isEmpty && _error == null)
            const EmptyState(
              icon: Icons.schedule_outlined,
              title: 'No schedules',
              body:
                  'Create schedules in the panel; they show up here with tasks and next run.',
            )
          else
            for (final schedule in _schedules) ...[
              _ScheduleCard(
                schedule: schedule,
                running: _runningId == schedule.id,
                onRun: _runningId == null ? () => _run(schedule) : null,
              ),
              const SizedBox(height: 10),
            ],
        ],
      ),
    );
  }
}

class _ScheduleCard extends StatelessWidget {
  const _ScheduleCard({
    required this.schedule,
    required this.running,
    required this.onRun,
  });

  final ScheduleEntry schedule;
  final bool running;
  final VoidCallback? onRun;

  @override
  Widget build(BuildContext context) {
    final active = schedule.isActive;
    final color = schedule.isProcessing || running
        ? Palette.accent
        : active
        ? Palette.green
        : Palette.textMuted;

    return PCard(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                width: 8,
                height: 8,
                decoration: BoxDecoration(color: color, shape: BoxShape.circle),
              ),
              const SizedBox(width: 9),
              Expanded(
                child: Text(
                  schedule.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: T.cardTitle,
                ),
              ),
              const SizedBox(width: 8),
              if (running)
                const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              else
                IconButton(
                  visualDensity: VisualDensity.compact,
                  tooltip: 'Run now',
                  onPressed: onRun,
                  icon: const Icon(Icons.play_arrow_rounded, size: 20),
                ),
            ],
          ),
          const SizedBox(height: 4),
          Row(
            children: [
              Text(
                schedule.cron,
                style: const TextStyle(
                  fontFamily: kMono,
                  fontFamilyFallback: kMonoFallback,
                  fontSize: 10.5,
                  color: Palette.textDim,
                ),
              ),
              const SizedBox(width: 10),
              Text(
                active ? 'ACTIVE' : 'PAUSED',
                style: TextStyle(
                  fontFamily: kMono,
                  fontFamilyFallback: kMonoFallback,
                  fontSize: 8.5,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 0.8,
                  color: color,
                ),
              ),
              const Spacer(),
              Text(
                schedule.nextRunAt == null
                    ? 'no next run'
                    : 'next ${formatRelative(schedule.nextRunAt)}',
                style: T.tiny,
              ),
            ],
          ),
          if (schedule.tasks.isNotEmpty) ...[
            const SizedBox(height: 10),
            const Divider(height: 1, color: Palette.border),
            const SizedBox(height: 4),
            for (final task in schedule.tasks) _TaskRow(task: task),
          ],
          if (schedule.lastRunAt != null || schedule.onlyWhenOnline) ...[
            const SizedBox(height: 6),
            Row(
              children: [
                if (schedule.lastRunAt != null)
                  Text(
                    'Last run ${formatRelative(schedule.lastRunAt)}',
                    style: T.tiny,
                  ),
                const Spacer(),
                if (schedule.onlyWhenOnline)
                  Text(
                    'ONLINE ONLY',
                    style: T.tiny.copyWith(
                      color: Palette.accent,
                      letterSpacing: 0.8,
                    ),
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _TaskRow extends StatelessWidget {
  const _TaskRow({required this.task});

  final ScheduleTask task;

  @override
  Widget build(BuildContext context) {
    final icon = switch (task.action) {
      'command' => Icons.terminal_rounded,
      'power' => Icons.power_settings_new_rounded,
      'backup' => Icons.inventory_2_outlined,
      'delete_files' => Icons.delete_sweep_outlined,
      _ => Icons.bolt_rounded,
    };
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        children: [
          Icon(icon, size: 14, color: Palette.textMuted),
          const SizedBox(width: 8),
          Text(
            task.action.replaceAll('_', ' '),
            style: T.tiny.copyWith(color: Palette.textDim),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              task.payload.isEmpty ? '—' : task.payload,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontFamily: kMono,
                fontFamilyFallback: kMonoFallback,
                fontSize: 10.5,
                color: Palette.textMuted,
              ),
            ),
          ),
          const SizedBox(width: 8),
          Text(
            'T+${task.timeOffset}s',
            style: const TextStyle(
              fontFamily: kMono,
              fontFamilyFallback: kMonoFallback,
              fontSize: 9,
              color: Palette.textMuted,
            ),
          ),
        ],
      ),
    );
  }
}
