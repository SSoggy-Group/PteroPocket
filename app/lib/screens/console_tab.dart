import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../app_state.dart';
import '../console_socket.dart';
import '../models.dart';
import '../storage.dart';
import '../theme.dart';

class ConsoleTab extends StatefulWidget {
  const ConsoleTab({
    super.key,
    required this.app,
    required this.socket,
    required this.server,
  });

  final AppState app;
  final ConsoleSocket socket;
  final ServerSummary server;

  @override
  State<ConsoleTab> createState() => _ConsoleTabState();
}

class _ConsoleTabState extends State<ConsoleTab> {
  final ScrollController _scroll = ScrollController();
  final TextEditingController _input = TextEditingController();
  final TextEditingController _searchController = TextEditingController();
  final FocusNode _focus = FocusNode();

  List<String> _history = const <String>[];
  List<ConsoleLine> _fileLog = const <ConsoleLine>[];
  bool _preferHistory = false;
  bool _loadingFile = false;
  String? _fileError;
  bool _stickToBottom = true;
  bool _showTimestamps = false;
  bool _searching = false;
  String _search = '';
  int _knownLineCount = 0;

  static final RegExp _fileAnsi = RegExp(r'\x1B\[[0-9;?]*[ -/]*[@-~]');

  @override
  void initState() {
    super.initState();
    widget.socket.addListener(_onSocket);
    _scroll.addListener(_onScroll);
    _loadHistory();
    _loadFileLog();
  }

  @override
  void dispose() {
    widget.socket.removeListener(_onSocket);
    _scroll.dispose();
    _input.dispose();
    _searchController.dispose();
    _focus.dispose();
    super.dispose();
  }

  Future<void> _loadFileLog() async {
    final api = widget.app.api;
    if (api == null) return;
    setState(() => _loadingFile = true);
    try {
      final raw = await api.fileContents(
        widget.server.uuid,
        '/logs/latest.log',
      );
      final cleaned = raw
          .replaceAll('\r', '')
          .split('\n')
          .where((line) => line.trim().isNotEmpty)
          .map((line) => line.replaceAll(_fileAnsi, ''))
          .toList();
      final tail = cleaned.length > 400
          ? cleaned.sublist(cleaned.length - 400)
          : cleaned;
      if (!mounted) return;
      setState(() {
        _fileLog = [
          for (var i = 0; i < tail.length; i++)
            ConsoleLine(i, tail[i], ConsoleKind.normal),
        ];
        _fileError = null;
      });
    } on ApiException catch (failure) {
      if (!mounted) return;
      setState(
        () => _fileError = failure.status == 404 ? null : failure.message,
      );
    } finally {
      if (mounted) setState(() => _loadingFile = false);
    }
  }

  Future<void> _loadHistory() async {
    final history = await Store.instance.commandHistory(widget.server.uuid);
    if (!mounted || history.isEmpty) return;
    setState(() => _history = history);
  }

  void _onScroll() {
    if (!_scroll.hasClients) return;
    final atBottom =
        _scroll.position.pixels >= _scroll.position.maxScrollExtent - 48;
    if (atBottom != _stickToBottom) {
      setState(() => _stickToBottom = atBottom);
    }
  }

  void _onSocket() {
    if (!mounted) return;
    setState(() {});
    final count = widget.socket.lines.length;
    if (count != _knownLineCount) {
      _knownLineCount = count;
      if (_stickToBottom) _jumpToBottom();
    }
  }

  void _jumpToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_scroll.hasClients) return;
      _scroll.jumpTo(_scroll.position.maxScrollExtent);
    });
  }

  Future<void> _send() async {
    final command = _input.text.trim();
    if (command.isEmpty) return;
    widget.socket.sendCommand(command);
    _input.clear();
    _stickToBottom = true;
    _jumpToBottom();

    final next = <String>[
      command,
      ..._history.where((entry) => entry != command),
    ].take(32).toList();
    setState(() => _history = next);
    await Store.instance.saveCommandHistory(widget.server.uuid, next);
    _focus.requestFocus();
  }

  Color _lineColor(ConsoleKind kind) {
    switch (kind) {
      case ConsoleKind.error:
        return Palette.danger;
      case ConsoleKind.system:
        return Palette.accent;
      case ConsoleKind.daemon:
        return Palette.violet;
      case ConsoleKind.normal:
        return Palette.consoleText;
    }
  }

  void _showDiagnostics(ConsoleSocket socket) {
    final details = [
      if (socket.error != null) 'Error: ${socket.error}',
      if (socket.diagnostic != null) 'Detail: ${socket.diagnostic}',
      'Node: ${socket.socketHost ?? 'unknown'}',
      'Connected: ${socket.connected}',
      '',
      'Trace:',
      ...socket.trace,
    ].join('\n');

    showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Console diagnostics'),
        content: SelectableText(details, style: T.mono),
        actions: [
          TextButton(
            onPressed: () {
              Clipboard.setData(ClipboardData(text: details));
              Navigator.of(context).pop();
            },
            child: const Text('Copy'),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final socket = widget.socket;
    final live = socket.lines;
    final useHistory = _preferHistory || (live.isEmpty && _fileLog.isNotEmpty);
    final lines = useHistory ? _fileLog : live;
    final visible = _search.isEmpty
        ? lines
        : lines
              .where((line) => line.text.toLowerCase().contains(_search))
              .toList();
    final recent = _history.take(8).toList();

    return AnimatedBuilder(
      animation: socket,
      builder: (context, _) {
        return Padding(
          padding: EdgeInsets.zero,
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 4, 6, 4),
                child: Row(
                  children: [
                    if (useHistory)
                      const Text(
                        'HISTORY',
                        style: TextStyle(
                          fontFamily: kMono,
                          fontFamilyFallback: kMonoFallback,
                          fontSize: 9,
                          fontWeight: FontWeight.w600,
                          letterSpacing: 1,
                          color: Palette.textMuted,
                        ),
                      )
                    else
                      _LiveBadge(connected: socket.connected),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        useHistory
                            ? (_loadingFile
                                  ? 'Loading logs/latest.log…'
                                  : 'logs/latest.log · ${_fileLog.length} lines')
                            : socket.connected
                            ? (socket.error ?? 'Connected to the node')
                            : (socket.error ?? 'Connecting to the node…'),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontFamily: kSans,
                          fontSize: 11.5,
                          color: Palette.textMuted,
                        ),
                      ),
                    ),
                    IconButton(
                      visualDensity: VisualDensity.compact,
                      tooltip: useHistory ? 'Live console' : 'History',
                      onPressed: (_fileLog.isEmpty && !useHistory)
                          ? null
                          : () => setState(
                              () => _preferHistory = !_preferHistory,
                            ),
                      icon: Icon(
                        useHistory ? Icons.bolt_rounded : Icons.history_rounded,
                        size: 17,
                      ),
                    ),
                    if (socket.error != null)
                      IconButton(
                        visualDensity: VisualDensity.compact,
                        tooltip: 'Console details',
                        onPressed: () => _showDiagnostics(socket),
                        icon: const Icon(Icons.info_outline_rounded, size: 17),
                      ),
                    IconButton(
                      visualDensity: VisualDensity.compact,
                      tooltip: 'Reconnect and reload logs',
                      onPressed: () {
                        socket.reconnect();
                        _loadFileLog();
                      },
                      icon: const Icon(Icons.refresh_rounded, size: 17),
                    ),
                    PopupMenuButton<String>(
                      tooltip: 'Console tools',
                      icon: const Icon(Icons.tune_rounded, size: 17),
                      color: Palette.cardHigh,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                        side: const BorderSide(color: Palette.border),
                      ),
                      onSelected: (value) {
                        switch (value) {
                          case 'timestamps':
                            setState(() => _showTimestamps = !_showTimestamps);
                          case 'search':
                            setState(() {
                              _searching = !_searching;
                              if (!_searching) {
                                _searchController.clear();
                                _search = '';
                              }
                            });
                          case 'copy':
                            Clipboard.setData(
                              ClipboardData(
                                text: visible
                                    .map((line) => line.text)
                                    .join('\n'),
                              ),
                            );
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text('Console copied'),
                                duration: Duration(seconds: 2),
                              ),
                            );
                          case 'clear':
                            socket.clear();
                        }
                      },
                      itemBuilder: (context) => [
                        PopupMenuItem<String>(
                          value: 'timestamps',
                          child: Row(
                            children: [
                              Icon(
                                _showTimestamps
                                    ? Icons.check_box_rounded
                                    : Icons.check_box_outline_blank_rounded,
                                size: 16,
                                color: Palette.textDim,
                              ),
                              const SizedBox(width: 9),
                              const Text('Timestamps', style: T.bodyDim),
                            ],
                          ),
                        ),
                        const PopupMenuItem<String>(
                          value: 'search',
                          child: Text('Filter lines', style: T.bodyDim),
                        ),
                        const PopupMenuItem<String>(
                          value: 'copy',
                          child: Text('Copy console', style: T.bodyDim),
                        ),
                        const PopupMenuItem<String>(
                          value: 'clear',
                          child: Text(
                            'Clear',
                            style: TextStyle(
                              color: Palette.danger,
                              fontSize: 13.5,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              if (_searching)
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 0, 12, 7),
                  child: TextField(
                    controller: _searchController,
                    autofocus: true,
                    style: const TextStyle(
                      fontFamily: kMono,
                      fontFamilyFallback: kMonoFallback,
                      fontSize: 12,
                      color: Palette.text,
                    ),
                    cursorColor: Palette.accent,
                    onChanged: (value) =>
                        setState(() => _search = value.toLowerCase()),
                    decoration: InputDecoration(
                      isDense: true,
                      hintText: 'Filter console…',
                      hintStyle: const TextStyle(
                        fontFamily: kMono,
                        fontFamilyFallback: kMonoFallback,
                        fontSize: 11.5,
                        color: Palette.textMuted,
                      ),
                      prefixIcon: const Icon(Icons.search_rounded, size: 16),
                      suffixIcon: _search.isEmpty
                          ? null
                          : IconButton(
                              visualDensity: VisualDensity.compact,
                              onPressed: () {
                                _searchController.clear();
                                setState(() => _search = '');
                              },
                              icon: const Icon(Icons.close_rounded, size: 15),
                            ),
                      filled: true,
                      fillColor: Palette.surface,
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 10,
                      ),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: const BorderSide(color: Palette.border),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: const BorderSide(color: Palette.border),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: const BorderSide(
                          color: Palette.accentBorder,
                        ),
                      ),
                    ),
                  ),
                ),
              const SizedBox(height: 2),
              Expanded(
                child: Stack(
                  children: [
                    Positioned.fill(
                      child: Container(
                        color: Palette.consoleBg,
                        padding: const EdgeInsets.fromLTRB(12, 10, 10, 10),
                        child: visible.isEmpty
                            ? Center(
                                child: Padding(
                                  padding: const EdgeInsets.all(18),
                                  child: Column(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      if (!useHistory &&
                                          !socket.connected &&
                                          socket.error == null) ...[
                                        const SizedBox(
                                          width: 16,
                                          height: 16,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 2,
                                          ),
                                        ),
                                        const SizedBox(height: 10),
                                      ],
                                      Text(
                                        _search.isNotEmpty && lines.isNotEmpty
                                            ? 'NO MATCHES'
                                            : useHistory
                                            ? 'HISTORY'
                                            : socket.connected
                                            ? 'NO OUTPUT YET'
                                            : 'CONSOLE OFFLINE',
                                        style: T.tiny.copyWith(
                                          color: useHistory || socket.connected
                                              ? Palette.textMuted
                                              : Palette.warn,
                                        ),
                                      ),
                                      const SizedBox(height: 7),
                                      Text(
                                        _search.isNotEmpty && lines.isNotEmpty
                                            ? 'No console lines match "$_search".'
                                            : useHistory
                                            ? (_loadingFile
                                                  ? 'Reading logs/latest.log…'
                                                  : (_fileError ??
                                                        'No log file at logs/latest.log for this server.'))
                                            : (socket.error ??
                                                  (socket.connected
                                                      ? 'Start the server to see logs.'
                                                      : 'Waiting for the node…')),
                                        textAlign: TextAlign.center,
                                        style: T.small,
                                      ),
                                      if (socket.error != null ||
                                          _fileError != null) ...[
                                        const SizedBox(height: 12),
                                        TextButton(
                                          onPressed: () {
                                            socket.reconnect();
                                            _loadFileLog();
                                          },
                                          style: TextButton.styleFrom(
                                            foregroundColor: Palette.accent,
                                            minimumSize: const Size(0, 32),
                                            tapTargetSize: MaterialTapTargetSize
                                                .shrinkWrap,
                                          ),
                                          child: const Text(
                                            'RETRY',
                                            style: TextStyle(
                                              fontFamily: kMono,
                                              fontFamilyFallback: kMonoFallback,
                                              fontSize: 10,
                                              fontWeight: FontWeight.w600,
                                              letterSpacing: 1,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                ),
                              )
                            : ListView.builder(
                                controller: _scroll,
                                physics: const ClampingScrollPhysics(),
                                padding: EdgeInsets.zero,
                                itemCount: visible.length,
                                itemBuilder: (context, index) {
                                  final line = visible[index];
                                  final color = _lineColor(line.kind);
                                  return Text.rich(
                                    TextSpan(
                                      children: [
                                        if (_showTimestamps && line.at != null)
                                          TextSpan(
                                            text:
                                                '${line.at!.hour.toString().padLeft(2, '0')}:'
                                                '${line.at!.minute.toString().padLeft(2, '0')}:'
                                                '${line.at!.second.toString().padLeft(2, '0')}  ',
                                            style: T.console.copyWith(
                                              color: Palette.textMuted,
                                            ),
                                          ),
                                        TextSpan(
                                          text: line.text,
                                          style: T.console.copyWith(
                                            color: color,
                                          ),
                                        ),
                                      ],
                                    ),
                                  );
                                },
                              ),
                      ),
                    ),
                    if (!_stickToBottom)
                      Positioned(
                        right: 12,
                        bottom: 12,
                        child: Material(
                          color: Palette.cardHigh,
                          shape: const CircleBorder(
                            side: BorderSide(color: Palette.borderStrong),
                          ),
                          child: InkWell(
                            customBorder: const CircleBorder(),
                            onTap: () {
                              setState(() => _stickToBottom = true);
                              _jumpToBottom();
                            },
                            child: const Padding(
                              padding: EdgeInsets.all(7),
                              child: Icon(
                                Icons.arrow_downward_rounded,
                                size: 16,
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              if (recent.isNotEmpty) ...[
                const SizedBox(height: 8),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  child: SizedBox(
                    height: 30,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: recent.length,
                      separatorBuilder: (context, index) =>
                          const SizedBox(width: 7),
                      itemBuilder: (context, index) {
                        final command = recent[index];
                        return Material(
                          color: Palette.surface,
                          borderRadius: BorderRadius.circular(8),
                          child: InkWell(
                            borderRadius: BorderRadius.circular(8),
                            onTap: () {
                              _input.text = command;
                              _input.selection = TextSelection.collapsed(
                                offset: command.length,
                              );
                              _focus.requestFocus();
                            },
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                              ),
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(color: Palette.border),
                              ),
                              child: Text(
                                command,
                                style: const TextStyle(
                                  fontFamily: kMono,
                                  fontSize: 11.5,
                                  color: Palette.textDim,
                                ),
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 8),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
                child: Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _input,
                        focusNode: _focus,
                        autocorrect: false,
                        enableSuggestions: false,
                        textInputAction: TextInputAction.send,
                        onSubmitted: (_) => _send(),
                        style: const TextStyle(
                          fontFamily: kMono,
                          fontSize: 13,
                          color: Palette.text,
                        ),
                        cursorColor: Palette.accent,
                        decoration: InputDecoration(
                          isDense: true,
                          hintText: 'Type a command…',
                          hintStyle: const TextStyle(
                            fontFamily: kMono,
                            fontSize: 12.5,
                            color: Palette.textMuted,
                          ),
                          filled: true,
                          fillColor: Palette.surface,
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 13,
                            vertical: 12,
                          ),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(6),
                            borderSide: const BorderSide(color: Palette.border),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(6),
                            borderSide: const BorderSide(color: Palette.border),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(6),
                            borderSide: const BorderSide(
                              color: Palette.accentBorder,
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Material(
                      color: Palette.accent,
                      borderRadius: BorderRadius.circular(6),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(6),
                        onTap: _send,
                        child: const SizedBox(
                          width: 42,
                          height: 42,
                          child: Icon(
                            Icons.arrow_upward_rounded,
                            size: 18,
                            color: Palette.onAccent,
                          ),
                        ),
                      ),
                    ),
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

class _LiveBadge extends StatelessWidget {
  const _LiveBadge({required this.connected});

  final bool connected;

  @override
  Widget build(BuildContext context) {
    final color = connected ? Palette.online : Palette.warn;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 5,
          height: 5,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        const SizedBox(width: 6),
        Text(
          connected ? 'LIVE' : 'OFFLINE',
          style: TextStyle(
            fontFamily: kMono,
            fontFamilyFallback: kMonoFallback,
            fontSize: 9,
            fontWeight: FontWeight.w600,
            letterSpacing: 1,
            color: color,
          ),
        ),
      ],
    );
  }
}
