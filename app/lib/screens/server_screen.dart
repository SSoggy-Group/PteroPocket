import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../app_state.dart';
import '../console_socket.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';
import 'activity_tab.dart';
import 'backups_tab.dart';
import 'console_tab.dart';
import 'files_tab.dart';
import 'network_tab.dart';
import 'overview_tab.dart';
import 'players_tab.dart';
import 'startup_tab.dart';

class ServerScreen extends StatefulWidget {
  const ServerScreen({super.key, required this.app, required this.server});

  final AppState app;
  final ServerSummary server;

  @override
  State<ServerScreen> createState() => _ServerScreenState();
}

class _ServerScreenState extends State<ServerScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  late final ConsoleSocket _socket;
  late String _name;
  late String _description;

  @override
  void initState() {
    super.initState();
    _name = widget.server.name;
    _description = widget.server.description;
    _tabs = TabController(length: 8, vsync: this);
    _socket = ConsoleSocket(
      api: widget.app.api!,
      serverUuid: widget.server.uuid,
    );
    _socket.connect();
    widget.app.refreshStats();
  }

  @override
  void dispose() {
    _tabs.dispose();
    _socket.dispose();
    super.dispose();
  }

  Future<void> _rename() async {
    final api = widget.app.api;
    if (api == null) return;
    final result = await showDialog<(String, String)>(
      context: context,
      builder: (context) =>
          _RenameDialog(name: _name, description: _description),
    );
    if (result == null || !mounted) return;
    final (name, description) = result;
    try {
      await api.renameServer(
        widget.server.uuid,
        name: name,
        description: description,
      );
      if (!mounted) return;
      setState(() {
        _name = name;
        _description = description;
      });
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Server details updated')));
      widget.app.refreshServers();
    } on ApiException catch (failure) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(failure.message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            _TopBar(
              app: widget.app,
              socket: _socket,
              server: widget.server,
              name: _name,
              onRename: _rename,
            ),
            _TabStrip(controller: _tabs),
            const SizedBox(height: 8),
            Expanded(
              child: TabBarView(
                controller: _tabs,
                children: [
                  OverviewTab(
                    app: widget.app,
                    socket: _socket,
                    server: widget.server,
                    onOpenTab: (index) => _tabs.animateTo(index),
                  ),
                  ConsoleTab(
                    app: widget.app,
                    socket: _socket,
                    server: widget.server,
                  ),
                  PlayersTab(
                    app: widget.app,
                    server: widget.server,
                    socket: _socket,
                  ),
                  FilesTab(app: widget.app, server: widget.server),
                  BackupsTab(app: widget.app, server: widget.server),
                  NetworkTab(app: widget.app, server: widget.server),
                  StartupTab(app: widget.app, server: widget.server),
                  ActivityTab(app: widget.app, server: widget.server),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _TopBar extends StatelessWidget {
  const _TopBar({
    required this.app,
    required this.socket,
    required this.server,
    required this.name,
    required this.onRename,
  });

  final AppState app;
  final ConsoleSocket socket;
  final ServerSummary server;
  final String name;
  final VoidCallback onRename;

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: Listenable.merge([app, socket]),
      builder: (context, _) {
        final state = socket.serverState ?? app.stateFor(server);
        final address = server.primaryAddress;
        final pendingPower = app.pendingPowerUuid == server.uuid;

        return Padding(
          padding: const EdgeInsets.fromLTRB(4, 4, 8, 8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  IconButton(
                    icon: const Icon(Icons.arrow_back_rounded),
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Text(
                          'SERVER',
                          style: TextStyle(
                            fontFamily: kMono,
                            fontFamilyFallback: kMonoFallback,
                            fontSize: 9,
                            fontWeight: FontWeight.w600,
                            letterSpacing: 1.2,
                            color: Palette.textMuted,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontFamily: kSans,
                            fontSize: 23,
                            height: 1.1,
                            fontWeight: FontWeight.w600,
                            letterSpacing: -0.6,
                            color: Palette.text,
                          ),
                        ),
                      ],
                    ),
                  ),
                  PopupMenuButton<String>(
                    icon: const Icon(Icons.more_horiz_rounded, size: 20),
                    color: Palette.cardHigh,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                      side: const BorderSide(color: Palette.border),
                    ),
                    onSelected: (value) {
                      if (value == 'copy') {
                        final target = server.primaryAddress;
                        if (target == null) return;
                        Clipboard.setData(ClipboardData(text: target));
                        HapticFeedback.selectionClick();
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Copied $target')),
                        );
                      } else if (value == 'reconnect') {
                        socket.reconnect();
                      } else if (value == 'reload') {
                        app.refreshStats();
                      } else if (value == 'rename') {
                        onRename();
                      }
                    },
                    itemBuilder: (context) => [
                      if (server.primaryAddress != null)
                        const PopupMenuItem<String>(
                          value: 'copy',
                          child: Text('Copy address', style: T.bodyDim),
                        ),
                      const PopupMenuItem<String>(
                        value: 'rename',
                        child: Text('Rename server', style: T.bodyDim),
                      ),
                      const PopupMenuItem<String>(
                        value: 'reconnect',
                        child: Text('Reconnect console', style: T.bodyDim),
                      ),
                      const PopupMenuItem<String>(
                        value: 'reload',
                        child: Text('Refresh stats', style: T.bodyDim),
                      ),
                    ],
                  ),
                ],
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 3, 20, 0),
                child: Row(
                  children: [
                    if (pendingPower) ...[
                      const SizedBox(
                        width: 12,
                        height: 12,
                        child: CircularProgressIndicator(strokeWidth: 1.5),
                      ),
                      const SizedBox(width: 7),
                    ],
                    StatusPill(status: state, compact: true),
                    if (address != null && address.isNotEmpty) ...[
                      const SizedBox(width: 8),
                      Container(
                        width: 3,
                        height: 3,
                        decoration: const BoxDecoration(
                          color: Palette.textMuted,
                          shape: BoxShape.circle,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Flexible(
                        child: Text(
                          address,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontFamily: kMono,
                            fontFamilyFallback: kMonoFallback,
                            fontSize: 10,
                            color: Palette.textMuted,
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _TabStrip extends StatelessWidget {
  const _TabStrip({required this.controller});

  final TabController controller;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: Palette.border)),
      ),
      child: TabBar(
        controller: controller,
        isScrollable: true,
        tabAlignment: TabAlignment.start,
        padding: const EdgeInsets.symmetric(horizontal: 8),
        labelPadding: const EdgeInsets.symmetric(horizontal: 12),
        indicator: const UnderlineTabIndicator(
          borderSide: BorderSide(color: Palette.accent, width: 2),
          insets: EdgeInsets.symmetric(horizontal: 12),
        ),
        indicatorSize: TabBarIndicatorSize.tab,
        dividerColor: Colors.transparent,
        splashFactory: NoSplash.splashFactory,
        overlayColor: WidgetStateProperty.all(Colors.transparent),
        labelColor: Palette.text,
        unselectedLabelColor: Palette.textMuted,
        labelStyle: const TextStyle(
          fontFamily: kSans,
          fontSize: 12.5,
          fontWeight: FontWeight.w600,
        ),
        unselectedLabelStyle: const TextStyle(
          fontFamily: kSans,
          fontSize: 12.5,
          fontWeight: FontWeight.w500,
        ),
        tabs: const [
          Tab(height: 37, text: 'Overview'),
          Tab(height: 37, text: 'Console'),
          Tab(height: 37, text: 'Players'),
          Tab(height: 37, text: 'Files'),
          Tab(height: 37, text: 'Backups'),
          Tab(height: 37, text: 'Network'),
          Tab(height: 37, text: 'Startup'),
          Tab(height: 37, text: 'Activity'),
        ],
      ),
    );
  }
}

class _RenameDialog extends StatefulWidget {
  const _RenameDialog({required this.name, required this.description});

  final String name;
  final String description;

  @override
  State<_RenameDialog> createState() => _RenameDialogState();
}

class _RenameDialogState extends State<_RenameDialog> {
  late final TextEditingController _name = TextEditingController(
    text: widget.name,
  );
  late final TextEditingController _description = TextEditingController(
    text: widget.description,
  );
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _description.dispose();
    super.dispose();
  }

  void _submit() {
    final name = _name.text.trim();
    if (name.isEmpty) {
      setState(() => _error = 'Give the server a name.');
      return;
    }
    Navigator.of(context).pop((name, _description.text.trim()));
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Server details'),
      content: SizedBox(
        width: 360,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            AppField(controller: _name, label: 'Name'),
            const SizedBox(height: 14),
            AppField(
              controller: _description,
              label: 'Description',
              hint: 'Optional',
            ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  _error!,
                  style: const TextStyle(color: Palette.danger, fontSize: 12.5),
                ),
              ),
            ],
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          style: TextButton.styleFrom(foregroundColor: Palette.textDim),
          child: const Text('Cancel'),
        ),
        TextButton(
          onPressed: _submit,
          style: TextButton.styleFrom(foregroundColor: Palette.accent),
          child: const Text('Save'),
        ),
      ],
    );
  }
}
