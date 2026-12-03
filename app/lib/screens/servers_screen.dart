import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../app_state.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';
import 'server_screen.dart';
import 'settings_screen.dart';

class ServersScreen extends StatefulWidget {
  const ServersScreen({super.key, required this.app});

  final AppState app;

  @override
  State<ServersScreen> createState() => _ServersScreenState();
}

class _ServersScreenState extends State<ServersScreen> {
  String _query = '';
  @override
  void initState() {
    super.initState();
    widget.app.startPolling();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (widget.app.servers.isEmpty && !widget.app.loadingServers) {
        widget.app.refreshServers();
      }
    });
  }

  @override
  void dispose() {
    widget.app.stopPolling();
    super.dispose();
  }

  void _openServer(ServerSummary server) {
    HapticFeedback.selectionClick();
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (context) => ServerScreen(app: widget.app, server: server),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: widget.app,
      builder: (context, _) {
        final app = widget.app;
        final servers = app.servers;
        final online = servers
            .where((server) => app.stateFor(server) == 'running')
            .length;
        final synced = app.lastSynced;
        final syncLabel = synced == null
            ? '—'
            : '${synced.hour.toString().padLeft(2, '0')}:${synced.minute.toString().padLeft(2, '0')}';
        final query = _query.trim().toLowerCase();
        final filtered = query.isEmpty
            ? servers
            : servers.where((server) {
                return server.name.toLowerCase().contains(query) ||
                    server.identifier.toLowerCase().contains(query) ||
                    server.nodeName.toLowerCase().contains(query) ||
                    (server.primaryAddress ?? '').toLowerCase().contains(query);
              }).toList();

        return Scaffold(
          body: RefreshIndicator(
            color: Palette.accent,
            backgroundColor: Palette.cardHigh,
            onRefresh: app.refreshServers,
            child: CustomScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              slivers: [
                SliverAppBar.large(
                  title: const Text('Servers'),
                  backgroundColor: Palette.bg,
                  surfaceTintColor: Colors.transparent,
                  scrolledUnderElevation: 0,
                  actions: [
                    IconButton(
                      tooltip: 'Settings',
                      onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (context) => SettingsScreen(app: app),
                        ),
                      ),
                      icon: const Icon(Icons.settings_outlined, size: 20),
                    ),
                    const SizedBox(width: 4),
                  ],
                ),
                SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                    child: PCard(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 14,
                      ),
                      child: Row(
                        children: [
                          _SummaryMetric(
                            label: 'SERVERS',
                            value: '${servers.length}',
                          ),
                          _SummaryDivider(),
                          _SummaryMetric(label: 'ONLINE', value: '$online'),
                          _SummaryDivider(),
                          _SummaryMetric(label: 'SYNCED', value: syncLabel),
                        ],
                      ),
                    ),
                  ),
                ),
                SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
                    child: SearchBar(
                      hintText: 'Search servers',
                      leading: const Icon(Icons.search_rounded, size: 19),
                      elevation: const WidgetStatePropertyAll(0.0),
                      backgroundColor: const WidgetStatePropertyAll(
                        Palette.card,
                      ),
                      side: const WidgetStatePropertyAll(
                        BorderSide(color: Palette.border),
                      ),
                      shape: WidgetStatePropertyAll(
                        RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      padding: const WidgetStatePropertyAll(
                        EdgeInsets.symmetric(horizontal: 14),
                      ),
                      textStyle: const WidgetStatePropertyAll(
                        TextStyle(
                          fontFamily: kSans,
                          fontSize: 14,
                          color: Palette.text,
                        ),
                      ),
                      onChanged: (value) => setState(() => _query = value),
                    ),
                  ),
                ),
                if (app.serversError != null)
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
                      child: ErrorBanner(
                        message: app.serversError!,
                        onRetry: app.refreshServers,
                      ),
                    ),
                  ),
                if (app.loadingServers && servers.isEmpty)
                  SliverPadding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 0),
                    sliver: SliverToBoxAdapter(
                      child: Column(
                        children: [
                          for (var index = 0; index < 3; index++) ...[
                            const _ServerSkeleton(),
                            const SizedBox(height: 10),
                          ],
                        ],
                      ),
                    ),
                  )
                else if (servers.isEmpty && app.serversError == null)
                  const SliverFillRemaining(
                    hasScrollBody: false,
                    child: EmptyState(
                      icon: Icons.dns_outlined,
                      title: 'No servers on this account',
                      body:
                          'This API key can only see servers the panel account owns.',
                    ),
                  )
                else if (filtered.isEmpty)
                  const SliverFillRemaining(
                    hasScrollBody: false,
                    child: EmptyState(
                      icon: Icons.search_off_rounded,
                      title: 'No servers match',
                      body: 'Try a name, port or node.',
                    ),
                  )
                else
                  SliverPadding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 40),
                    sliver: SliverList.builder(
                      itemCount: filtered.length,
                      itemBuilder: (context, index) {
                        final server = filtered[index];
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: _ServerCard(
                            server: server,
                            stats: app.statsFor(server.uuid),
                            status: app.stateFor(server),
                            history: app.cpuHistoryFor(server.uuid),
                            onTap: () => _openServer(server),
                          ),
                        );
                      },
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _ServerSkeleton extends StatelessWidget {
  const _ServerSkeleton();

  @override
  Widget build(BuildContext context) {
    return PCard(
      padding: const EdgeInsets.fromLTRB(14, 13, 14, 13),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: const [
              Skeleton(width: 9, height: 9, radius: 5),
              SizedBox(width: 10),
              Skeleton(width: 130, height: 15),
              Spacer(),
              Skeleton(width: 36, height: 9),
            ],
          ),
          const SizedBox(height: 10),
          const Skeleton(width: 170, height: 10),
          const SizedBox(height: 14),
          const Skeleton(height: 4),
          const SizedBox(height: 9),
          const Skeleton(height: 4),
        ],
      ),
    );
  }
}

class _SummaryMetric extends StatelessWidget {
  const _SummaryMetric({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        children: [
          Text(
            label,
            style: const TextStyle(
              fontFamily: kMono,
              fontFamilyFallback: kMonoFallback,
              fontSize: 9,
              fontWeight: FontWeight.w600,
              letterSpacing: 1,
              color: Palette.textMuted,
            ),
          ),
          const SizedBox(height: 5),
          Text(
            value,
            style: const TextStyle(
              fontFamily: kSans,
              fontSize: 20,
              height: 1,
              fontWeight: FontWeight.w600,
              letterSpacing: -0.4,
              color: Palette.text,
            ),
          ),
        ],
      ),
    );
  }
}

class _SummaryDivider extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      width: 1,
      height: 26,
      margin: const EdgeInsets.symmetric(horizontal: 6),
      color: Palette.border,
    );
  }
}

class _ServerCard extends StatelessWidget {
  const _ServerCard({
    required this.server,
    required this.stats,
    required this.status,
    required this.history,
    required this.onTap,
  });

  final ServerSummary server;
  final ResourceStats? stats;
  final String status;
  final List<double> history;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final subtitle = [
      if (server.primaryAddress != null && server.primaryAddress!.isNotEmpty)
        server.primaryAddress!,
      if (server.nodeName.isNotEmpty) server.nodeName,
    ].join('  ·  ');

    return PCard(
      onTap: onTap,
      color: Color.alphaBlend(
        statusColor(status).withValues(alpha: 0.04),
        Palette.card,
      ),
      padding: const EdgeInsets.fromLTRB(14, 13, 14, 13),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              StatusDot(status: status),
              const SizedBox(width: 9),
              Expanded(
                child: Text(
                  server.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: T.cardTitle,
                ),
              ),
              const SizedBox(width: 8),
              if (history.length > 2) ...[
                SizedBox(
                  width: 52,
                  height: 20,
                  child: Sparkline(
                    values: history,
                    height: 20,
                    color: statusColor(status).withValues(alpha: 0.85),
                  ),
                ),
                const SizedBox(width: 8),
              ],
              StatusPill(status: status, compact: true),
            ],
          ),
          if (subtitle.isNotEmpty) ...[
            const SizedBox(height: 4),
            Padding(
              padding: const EdgeInsets.only(left: 16),
              child: Text(
                subtitle,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontFamily: kMono,
                  fontSize: 11,
                  color: Palette.textMuted,
                ),
              ),
            ),
          ],
          const SizedBox(height: 13),
          ServerLimits(server: server, stats: stats),
        ],
      ),
    );
  }
}
