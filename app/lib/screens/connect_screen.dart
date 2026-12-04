import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../app_state.dart';
import '../theme.dart';
import '../widgets.dart';

class ConnectScreen extends StatefulWidget {
  const ConnectScreen({super.key, required this.app, this.asAddFlow = false});

  final AppState app;
  final bool asAddFlow;

  @override
  State<ConnectScreen> createState() => _ConnectScreenState();
}

class _ConnectScreenState extends State<ConnectScreen> {
  final TextEditingController _url = TextEditingController();
  final TextEditingController _key = TextEditingController();
  final TextEditingController _label = TextEditingController();

  bool _obscure = true;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _url.dispose();
    _key.dispose();
    _label.dispose();
    super.dispose();
  }

  Future<void> _connect() async {
    FocusScope.of(context).unfocus();
    HapticFeedback.lightImpact();
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.app.addAccount(
        label: _label.text,
        url: _url.text,
        key: _key.text,
      );
      if (!mounted) return;
      if (widget.asAddFlow) Navigator.of(context).pop();
    } on ApiException catch (failure) {
      if (!mounted) return;
      setState(() => _error = failure.message);
    } catch (failure) {
      if (!mounted) return;
      setState(() => _error = 'Something went wrong: $failure');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _pasteKey() async {
    final data = await Clipboard.getData(Clipboard.kTextPlain);
    final text = data?.text?.trim() ?? '';
    if (text.isEmpty) return;
    setState(() {
      _key.text = text;
      _obscure = false;
    });
  }

  void _showKeyHelp() {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      backgroundColor: Palette.surface,
      builder: (context) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 18),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Get a client key', style: T.title),
              const SizedBox(height: 14),
              const _KeyStep(
                title: 'Pterodactyl',
                body:
                    'Sign in, open your avatar → API Credentials → Create Credentials. Copy the ptlc_… key.',
              ),
              const SizedBox(height: 12),
              const _KeyStep(
                title: 'Hydrodactyl',
                body:
                    'Sign in, open Account → API Keys → Create API Key. Copy the hydro_… key.',
              ),
              const SizedBox(height: 14),
              const Text(
                'The key is shown once. It is the app\'s only login. SFTP uses your panel password, not this key.',
                style: T.small,
              ),
              const SizedBox(height: 16),
              PrimaryButton(
                label: 'Got it',
                onPressed: () => Navigator.of(context).pop(),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final narrow = MediaQuery.sizeOf(context).width < 300;
    final side = narrow ? 28.0 : 20.0;
    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(side, narrow ? 30 : 16, side, 28),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (widget.asAddFlow)
                    Align(
                      alignment: Alignment.centerLeft,
                      child: TextButton(
                        onPressed: () => Navigator.of(context).pop(),
                        style: TextButton.styleFrom(
                          foregroundColor: Palette.textDim,
                          padding: EdgeInsets.zero,
                          minimumSize: const Size(0, 32),
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          alignment: Alignment.centerLeft,
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.arrow_back_rounded, size: 16),
                            SizedBox(width: 6),
                            Text(
                              'BACK',
                              style: TextStyle(
                                fontFamily: kMono,
                                fontFamilyFallback: kMonoFallback,
                                fontSize: 9.5,
                                fontWeight: FontWeight.w600,
                                letterSpacing: 1,
                              ),
                            ),
                          ],
                        ),
                      ),
                    )
                  else
                    Row(
                      children: [
                        const BrandMark(size: 30),
                        const SizedBox(width: 10),
                        const Text(
                          'PTEROPOCKET',
                          style: TextStyle(
                            fontFamily: kSans,
                            fontSize: 12.5,
                            fontWeight: FontWeight.w600,
                            letterSpacing: 0.8,
                            color: Palette.text,
                          ),
                        ),
                        const Spacer(),
                        if (!narrow)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 3,
                            ),
                            decoration: BoxDecoration(
                              border: Border.all(color: Palette.accentBorder),
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: const Text(
                              'HTTPS',
                              style: TextStyle(
                                fontFamily: kMono,
                                fontFamilyFallback: kMonoFallback,
                                fontSize: 8.5,
                                fontWeight: FontWeight.w600,
                                letterSpacing: 0.8,
                                color: Palette.accent,
                              ),
                            ),
                          ),
                      ],
                    ),
                  SizedBox(height: narrow ? 24 : 34),
                  Text(
                    widget.asAddFlow ? 'Add a panel' : 'Connect a panel',
                    style: TextStyle(
                      fontFamily: kSans,
                      fontSize: narrow ? 21 : 24,
                      height: 1.15,
                      fontWeight: FontWeight.w600,
                      letterSpacing: -0.5,
                      color: Palette.text,
                    ),
                  ),
                  const SizedBox(height: 5),
                  const Text(
                    'Client API key. It stays in this device\'s keychain.',
                    style: T.small,
                  ),
                  const SizedBox(height: 24),
                  AppField(
                    controller: _url,
                    label: 'Panel URL',
                    hint: 'panel.example.com',
                    mono: true,
                    keyboardType: TextInputType.url,
                    autofillHints: const [AutofillHints.url],
                  ),
                  const SizedBox(height: 14),
                  AppField(
                    controller: _key,
                    label: 'Client API key',
                    hint: 'ptlc_… or hydro_…',
                    mono: true,
                    obscure: _obscure,
                    suffix: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          tooltip: 'Paste key',
                          onPressed: _pasteKey,
                          icon: const Icon(
                            Icons.content_paste_rounded,
                            size: 17,
                          ),
                        ),
                        IconButton(
                          tooltip: _obscure ? 'Show key' : 'Hide key',
                          onPressed: () => setState(() => _obscure = !_obscure),
                          icon: Icon(
                            _obscure
                                ? Icons.visibility_outlined
                                : Icons.visibility_off_outlined,
                            size: 18,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  AppField(
                    controller: _label,
                    label: 'Name (optional)',
                    hint: 'My panel',
                    onSubmitted: (_) => _connect(),
                  ),
                  if (_error != null) ...[
                    const SizedBox(height: 16),
                    ErrorBanner(message: _error!),
                  ],
                  const SizedBox(height: 20),
                  PrimaryButton(
                    label: widget.asAddFlow ? 'Add panel' : 'Connect',
                    loading: _busy,
                    onPressed: _busy ? null : _connect,
                  ),
                  const SizedBox(height: 28),
                  Container(height: 1, color: Palette.border),
                  const SizedBox(height: 14),
                  const Text('WHERE THE KEY LIVES', style: T.tiny),
                  const SizedBox(height: 8),
                  const Text(
                    'Pterodactyl   Avatar → API Credentials\n'
                    'Hydrodactyl   Account → API Keys',
                    style: TextStyle(
                      fontFamily: kMono,
                      fontFamilyFallback: kMonoFallback,
                      fontSize: 10.5,
                      height: 1.6,
                      color: Palette.textMuted,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton.icon(
                      onPressed: _showKeyHelp,
                      icon: const Icon(Icons.key_rounded, size: 15),
                      label: const Text('How to get a key'),
                      style: TextButton.styleFrom(
                        foregroundColor: Palette.accent,
                        padding: EdgeInsets.zero,
                        minimumSize: const Size(0, 34),
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  const Text(
                    'HTTPS only. A panel served over plain http:// will not connect.',
                    style: T.tiny,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _KeyStep extends StatelessWidget {
  const _KeyStep({required this.title, required this.body});

  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.only(left: 11),
      decoration: const BoxDecoration(
        border: Border(left: BorderSide(color: Palette.accent, width: 2)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: T.body.copyWith(fontWeight: FontWeight.w600)),
          const SizedBox(height: 2),
          Text(body, style: T.small),
        ],
      ),
    );
  }
}
