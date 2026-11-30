import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../app_state.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';

class NetworkTab extends StatefulWidget {
  const NetworkTab({super.key, required this.app, required this.server});

  final AppState app;
  final ServerSummary server;

  @override
  State<NetworkTab> createState() => _NetworkTabState();
}

class _NetworkTabState extends State<NetworkTab> {
  List<AllocationEntry> _allocations = const <AllocationEntry>[];
  bool _loading = true;
  String? _error;
  int? _pendingId;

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
      final rows = await api.allocations(widget.server.uuid);
      if (!mounted) return;
      setState(() {
        _allocations = rows;
        _error = null;
      });
    } on ApiException catch (failure) {
      if (!mounted) return;
      setState(() => _error = failure.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _makePrimary(AllocationEntry allocation) async {
    final api = widget.app.api;
    if (api == null || _pendingId != null) return;
    HapticFeedback.selectionClick();
    setState(() => _pendingId = allocation.id);
    try {
      await api.setPrimaryAllocation(widget.server.uuid, allocation.id);
      if (!mounted) return;
      setState(() {
        _allocations = [
          for (final row in _allocations)
            AllocationEntry(
              id: row.id,
              ip: row.ip,
              alias: row.alias,
              port: row.port,
              notes: row.notes,
              isDefault: row.id == allocation.id,
            ),
        ];
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('${allocation.address} is now primary')),
      );
    } on ApiException catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(failure.message)));
    } finally {
      if (mounted) setState(() => _pendingId = null);
    }
  }

  void _copy(String value) {
    Clipboard.setData(ClipboardData(text: value));
    HapticFeedback.selectionClick();
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text('Copied $value')));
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
          const SectionLabel('Allocations'),
          if (_error != null) ...[
            ErrorBanner(message: _error!, onRetry: _load),
            const SizedBox(height: 12),
          ],
          if (_loading && _allocations.isEmpty)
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
          else if (_allocations.isEmpty && _error == null)
            const EmptyState(
              icon: Icons.lan_outlined,
              title: 'No allocations',
              body: 'Your panel account cannot see this server\'s ports.',
            )
          else
            for (final allocation in _allocations) ...[
              PCard(
                padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Flexible(
                                child: Text(
                                  allocation.address,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontFamily: kMono,
                                    fontSize: 14,
                                    fontWeight: FontWeight.w500,
                                    color: Palette.text,
                                  ),
                                ),
                              ),
                              if (allocation.isDefault) ...[
                                const SizedBox(width: 8),
                                const _PrimaryPill(),
                              ],
                            ],
                          ),
                          if (allocation.notes.isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Text(allocation.notes, style: T.small),
                          ],
                        ],
                      ),
                    ),
                    IconButton(
                      tooltip: 'Copy address',
                      onPressed: () => _copy(allocation.address),
                      icon: const Icon(Icons.copy_rounded, size: 17),
                    ),
                    if (!allocation.isDefault)
                      TextButton(
                        onPressed: _pendingId == null
                            ? () => _makePrimary(allocation)
                            : null,
                        style: TextButton.styleFrom(
                          foregroundColor: Palette.accent,
                          padding: const EdgeInsets.symmetric(horizontal: 10),
                          minimumSize: const Size(0, 36),
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        ),
                        child: _pendingId == allocation.id
                            ? const SizedBox(
                                width: 14,
                                height: 14,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              )
                            : const Text(
                                'Make primary',
                                style: TextStyle(fontSize: 12),
                              ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 10),
            ],
        ],
      ),
    );
  }
}

class _PrimaryPill extends StatelessWidget {
  const _PrimaryPill();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
      decoration: BoxDecoration(
        color: Palette.accentSoft,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: Palette.accentBorder),
      ),
      child: const Text(
        'PRIMARY',
        style: TextStyle(
          fontFamily: kMono,
          fontSize: 8.5,
          fontWeight: FontWeight.w600,
          letterSpacing: 0.5,
          color: Palette.accent,
        ),
      ),
    );
  }
}
