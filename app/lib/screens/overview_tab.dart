import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../app_state.dart';
import '../console_socket.dart';
import '../format.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';

class OverviewTab extends StatefulWidget {
  const OverviewTab({
    super.key,
    required this.app,
    required this.socket,
    required this.server,
    this.onOpenTab,
  });

  final AppState app;
  final ConsoleSocket socket;
  final ServerSummary server;
  final ValueChanged<int>? onOpenTab;

  @override
  State<OverviewTab> createState() => _OverviewTabState();
}

class _OverviewTabState extends State<OverviewTab> {
  ServerDetails? _details;
  List<ScheduleEntry> _schedules = const <ScheduleEntry>[];
  final List<double> _cpuHistory = <double>[];
  String? _error;
  bool _loadingDetails = false;
  bool _runningSchedule = false;

  @override
  void initState() {
    super.initState();
    widget.socket.addListener(_onSocket);
    _loadDetails();
  }

  @override
  void dispose() {
    widget.socket.removeListener(_onSocket);
    super.dispose();
  }

  void _onSocket() {
    final live = widget.socket.liveStats;
    if (!mounted || live == null) return;
    setState(() {
      _cpuHistory.add(live.cpuPercent);
      if (_cpuHistory.length > 90) _cpuHistory.removeAt(0);
    });
  }

  Future<void> _loadDetails() async {
    final api = widget.app.api;
    if (api == null) return;
    setState(() => _loadingDetails = true);
    try {
      final details = await api.serverDetails(widget.server.uuid);
      if (!mounted) return;
      setState(() {
        _details = details;
        _error = null;
      });
      try {
        final schedules = await api.schedules(widget.server.uuid);
        if (!mounted) return;
        setState(() => _schedules = schedules);
      } on ApiException {
        // Listing schedules needs its own permission; not fatal here.
      }
    } on ApiException catch (failure) {
      if (!mounted) return;
      setState(() => _error = failure.message);
    } finally {
      if (mounted) setState(() => _loadingDetails = false);
    }
  }

  Future<void> _power(String signal) async {
    final app = widget.app;
    if (app.api == null || app.isPowerPending(widget.server.uuid)) return;

    if (signal != 'start') {
      final confirmed = await _confirmPower(signal);
      if (!confirmed || !mounted) return;
    }

    HapticFeedback.mediumImpact();
    try {
      await app.sendPower(widget.server.uuid, signal);
      if (!mounted) return;
      _toast(app.powerNoticeFor(widget.server.uuid) ?? 'Power action sent');
    } on ApiException catch (failure) {
      if (!mounted) return;
      _toast(failure.message);
    }
  }

  Future<bool> _confirmPower(String signal) async {
    final (title, body, action) = switch (signal) {
      'restart' => (
        'Restart server?',
        'The node stops the server and starts it again straight away. Everyone gets disconnected.',
        'Restart',
      ),
      'stop' => (
        'Stop server?',
        'The node asks the server to shut down gracefully. Use kill if it hangs.',
        'Stop',
      ),
      _ => (
        'Kill server?',
        'The process is killed instantly. Unsaved world data can be lost.',
        'Kill',
      ),
    };

    final result = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(title),
        content: Text(body),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text(
              'Cancel',
              style: TextStyle(color: Palette.textDim),
            ),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(
              action,
              style: const TextStyle(
                color: Palette.danger,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
    return result ?? false;
  }

  Future<void> _runSchedule(ScheduleEntry schedule) async {
    final api = widget.app.api;
    if (api == null || _runningSchedule) return;
    setState(() => _runningSchedule = true);
    try {
      await api.runSchedule(widget.server.uuid, schedule.id);
      if (!mounted) return;
      _toast('Ran "${schedule.name}"');
    } on ApiException catch (failure) {
      if (!mounted) return;
      _toast(failure.message);
    } finally {
      if (mounted) setState(() => _runningSchedule = false);
    }
  }

  void _toast(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), duration: const Duration(seconds: 2)),
    );
  }

  void _copy(String value) {
    Clipboard.setData(ClipboardData(text: value));
    HapticFeedback.selectionClick();
    _toast('Copied $value');
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: Listenable.merge([widget.app, widget.socket]),
      builder: (context, _) {
        final stats =
            widget.socket.liveStats ?? widget.app.statsFor(widget.server.uuid);
        final state =
            widget.socket.serverState ?? widget.app.stateFor(widget.server);
        final running = state == 'running';
        final transitioning = state == 'starting' || state == 'stopping';
        final online = running || transitioning;
        final powerPending = widget.app.isPowerPending(widget.server.uuid);
        final canStart =
            widget.app.api?.can(widget.server.uuid, 'control.start') ?? true;
        final canRestart =
            widget.app.api?.can(widget.server.uuid, 'control.restart') ?? true;
        final canStop =
            widget.app.api?.can(widget.server.uuid, 'control.stop') ?? true;
        final canKill =
            widget.app.api?.can(widget.server.uuid, 'control.kill') ?? true;
        final limited = !(canStart && canRestart && canStop && canKill);

        final address =
            _details?.primaryAddress ??
            widget.server.primaryAddress ??
            (widget.server.description.isEmpty
                ? '—'
                : widget.server.description);
        final sftpAddress = _details?.sftpAddress ?? '—';
        final sftpUser = _details?.sftpUser ?? '—';
        final nodeName = _details?.nodeName ?? widget.server.nodeName;

        return RefreshIndicator(
          color: Palette.accent,
          backgroundColor: Palette.cardHigh,
          onRefresh: () async {
            await widget.app.refreshStats();
            await _loadDetails();
          },
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 6, 16, 40),
            children: [
              if (powerPending) ...[
                _PowerPending(
                  message:
                      widget.app.powerNoticeFor(widget.server.uuid) ??
                      'Waiting for the node…',
                ),
                const SizedBox(height: 12),
              ],
              PCard(
                color: Color.alphaBlend(
                  statusColor(state).withValues(alpha: 0.06),
                  Palette.card,
                ),
                padding: const EdgeInsets.fromLTRB(14, 14, 14, 10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('STATE', style: T.tiny),
                              const SizedBox(height: 5),
                              Row(
                                children: [
                                  StatusDot(status: state),
                                  const SizedBox(width: 8),
                                  Text(
                                    statusLabel(state).toUpperCase(),
                                    style: TextStyle(
                                      fontFamily: kSans,
                                      fontSize: 22,
                                      height: 1,
                                      fontWeight: FontWeight.w600,
                                      letterSpacing: -0.4,
                                      color: statusColor(state),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 5),
                              Text(
                                stats == null
                                    ? 'Waiting for stats…'
                                    : 'Uptime ${formatUptime(stats.uptimeMs)}',
                                style: T.small,
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 12),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            const Text('ADDRESS', style: T.tiny),
                            const SizedBox(height: 5),
                            Text(
                              address,
                              style: const TextStyle(
                                fontFamily: kMono,
                                fontFamilyFallback: kMonoFallback,
                                fontSize: 10.5,
                                color: Palette.textDim,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                    const SizedBox(height: 13),
                    const Divider(height: 1, color: Palette.border),
                    const SizedBox(height: 9),
                    Row(
                      children: [
                        PowerButton(
                          icon: Icons.play_arrow_rounded,
                          label: 'Start',
                          tint: Palette.online,
                          enabled: !powerPending && !online && canStart,
                          busy:
                              powerPending &&
                              widget.app.pendingPowerSignalFor(
                                    widget.server.uuid,
                                  ) ==
                                  'start',
                          onPressed: () => _power('start'),
                        ),
                        const SizedBox(width: 8),
                        PowerButton(
                          icon: Icons.restart_alt_rounded,
                          label: 'Restart',
                          tint: Palette.accent,
                          enabled: !powerPending && running && canRestart,
                          busy:
                              powerPending &&
                              widget.app.pendingPowerSignalFor(
                                    widget.server.uuid,
                                  ) ==
                                  'restart',
                          onPressed: () => _power('restart'),
                        ),
                        const SizedBox(width: 8),
                        PowerButton(
                          icon: Icons.stop_rounded,
                          label: 'Stop',
                          tint: Palette.warn,
                          enabled: !powerPending && running && canStop,
                          busy:
                              powerPending &&
                              widget.app.pendingPowerSignalFor(
                                    widget.server.uuid,
                                  ) ==
                                  'stop',
                          onPressed: () => _power('stop'),
                        ),
                        const SizedBox(width: 8),
                        PowerButton(
                          icon: Icons.power_settings_new_rounded,
                          label: 'Kill',
                          tint: Palette.danger,
                          enabled: !powerPending && online && canKill,
                          busy:
                              powerPending &&
                              widget.app.pendingPowerSignalFor(
                                    widget.server.uuid,
                                  ) ==
                                  'kill',
                          onPressed: () => _power('kill'),
                        ),
                      ],
                    ),
                    if (limited) ...[
                      const SizedBox(height: 8),
                      const Text(
                        'Some controls are disabled by this key\'s permissions.',
                        style: T.tiny,
                      ),
                    ],
                  ],
                ),
              ),
              if (_error != null) ...[
                const SizedBox(height: 14),
                ErrorBanner(message: _error!, onRetry: _loadDetails),
              ],
              const SizedBox(height: 14),
              Row(
                children: [
                  _QuickAction(
                    icon: Icons.terminal_rounded,
                    label: 'Console',
                    onTap: widget.onOpenTab == null
                        ? null
                        : () => widget.onOpenTab!(1),
                  ),
                  const SizedBox(width: 8),
                  _QuickAction(
                    icon: Icons.group_outlined,
                    label: 'Players',
                    onTap: widget.onOpenTab == null
                        ? null
                        : () => widget.onOpenTab!(2),
                  ),
                  const SizedBox(width: 8),
                  _QuickAction(
                    icon: Icons.folder_outlined,
                    label: 'Files',
                    onTap: widget.onOpenTab == null
                        ? null
                        : () => widget.onOpenTab!(3),
                  ),
                  const SizedBox(width: 8),
                  _QuickAction(
                    icon: Icons.inventory_2_outlined,
                    label: 'Backups',
                    onTap: widget.onOpenTab == null
                        ? null
                        : () => widget.onOpenTab!(4),
                  ),
                ],
              ),
              const SizedBox(height: 18),
              SectionLabel(
                'Console',
                trailing: TextButton(
                  onPressed: widget.onOpenTab == null
                      ? null
                      : () => widget.onOpenTab!(1),
                  style: TextButton.styleFrom(
                    foregroundColor: Palette.accent,
                    minimumSize: const Size(0, 30),
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                  child: const Text(
                    'OPEN',
                    style: TextStyle(
                      fontFamily: kMono,
                      fontFamilyFallback: kMonoFallback,
                      fontSize: 9.5,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 1,
                    ),
                  ),
                ),
              ),
              PCard(
                color: Palette.consoleBg,
                padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (widget.socket.lines.isEmpty)
                      Text(
                        widget.socket.error ??
                            (widget.socket.connected
                                ? 'No output yet.'
                                : 'Console offline.'),
                        style: T.console.copyWith(color: Palette.textMuted),
                      )
                    else
                      for (final line
                          in widget.socket.lines.reversed
                              .take(4)
                              .toList()
                              .reversed)
                        Text(
                          line.text,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: T.console.copyWith(
                            color: line.kind == ConsoleKind.error
                                ? Palette.danger
                                : Palette.consoleText,
                          ),
                        ),
                  ],
                ),
              ),
              const SizedBox(height: 18),
              SectionLabel(
                'Players',
                trailing: TextButton(
                  onPressed: widget.onOpenTab == null
                      ? null
                      : () => widget.onOpenTab!(2),
                  style: TextButton.styleFrom(
                    foregroundColor: Palette.accent,
                    minimumSize: const Size(0, 30),
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                  child: const Text(
                    'MANAGE',
                    style: TextStyle(
                      fontFamily: kMono,
                      fontFamilyFallback: kMonoFallback,
                      fontSize: 9.5,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 1,
                    ),
                  ),
                ),
              ),
              PCard(
                child: Row(
                  children: [
                    Text(
                      '${widget.socket.onlinePlayers.length}',
                      style: const TextStyle(
                        fontFamily: kSans,
                        fontSize: 28,
                        height: 1,
                        fontWeight: FontWeight.w600,
                        letterSpacing: -0.8,
                        color: Palette.text,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'ONLINE',
                            style: T.tiny.copyWith(color: Palette.textDim),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            widget.socket.connected
                                ? 'Seen in this console session'
                                : 'Needs a live console',
                            style: T.small,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),
              SectionLabel(
                'Live',
                trailing: _loadingDetails
                    ? const SizedBox(
                        width: 11,
                        height: 11,
                        child: CircularProgressIndicator(strokeWidth: 1.5),
                      )
                    : null,
              ),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: _MetricCard(
                      label: 'CPU',
                      color: Palette.accent,
                      value: '${formatPercent(stats?.cpuPercent ?? 0)}%',
                      child: Sparkline(
                        values: _cpuHistory.isEmpty
                            ? const <double>[0, 0]
                            : List<double>.of(_cpuHistory),
                        height: 38,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _MetricCard(
                      label: 'MEMORY',
                      color: Palette.green,
                      value: formatBytes(stats?.memoryBytes ?? 0),
                      caption: 'of ${formatMiB(stats?.memoryLimitBytes ?? 0)}',
                      ratio: (stats?.memoryLimitBytes ?? 0) > 0
                          ? (stats!.memoryBytes / stats.memoryLimitBytes)
                          : 0,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: _MetricCard(
                      label: 'DISK',
                      color: Palette.warn,
                      value: formatBytes(stats?.diskBytes ?? 0),
                      caption: 'of ${formatMiB(widget.server.diskLimitMb)}',
                      ratio: widget.server.diskLimitMb > 0
                          ? (stats?.diskBytes ?? 0) /
                                (widget.server.diskLimitMb * 1024 * 1024)
                          : 0,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _MetricCard(
                      label: 'NETWORK',
                      color: Palette.accent,
                      value: '↓ ${formatBytes(stats?.rxBytes ?? 0)}',
                      caption: '↑ ${formatBytes(stats?.txBytes ?? 0)}',
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 18),
              const SectionLabel('Connection'),
              PCard(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 6,
                ),
                child: Column(
                  children: [
                    InfoRow(
                      label: 'Address',
                      value: address,
                      onTap: address == '—' ? null : () => _copy(address),
                    ),
                    InfoRow(
                      label: 'SFTP',
                      value: sftpAddress,
                      onTap: sftpAddress == '—'
                          ? null
                          : () => _copy(sftpAddress),
                    ),
                    InfoRow(label: 'SFTP user', value: sftpUser),
                    if (nodeName.isNotEmpty)
                      InfoRow(label: 'Node', value: nodeName, mono: false),
                    InfoRow(
                      label: 'Server ID',
                      value: widget.server.identifier,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
              const Text(
                'SFTP uses your panel account password. The API key only authenticates the panel API.',
                style: T.tiny,
              ),
              if (_schedules.isNotEmpty) ...[
                const SizedBox(height: 18),
                const SectionLabel('Schedules'),
                PCard(
                  padding: const EdgeInsets.fromLTRB(14, 6, 10, 6),
                  child: Column(
                    children: [
                      for (
                        var index = 0;
                        index < _schedules.length;
                        index++
                      ) ...[
                        if (index > 0)
                          const Divider(height: 1, color: Palette.border),
                        _ScheduleRow(
                          schedule: _schedules[index],
                          busy: _runningSchedule,
                          onRun: () => _runSchedule(_schedules[index]),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ],
          ),
        );
      },
    );
  }
}

class _QuickAction extends StatelessWidget {
  const _QuickAction({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: PCard(
        onTap: onTap,
        padding: const EdgeInsets.symmetric(vertical: 11),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 30,
              height: 30,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: Palette.accentSoft,
                borderRadius: BorderRadius.circular(9),
              ),
              child: Icon(icon, size: 16, color: Palette.accent),
            ),
            const SizedBox(height: 7),
            Text(
              label,
              style: T.small.copyWith(fontSize: 11, color: Palette.textDim),
            ),
          ],
        ),
      ),
    );
  }
}

class _MetricCard extends StatelessWidget {
  const _MetricCard({
    required this.label,
    required this.value,
    this.caption,
    this.ratio,
    this.child,
    this.color = Palette.accent,
  });

  final String label;
  final String value;
  final String? caption;
  final double? ratio;
  final Widget? child;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final clamped = ratio == null
        ? null
        : (ratio!.isFinite ? ratio!.clamp(0.0, 1.0).toDouble() : 0.0);

    return PCard(
      padding: const EdgeInsets.all(13),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 5,
                height: 5,
                decoration: BoxDecoration(color: color, shape: BoxShape.circle),
              ),
              const SizedBox(width: 6),
              Text(label, style: T.tiny),
            ],
          ),
          const SizedBox(height: 7),
          Text(
            value,
            style: const TextStyle(
              fontFamily: kSans,
              fontSize: 19,
              height: 1,
              fontWeight: FontWeight.w600,
              letterSpacing: -0.4,
              color: Palette.text,
            ),
          ),
          if (caption != null) ...[
            const SizedBox(height: 4),
            Text(caption!, style: T.small.copyWith(fontSize: 11)),
          ],
          if (child != null) ...[const SizedBox(height: 8), child!],
          if (clamped != null) ...[
            const SizedBox(height: 10),
            ClipRRect(
              borderRadius: BorderRadius.circular(2),
              child: Stack(
                children: [
                  Container(height: 3, color: Palette.border),
                  TweenAnimationBuilder<double>(
                    tween: Tween<double>(begin: 0, end: clamped),
                    duration: const Duration(milliseconds: 480),
                    curve: Curves.easeOutCubic,
                    builder: (context, value, _) => FractionallySizedBox(
                      widthFactor: value,
                      child: Container(height: 3, color: color),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _ScheduleRow extends StatelessWidget {
  const _ScheduleRow({
    required this.schedule,
    required this.busy,
    required this.onRun,
  });

  final ScheduleEntry schedule;
  final bool busy;
  final VoidCallback onRun;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 9),
      child: Row(
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(
              color: schedule.isActive ? Palette.online : Palette.textMuted,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  schedule.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: T.body.copyWith(fontSize: 13.5),
                ),
                const SizedBox(height: 2),
                Text(
                  schedule.cron,
                  style: const TextStyle(
                    fontFamily: kMono,
                    fontSize: 10.5,
                    color: Palette.textMuted,
                  ),
                ),
              ],
            ),
          ),
          TextButton(
            onPressed: busy ? null : onRun,
            style: TextButton.styleFrom(
              minimumSize: Size.zero,
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            ),
            child: const Text(
              'Run',
              style: TextStyle(
                fontFamily: kSans,
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
                color: Palette.accent,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _PowerPending extends StatelessWidget {
  const _PowerPending({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 11, 12, 11),
      decoration: BoxDecoration(
        color: Palette.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: Palette.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const SizedBox(
                width: 13,
                height: 13,
                child: CircularProgressIndicator(strokeWidth: 2),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  message,
                  style: T.small.copyWith(color: Palette.textDim),
                ),
              ),
            ],
          ),
          const SizedBox(height: 9),
          ClipRRect(
            borderRadius: BorderRadius.circular(2),
            child: const LinearProgressIndicator(
              minHeight: 2,
              backgroundColor: Palette.border,
            ),
          ),
        ],
      ),
    );
  }
}
