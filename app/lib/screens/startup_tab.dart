import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../app_state.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';

class StartupTab extends StatefulWidget {
  const StartupTab({super.key, required this.app, required this.server});

  final AppState app;
  final ServerSummary server;

  @override
  State<StartupTab> createState() => _StartupTabState();
}

class _StartupTabState extends State<StartupTab> {
  StartupConfig? _config;
  bool _loading = true;
  String? _error;
  String? _savingKey;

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
      final config = await api.startup(widget.server.uuid);
      if (!mounted) return;
      setState(() {
        _config = config;
        _error = null;
      });
    } on ApiException catch (failure) {
      if (!mounted) return;
      setState(() => _error = failure.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _edit(StartupVariable variable) async {
    final api = widget.app.api;
    if (api == null || !variable.isEditable) return;
    final controller = TextEditingController(text: variable.serverValue);
    final value = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(variable.name),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (variable.description.isNotEmpty) ...[
              Text(variable.description, style: T.small),
              const SizedBox(height: 12),
            ],
            AppField(
              controller: controller,
              label: variable.envVariable,
              hint: variable.defaultValue.isEmpty
                  ? 'Value'
                  : 'Default: ${variable.defaultValue}',
              mono: true,
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(controller.text.trim()),
            child: const Text('Save'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (value == null || !mounted) return;

    setState(() => _savingKey = variable.envVariable);
    try {
      await api.updateStartupVariable(
        widget.server.uuid,
        variable.envVariable,
        value,
      );
      if (!mounted) return;
      _toast('Saved ${variable.envVariable}. Restart the server to apply it.');
      await _load();
    } on ApiException catch (failure) {
      if (!mounted) return;
      _toast(failure.message);
    } finally {
      if (mounted) setState(() => _savingKey = null);
    }
  }

  void _toast(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), duration: const Duration(seconds: 3)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final config = _config;
    final canUpdate =
        widget.app.api?.can(widget.server.uuid, 'startup.update') ?? true;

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
          if (_loading && config == null)
            const Column(
              children: [
                CardSkeleton(lines: 2),
                SizedBox(height: 18),
                CardSkeleton(lines: 3, leading: false),
                SizedBox(height: 10),
                CardSkeleton(lines: 3, leading: false),
                SizedBox(height: 10),
                CardSkeleton(lines: 3, leading: false),
              ],
            )
          else if (config == null)
            const EmptyState(
              icon: Icons.tune_rounded,
              title: 'No startup configuration',
              body: 'This panel did not return any startup variables.',
            )
          else ...[
            const SectionLabel('Startup command'),
            PCard(
              padding: const EdgeInsets.fromLTRB(13, 8, 6, 8),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: SelectableText(
                      config.startupCommand.isEmpty
                          ? '—'
                          : config.startupCommand,
                      style: const TextStyle(
                        fontFamily: kMono,
                        fontFamilyFallback: kMonoFallback,
                        fontSize: 11.5,
                        height: 1.5,
                        color: Palette.textDim,
                      ),
                    ),
                  ),
                  IconButton(
                    visualDensity: VisualDensity.compact,
                    tooltip: 'Copy command',
                    onPressed: config.startupCommand.isEmpty
                        ? null
                        : () {
                            Clipboard.setData(
                              ClipboardData(text: config.startupCommand),
                            );
                            _toast('Startup command copied');
                          },
                    icon: const Icon(Icons.copy_rounded, size: 17),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 18),
            SectionLabel('Variables'),
            if (config.variables.isEmpty)
              const PCard(child: Text('No variables.', style: T.small))
            else
              PCard(
                padding: const EdgeInsets.fromLTRB(13, 4, 8, 4),
                child: Column(
                  children: [
                    for (
                      var index = 0;
                      index < config.variables.length;
                      index++
                    ) ...[
                      if (index > 0)
                        const Divider(height: 1, color: Palette.border),
                      _VariableRow(
                        variable: config.variables[index],
                        enabled: canUpdate && _savingKey == null,
                        saving:
                            _savingKey == config.variables[index].envVariable,
                        onTap: () => _edit(config.variables[index]),
                      ),
                    ],
                  ],
                ),
              ),
            if (!canUpdate) ...[
              const SizedBox(height: 8),
              const Text(
                'This API key can read startup variables but not change them.',
                style: T.tiny,
              ),
            ],
            if (config.dockerImages.isNotEmpty) ...[
              const SizedBox(height: 18),
              const SectionLabel('Docker images'),
              PCard(
                padding: const EdgeInsets.fromLTRB(13, 10, 13, 10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (final entry in config.dockerImages.entries)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                entry.key,
                                style: T.small.copyWith(color: Palette.textDim),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Flexible(
                              child: Text(
                                entry.value,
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
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }
}

class _VariableRow extends StatelessWidget {
  const _VariableRow({
    required this.variable,
    required this.enabled,
    required this.saving,
    required this.onTap,
  });

  final StartupVariable variable;
  final bool enabled;
  final bool saving;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: enabled ? onTap : null,
      borderRadius: BorderRadius.circular(10),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 10),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    variable.name,
                    style: T.body.copyWith(fontWeight: FontWeight.w500),
                  ),
                  if (variable.description.isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(
                      variable.description,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: T.small,
                    ),
                  ],
                  const SizedBox(height: 3),
                  Text(
                    variable.envVariable,
                    style: const TextStyle(
                      fontFamily: kMono,
                      fontFamilyFallback: kMonoFallback,
                      fontSize: 9.5,
                      color: Palette.textMuted,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            if (saving)
              const SizedBox(
                width: 14,
                height: 14,
                child: CircularProgressIndicator(strokeWidth: 2),
              )
            else ...[
              ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 110),
                child: Text(
                  variable.serverValue.isEmpty ? '—' : variable.serverValue,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.right,
                  style: const TextStyle(
                    fontFamily: kMono,
                    fontFamilyFallback: kMonoFallback,
                    fontSize: 11,
                    color: Palette.textDim,
                  ),
                ),
              ),
              if (variable.isEditable)
                const Padding(
                  padding: EdgeInsets.only(left: 6),
                  child: Icon(
                    Icons.edit_outlined,
                    size: 15,
                    color: Palette.textMuted,
                  ),
                ),
            ],
          ],
        ),
      ),
    );
  }
}
