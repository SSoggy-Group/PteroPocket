import 'package:flutter/material.dart';
import 'package:file_selector/file_selector.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../app_state.dart';
import '../format.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';
import 'file_editor_screen.dart';

class FilesTab extends StatefulWidget {
  const FilesTab({super.key, required this.app, required this.server});

  final AppState app;
  final ServerSummary server;

  @override
  State<FilesTab> createState() => _FilesTabState();
}

class _FilesTabState extends State<FilesTab>
    with AutomaticKeepAliveClientMixin {
  String _directory = '/';
  List<FileEntry> _entries = const <FileEntry>[];
  bool _loading = true;
  String? _error;
  String? _busyMessage;

  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  PteroApi? get _api => widget.app.api;

  Future<void> _load() async {
    final api = _api;
    if (api == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final entries = await api.listFiles(widget.server.uuid, _directory);
      if (!mounted) return;
      setState(() => _entries = entries);
    } on ApiException catch (failure) {
      if (!mounted) return;
      setState(() {
        _entries = const <FileEntry>[];
        _error = failure.message;
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _enter(String directory) {
    HapticFeedback.selectionClick();
    setState(() {
      _directory = directory;
      _entries = const <FileEntry>[];
    });
    _load();
  }

  void _toast(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), duration: const Duration(seconds: 2)),
    );
  }

  Future<void> _run(String label, Future<void> Function() action) async {
    setState(() => _busyMessage = label);
    try {
      await action();
      if (!mounted) return;
      _toast('$label done');
      await _load();
    } on ApiException catch (failure) {
      if (!mounted) return;
      _toast(failure.message);
    } finally {
      if (mounted) setState(() => _busyMessage = null);
    }
  }

  Future<void> _upload() async {
    final api = _api;
    if (api == null) return;
    List<XFile> files;
    try {
      files = await openFiles();
    } catch (failure) {
      _toast('Could not open the file picker: $failure');
      return;
    }
    if (files.isEmpty) return;

    var uploaded = 0;
    for (final file in files) {
      if (!mounted) return;
      final bytes = await file.readAsBytes();
      if (bytes.length > 50 * 1024 * 1024) {
        _toast('${file.name} is over the 50 MB upload limit.');
        continue;
      }
      setState(() => _busyMessage = 'Uploading ${file.name}');
      try {
        await api.uploadFile(widget.server.uuid, _directory, file.name, bytes);
        uploaded++;
      } on ApiException catch (failure) {
        if (!mounted) return;
        _toast('${file.name}: ${failure.message}');
      }
    }
    if (!mounted) return;
    setState(() => _busyMessage = null);
    if (uploaded > 0) {
      _toast('Uploaded $uploaded file${uploaded == 1 ? '' : 's'}');
      await _load();
    }
  }

  Future<void> _copyDownload(FileEntry entry) async {
    final api = _api;
    if (api == null) return;
    try {
      final url = await api.fileDownloadUrl(
        widget.server.uuid,
        joinPath(_directory, entry.name),
      );
      if (!mounted) return;
      if (url.isEmpty) {
        _toast('The panel returned no download URL.');
        return;
      }
      Clipboard.setData(ClipboardData(text: url));
      _toast('Download link copied');
    } on ApiException catch (failure) {
      if (!mounted) return;
      _toast(failure.message);
    }
  }

  Future<void> _openFile(FileEntry entry) async {
    final path = joinPath(_directory, entry.name);

    if (!entry.isEditable) {
      await showModalBottomSheet<void>(
        context: context,
        builder: (context) => _FileActions(
          entry: entry,
          onRename: _rename,
          onDelete: _delete,
          onDownload: entry.isFile ? () => _copyDownload(entry) : null,
          onCompress: () => _run(
            'Compressing',
            () => _api!.compressFiles(widget.server.uuid, _directory, [
              entry.name,
            ]),
          ),
          onExtract: entry.isArchive
              ? () => _run(
                  'Extracting',
                  () => _api!.decompressFile(
                    widget.server.uuid,
                    _directory,
                    entry.name,
                  ),
                )
              : null,
          onCopyName: () {
            Clipboard.setData(ClipboardData(text: path));
            _toast('Copied $path');
          },
        ),
      );
      return;
    }

    HapticFeedback.selectionClick();
    final changed = await Navigator.of(context).push<bool>(
      MaterialPageRoute<bool>(
        builder: (context) => FileEditorScreen(
          api: _api!,
          serverUuid: widget.server.uuid,
          path: path,
          name: entry.name,
        ),
      ),
    );
    if (changed == true) await _load();
  }

  Future<void> _rename(FileEntry entry) async {
    final controller = TextEditingController(text: entry.name);
    final next = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Rename'),
        content: TextField(
          controller: controller,
          autofocus: true,
          style: const TextStyle(
            fontFamily: kMono,
            fontSize: 13,
            color: Palette.text,
          ),
          decoration: const InputDecoration(hintText: 'New name'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text(
              'Cancel',
              style: TextStyle(color: Palette.textDim),
            ),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(controller.text.trim()),
            child: const Text(
              'Rename',
              style: TextStyle(color: Palette.accent),
            ),
          ),
        ],
      ),
    );
    controller.dispose();
    if (next == null || next.isEmpty || next == entry.name) return;
    await _run(
      'Renaming',
      () => _api!.renameFile(widget.server.uuid, _directory, entry.name, next),
    );
  }

  Future<void> _delete(FileEntry entry) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('Delete "${entry.name}"?'),
        content: Text(
          entry.isFile
              ? 'The file is removed from the server permanently.'
              : 'The folder and everything inside it is removed permanently.',
        ),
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
            child: const Text(
              'Delete',
              style: TextStyle(
                color: Palette.danger,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    await _run(
      'Deleting',
      () => _api!.deleteFiles(widget.server.uuid, _directory, [entry.name]),
    );
  }

  Future<void> _createFolder() async {
    final controller = TextEditingController();
    final name = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('New folder'),
        content: TextField(
          controller: controller,
          autofocus: true,
          style: const TextStyle(
            fontFamily: kMono,
            fontSize: 13,
            color: Palette.text,
          ),
          decoration: const InputDecoration(hintText: 'Folder name'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text(
              'Cancel',
              style: TextStyle(color: Palette.textDim),
            ),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(controller.text.trim()),
            child: const Text(
              'Create',
              style: TextStyle(color: Palette.accent),
            ),
          ),
        ],
      ),
    );
    controller.dispose();
    if (name == null || name.isEmpty) return;
    await _run(
      'Creating folder',
      () => _api!.createFolder(widget.server.uuid, _directory, name),
    );
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final segments = pathSegments(_directory);

    return RefreshIndicator(
      color: Palette.accent,
      backgroundColor: Palette.cardHigh,
      onRefresh: _load,
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 12, 8),
            child: Row(
              children: [
                Expanded(
                  child: SizedBox(
                    height: 26,
                    child: ListView(
                      scrollDirection: Axis.horizontal,
                      children: [
                        _Crumb(
                          label: 'root',
                          muted: segments.isEmpty,
                          onTap: _directory == '/' ? null : () => _enter('/'),
                        ),
                        for (
                          var index = 0;
                          index < segments.length;
                          index++
                        ) ...[
                          const Padding(
                            padding: EdgeInsets.symmetric(horizontal: 2),
                            child: Icon(
                              Icons.chevron_right_rounded,
                              size: 14,
                              color: Palette.textMuted,
                            ),
                          ),
                          _Crumb(
                            label: segments[index],
                            muted: index == segments.length - 1,
                            onTap: index == segments.length - 1
                                ? null
                                : () => _enter(
                                    '/${segments.sublist(0, index + 1).join('/')}',
                                  ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
                IconButton(
                  visualDensity: VisualDensity.compact,
                  tooltip: 'Upload files',
                  onPressed: _upload,
                  icon: const Icon(Icons.upload_file_rounded, size: 18),
                ),
                IconButton(
                  visualDensity: VisualDensity.compact,
                  tooltip: 'New folder',
                  onPressed: _createFolder,
                  icon: const Icon(Icons.create_new_folder_outlined, size: 18),
                ),
                IconButton(
                  visualDensity: VisualDensity.compact,
                  tooltip: 'Refresh',
                  onPressed: _load,
                  icon: const Icon(Icons.refresh_rounded, size: 18),
                ),
              ],
            ),
          ),
          if (_busyMessage != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
              child: Row(
                children: [
                  const SizedBox(
                    width: 12,
                    height: 12,
                    child: CircularProgressIndicator(strokeWidth: 1.5),
                  ),
                  const SizedBox(width: 9),
                  Text(_busyMessage!, style: T.small),
                ],
              ),
            ),
          Expanded(
            child: _loading
                ? ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 20),
                    children: [
                      for (var index = 0; index < 6; index++) ...[
                        const _FileSkeleton(),
                        const SizedBox(height: 8),
                      ],
                    ],
                  )
                : _error != null
                ? ListView(
                    padding: const EdgeInsets.all(16),
                    children: [ErrorBanner(message: _error!, onRetry: _load)],
                  )
                : _entries.isEmpty
                ? ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    children: const [
                      EmptyState(
                        icon: Icons.folder_open_outlined,
                        title: 'This folder is empty',
                      ),
                    ],
                  )
                : ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 40),
                    itemCount: _entries.length,
                    separatorBuilder: (context, index) =>
                        const SizedBox(height: 7),
                    itemBuilder: (context, index) {
                      final entry = _entries[index];
                      return _FileRow(
                        entry: entry,
                        onTap: () => entry.isFile
                            ? _openFile(entry)
                            : _enter(joinPath(_directory, entry.name)),
                        onLongPress: () => _openFile(entry),
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}

class _FileSkeleton extends StatelessWidget {
  const _FileSkeleton();

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 58,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: Palette.card,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        children: [
          const Skeleton(width: 36, height: 36, radius: 10),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: const [
                Skeleton(width: 150, height: 12),
                SizedBox(height: 7),
                Skeleton(width: 90, height: 9),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Crumb extends StatelessWidget {
  const _Crumb({required this.label, required this.muted, this.onTap});

  final String label;
  final bool muted;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Center(
        child: Text(
          label,
          style: TextStyle(
            fontFamily: kMono,
            fontSize: 11.5,
            color: muted ? Palette.text : Palette.textDim,
            fontWeight: muted ? FontWeight.w500 : FontWeight.w400,
          ),
        ),
      ),
    );
  }
}

class _FileRow extends StatelessWidget {
  const _FileRow({
    required this.entry,
    required this.onTap,
    required this.onLongPress,
  });

  final FileEntry entry;
  final VoidCallback onTap;
  final VoidCallback onLongPress;

  @override
  Widget build(BuildContext context) {
    final tint = entry.isFile ? Palette.accent : Palette.orange;
    final ext = entry.extension.toUpperCase();

    return Material(
      color: Palette.card,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onTap,
        onLongPress: onLongPress,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          child: Row(
            children: [
              Container(
                width: 36,
                height: 36,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: tint.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: entry.isFile
                    ? (ext.isEmpty || ext.length > 4
                          ? Icon(
                              Icons.description_outlined,
                              size: 15,
                              color: tint,
                            )
                          : Text(
                              ext,
                              style: TextStyle(
                                fontFamily: kMono,
                                fontSize: 8.5,
                                fontWeight: FontWeight.w500,
                                color: tint,
                              ),
                            ))
                    : Icon(Icons.folder_rounded, size: 16, color: tint),
              ),
              const SizedBox(width: 11),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      entry.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: T.body.copyWith(fontSize: 13.5),
                    ),
                    const SizedBox(height: 1),
                    Text(
                      entry.isFile
                          ? '${formatBytes(entry.size)} · ${formatRelative(entry.modifiedAt)}'
                          : 'folder',
                      style: const TextStyle(
                        fontFamily: kMono,
                        fontSize: 10.5,
                        color: Palette.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
              const Icon(
                Icons.chevron_right_rounded,
                size: 17,
                color: Palette.textMuted,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _FileActions extends StatelessWidget {
  const _FileActions({
    required this.entry,
    required this.onRename,
    required this.onDelete,
    required this.onCompress,
    required this.onCopyName,
    this.onDownload,
    this.onExtract,
  });

  final FileEntry entry;
  final Future<void> Function(FileEntry) onRename;
  final Future<void> Function(FileEntry) onDelete;
  final VoidCallback onCompress;
  final VoidCallback onCopyName;
  final VoidCallback? onDownload;
  final VoidCallback? onExtract;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              entry.name,
              style: T.cardTitle,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 2),
            Text(
              entry.isFile
                  ? '${formatBytes(entry.size)} · ${formatDate(entry.modifiedAt)}'
                  : 'Folder',
              style: T.small,
            ),
            const SizedBox(height: 18),
            Wrap(
              spacing: 9,
              runSpacing: 9,
              children: [
                GhostButton(
                  label: 'Rename',
                  icon: Icons.drive_file_rename_outline_rounded,
                  onPressed: () {
                    Navigator.of(context).pop();
                    onRename(entry);
                  },
                ),
                GhostButton(
                  label: 'Copy path',
                  icon: Icons.copy_rounded,
                  onPressed: () {
                    Navigator.of(context).pop();
                    onCopyName();
                  },
                ),
                if (onDownload != null)
                  GhostButton(
                    label: 'Copy link',
                    icon: Icons.link_rounded,
                    onPressed: () {
                      Navigator.of(context).pop();
                      onDownload!();
                    },
                  ),
                if (entry.isFile)
                  GhostButton(
                    label: 'Zip',
                    icon: Icons.folder_zip_outlined,
                    onPressed: () {
                      Navigator.of(context).pop();
                      onCompress();
                    },
                  ),
                if (onExtract != null)
                  GhostButton(
                    label: 'Extract',
                    icon: Icons.unarchive_outlined,
                    onPressed: () {
                      Navigator.of(context).pop();
                      onExtract!();
                    },
                  ),
                GhostButton(
                  label: 'Delete',
                  icon: Icons.delete_outline_rounded,
                  tint: Palette.danger,
                  onPressed: () {
                    Navigator.of(context).pop();
                    onDelete(entry);
                  },
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
