import 'package:flutter/material.dart';

import '../api.dart';
import '../app_state.dart';
import '../format.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';

class ActivityTab extends StatefulWidget {
  const ActivityTab({super.key, required this.app, required this.server});

  final AppState app;
  final ServerSummary server;

  @override
  State<ActivityTab> createState() => _ActivityTabState();
}

class _ActivityTabState extends State<ActivityTab> {
  List<ActivityEntry> _entries = const <ActivityEntry>[];
  bool _loading = true;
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
      final rows = await api.activity(widget.server.uuid);
      if (!mounted) return;
      setState(() {
        _entries = rows;
        _error = null;
      });
    } on ApiException catch (failure) {
      if (!mounted) return;
      setState(() => _error = failure.message);
    } finally {
      if (mounted) setState(() => _loading = false);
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
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
        children: [
          const SectionLabel('Activity'),
          if (_error != null) ...[
            ErrorBanner(message: _error!, onRetry: _load),
            const SizedBox(height: 12),
          ],
          if (_loading && _entries.isEmpty)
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
          else if (_entries.isEmpty && _error == null)
            const EmptyState(
              icon: Icons.history_rounded,
              title: 'No activity yet',
              body:
                  'Power actions, file changes and console commands show up here.',
            )
          else
            for (final entry in _entries) ...[
              _ActivityRow(entry: entry),
              const SizedBox(height: 10),
            ],
        ],
      ),
    );
  }
}

class _ActivityRow extends StatelessWidget {
  const _ActivityRow({required this.entry});

  final ActivityEntry entry;

  @override
  Widget build(BuildContext context) {
    final title = _humanize(entry.event);
    final who = entry.actor.isNotEmpty ? entry.actor : entry.ip;

    return PCard(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 7,
            height: 7,
            margin: const EdgeInsets.only(top: 6),
            decoration: const BoxDecoration(
              color: Palette.textMuted,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 11),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: T.cardTitle,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      formatRelative(entry.at),
                      style: const TextStyle(
                        fontFamily: kMono,
                        fontSize: 10,
                        color: Palette.textMuted,
                      ),
                    ),
                  ],
                ),
                if (entry.description.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(
                    entry.description,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: T.bodyDim,
                  ),
                ],
                if (who.isNotEmpty) ...[
                  const SizedBox(height: 5),
                  Text(who, style: T.tiny),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  String _humanize(String event) {
    final cleaned = event
        .replaceAll(RegExp(r'[._:]'), ' ')
        .replaceAll(RegExp(r'\s+'), ' ')
        .trim();
    if (cleaned.isEmpty) return 'Activity';
    return cleaned
        .split(' ')
        .map((word) => word.isEmpty ? word : capitalize(word))
        .join(' ');
  }
}
