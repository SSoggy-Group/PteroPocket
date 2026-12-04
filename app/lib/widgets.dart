import 'package:flutter/material.dart';

import 'format.dart';
import 'models.dart';
import 'theme.dart';

Color statusColor(String status) {
  switch (status) {
    case 'running':
      return Palette.online;
    case 'starting':
    case 'stopping':
    case 'installing':
      return Palette.warn;
    case 'suspended':
      return Palette.danger;
    default:
      return Palette.textMuted;
  }
}

String statusLabel(String status) {
  switch (status) {
    case 'running':
      return 'Running';
    case 'starting':
      return 'Starting';
    case 'stopping':
      return 'Stopping';
    case 'installing':
      return 'Installing';
    case 'suspended':
      return 'Suspended';
    case 'transferring':
      return 'Transferring';
    case 'offline':
      return 'Offline';
    default:
      return status.isEmpty ? 'Unknown' : capitalize(status);
  }
}

class BrandMark extends StatelessWidget {
  const BrandMark({super.key, this.size = 56});

  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: Palette.surface,
        borderRadius: BorderRadius.circular(size * 0.22),
        border: Border.all(color: Palette.borderStrong),
      ),
      child: Text(
        '>_',
        style: TextStyle(
          fontFamily: kMono,
          fontFamilyFallback: kMonoFallback,
          fontSize: size * 0.29,
          height: 1,
          fontWeight: FontWeight.w600,
          letterSpacing: -1,
          color: Palette.accent,
        ),
      ),
    );
  }
}

class PCard extends StatelessWidget {
  const PCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.color,
    this.borderColor,
    this.radius = 16,
    this.onTap,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color? color;
  final Color? borderColor;
  final double radius;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final content = Container(
      padding: padding,
      decoration: BoxDecoration(
        color: color ?? Palette.card,
        borderRadius: BorderRadius.circular(radius),
        border: borderColor == null ? null : Border.all(color: borderColor!),
      ),
      child: child,
    );

    if (onTap == null) return content;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(radius),
        child: content,
      ),
    );
  }
}

class SectionLabel extends StatelessWidget {
  const SectionLabel(this.text, {super.key, this.trailing});

  final String text;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(2, 0, 2, 10),
      child: Row(
        children: [
          Text(
            text,
            style: const TextStyle(
              fontFamily: kSans,
              fontSize: 16,
              height: 1.2,
              fontWeight: FontWeight.w600,
              letterSpacing: -0.2,
              color: Palette.text,
            ),
          ),
          const Spacer(),
          ?trailing,
        ],
      ),
    );
  }
}

class StatusDot extends StatelessWidget {
  const StatusDot({
    super.key,
    required this.status,
    this.size = 8,
    this.glow = false,
  });

  final String status;
  final double size;
  final bool glow;

  @override
  Widget build(BuildContext context) {
    final color = statusColor(status);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: color,
        shape: BoxShape.circle,
        boxShadow: glow
            ? [
                BoxShadow(
                  color: color.withValues(alpha: 0.45),
                  blurRadius: size,
                  spreadRadius: 0.5,
                ),
              ]
            : null,
      ),
    );
  }
}

class StatusPill extends StatelessWidget {
  const StatusPill({super.key, required this.status, this.compact = false});

  final String status;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final color = statusColor(status);
    return AnimatedContainer(
      duration: const Duration(milliseconds: 250),
      curve: Curves.easeOut,
      padding: EdgeInsets.symmetric(
        horizontal: compact ? 7 : 9,
        vertical: compact ? 3 : 4,
      ),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(6),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 5,
            height: 5,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
          const SizedBox(width: 5),
          Text(
            statusLabel(status).toUpperCase(),
            style: TextStyle(
              fontFamily: kMono,
              fontFamilyFallback: kMonoFallback,
              fontSize: compact ? 8.5 : 9.5,
              height: 1.2,
              fontWeight: FontWeight.w600,
              letterSpacing: 0.8,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}

class MeterBar extends StatelessWidget {
  const MeterBar({
    super.key,
    required this.label,
    required this.value,
    required this.ratio,
    this.color = Palette.accent,
    this.height = 4,
  });

  final String label;
  final String value;
  final double ratio;
  final Color color;
  final double height;

  @override
  Widget build(BuildContext context) {
    final clamped = ratio.isFinite ? ratio.clamp(0.0, 1.0) : 0.0;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Text(label, style: T.small),
            const Spacer(),
            Text(
              value,
              style: const TextStyle(
                fontFamily: kMono,
                fontSize: 11.5,
                color: Palette.textDim,
              ),
            ),
          ],
        ),
        const SizedBox(height: 6),
        ClipRRect(
          borderRadius: BorderRadius.circular(height),
          child: Stack(
            children: [
              Container(height: height, color: Palette.border),
              TweenAnimationBuilder<double>(
                tween: Tween<double>(begin: 0, end: clamped),
                duration: const Duration(milliseconds: 480),
                curve: Curves.easeOutCubic,
                builder: (context, value, _) => FractionallySizedBox(
                  widthFactor: value,
                  child: Container(height: height, color: color),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class Sparkline extends StatelessWidget {
  const Sparkline({
    super.key,
    required this.values,
    this.color = Palette.accent,
    this.height = 46,
  });

  final List<double> values;
  final Color color;
  final double height;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: height,
      width: double.infinity,
      child: CustomPaint(
        painter: _SparkPainter(List<double>.of(values), color),
      ),
    );
  }
}

class _SparkPainter extends CustomPainter {
  _SparkPainter(this.values, this.color);

  final List<double> values;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    if (values.length < 2 || size.width <= 0 || size.height <= 0) return;

    var ceiling = 0.0;
    for (final value in values) {
      if (value > ceiling) ceiling = value;
    }
    if (ceiling < 1) ceiling = 1;

    final line = Path();
    for (var index = 0; index < values.length; index++) {
      final x = size.width * (index / (values.length - 1));
      final normalized = (values[index] / ceiling).clamp(0.0, 1.0);
      final y = size.height - normalized * (size.height - 2) - 1;
      if (index == 0) {
        line.moveTo(x, y);
      } else {
        line.lineTo(x, y);
      }
    }

    final fill = Path.from(line)
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();

    canvas.drawPath(
      fill,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [color.withValues(alpha: 0.26), color.withValues(alpha: 0.0)],
        ).createShader(Rect.fromLTWH(0, 0, size.width, size.height)),
    );

    canvas.drawPath(
      line,
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.6
        ..strokeJoin = StrokeJoin.round
        ..strokeCap = StrokeCap.round,
    );
  }

  @override
  bool shouldRepaint(covariant _SparkPainter oldDelegate) =>
      oldDelegate.color != color || oldDelegate.values.length != values.length;
}

class PowerButton extends StatelessWidget {
  const PowerButton({
    super.key,
    required this.icon,
    required this.label,
    required this.tint,
    required this.onPressed,
    this.enabled = true,
    this.busy = false,
  });

  final IconData icon;
  final String label;
  final Color tint;
  final VoidCallback onPressed;
  final bool enabled;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final active = enabled && !busy;
    final foreground = active ? tint : Palette.textMuted;

    return Expanded(
      child: Opacity(
        opacity: active ? 1 : 0.55,
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: active ? onPressed : null,
            borderRadius: BorderRadius.circular(14),
            child: Container(
              padding: const EdgeInsets.symmetric(vertical: 12),
              decoration: BoxDecoration(
                color: active
                    ? tint.withValues(alpha: 0.10)
                    : Palette.cardHigh.withValues(alpha: 0.5),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: active ? tint.withValues(alpha: 0.30) : Palette.border,
                ),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (busy)
                    SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(
                        strokeWidth: 1.8,
                        color: tint,
                      ),
                    )
                  else
                    Icon(icon, size: 19, color: foreground),
                  const SizedBox(height: 6),
                  Text(
                    label,
                    style: TextStyle(
                      fontFamily: kSans,
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 0.1,
                      color: foreground,
                    ),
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

class AppField extends StatelessWidget {
  const AppField({
    super.key,
    required this.controller,
    required this.label,
    this.hint,
    this.obscure = false,
    this.mono = false,
    this.keyboardType,
    this.autofillHints,
    this.onSubmitted,
    this.suffix,
    this.enabled = true,
  });

  final TextEditingController controller;
  final String label;
  final String? hint;
  final bool obscure;
  final bool mono;
  final TextInputType? keyboardType;
  final Iterable<String>? autofillHints;
  final ValueChanged<String>? onSubmitted;
  final Widget? suffix;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: 2, bottom: 6),
          child: Text(label.toUpperCase(), style: T.tiny),
        ),
        TextField(
          controller: controller,
          obscureText: obscure,
          enabled: enabled,
          keyboardType: keyboardType,
          autofillHints: autofillHints,
          autocorrect: false,
          enableSuggestions: false,
          textInputAction: TextInputAction.next,
          onSubmitted: onSubmitted,
          style: TextStyle(
            fontFamily: mono ? kMono : kSans,
            fontSize: mono ? 13 : 14.5,
            color: Palette.text,
          ),
          cursorColor: Palette.accent,
          decoration: InputDecoration(
            isDense: true,
            hintText: hint,
            hintStyle: const TextStyle(color: Palette.textMuted, fontSize: 14),
            filled: true,
            fillColor: Palette.surface,
            contentPadding: const EdgeInsets.symmetric(
              horizontal: 14,
              vertical: 14,
            ),
            suffixIcon: suffix,
            suffixIconColor: Palette.textMuted,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(8),
              borderSide: const BorderSide(color: Palette.border),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(8),
              borderSide: const BorderSide(color: Palette.border),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(8),
              borderSide: const BorderSide(color: Palette.accentBorder),
            ),
          ),
        ),
      ],
    );
  }
}

class PrimaryButton extends StatelessWidget {
  const PrimaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.loading = false,
    this.icon,
    this.expand = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool loading;
  final IconData? icon;
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null && !loading;
    final child = Row(
      mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (loading)
          const SizedBox(
            width: 16,
            height: 16,
            child: CircularProgressIndicator(
              strokeWidth: 2,
              color: Palette.onAccent,
            ),
          )
        else if (icon != null)
          Icon(icon, size: 18, color: Palette.onAccent),
        if (loading || icon != null) const SizedBox(width: 8),
        Text(
          label,
          style: const TextStyle(
            fontFamily: kSans,
            fontSize: 14.5,
            fontWeight: FontWeight.w600,
            color: Palette.onAccent,
          ),
        ),
      ],
    );

    return Opacity(
      opacity: enabled ? 1 : 0.5,
      child: Material(
        color: Palette.accent,
        borderRadius: BorderRadius.circular(8),
        child: InkWell(
          onTap: enabled ? onPressed : null,
          borderRadius: BorderRadius.circular(8),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
            child: child,
          ),
        ),
      ),
    );
  }
}

class GhostButton extends StatelessWidget {
  const GhostButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.tint,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final Color? tint;

  @override
  Widget build(BuildContext context) {
    final color = tint ?? Palette.textDim;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onPressed,
        borderRadius: BorderRadius.circular(8),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: Palette.border),
            color: Palette.surface,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (icon != null) ...[
                Icon(icon, size: 16, color: color),
                const SizedBox(width: 7),
              ],
              Text(
                label,
                style: TextStyle(
                  fontFamily: kSans,
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: color,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.icon,
    required this.title,
    this.body,
    this.action,
  });

  final IconData icon;
  final String title;
  final String? body;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 40),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 52,
              height: 52,
              decoration: BoxDecoration(
                color: Palette.cardHigh,
                borderRadius: BorderRadius.circular(18),
              ),
              child: Icon(icon, color: Palette.textMuted, size: 22),
            ),
            const SizedBox(height: 14),
            Text(title, style: T.cardTitle, textAlign: TextAlign.center),
            if (body != null) ...[
              const SizedBox(height: 6),
              Text(body!, style: T.bodyDim, textAlign: TextAlign.center),
            ],
            if (action != null) ...[const SizedBox(height: 16), action!],
          ],
        ),
      ),
    );
  }
}

class ErrorBanner extends StatelessWidget {
  const ErrorBanner({super.key, required this.message, this.onRetry});

  final String message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Palette.danger.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Palette.danger.withValues(alpha: 0.26)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Padding(
            padding: EdgeInsets.only(top: 1),
            child: Icon(
              Icons.error_outline_rounded,
              size: 16,
              color: Palette.danger,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(
                fontFamily: kSans,
                fontSize: 13,
                height: 1.4,
                color: Color(0xFFFCA5A5),
              ),
            ),
          ),
          if (onRetry != null) ...[
            const SizedBox(width: 8),
            TextButton(
              onPressed: onRetry,
              style: TextButton.styleFrom(
                minimumSize: Size.zero,
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              ),
              child: const Text(
                'Retry',
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: Palette.danger,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class InfoRow extends StatelessWidget {
  const InfoRow({
    super.key,
    required this.label,
    required this.value,
    this.mono = true,
    this.onTap,
    this.trailing,
  });

  final String label;
  final String value;
  final bool mono;
  final VoidCallback? onTap;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 7),
        child: Row(
          children: [
            Text(label, style: T.small),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                value,
                textAlign: TextAlign.right,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontFamily: mono ? kMono : kSans,
                  fontSize: mono ? 12 : 13,
                  color: Palette.text,
                ),
              ),
            ),
            if (trailing != null) ...[
              const SizedBox(width: 8),
              trailing!,
            ] else if (onTap != null) ...[
              const SizedBox(width: 6),
              const Icon(
                Icons.copy_rounded,
                size: 13,
                color: Palette.textMuted,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class ServerLimits extends StatelessWidget {
  const ServerLimits({super.key, required this.server, this.stats});

  final ServerSummary server;
  final ResourceStats? stats;

  @override
  Widget build(BuildContext context) {
    final memoryBytes = stats?.memoryBytes ?? 0;
    final diskBytes = stats?.diskBytes ?? 0;
    final cpu = stats?.cpuPercent ?? 0;

    final memoryLimitBytes = server.memoryLimitMb * 1024 * 1024;
    final diskLimitBytes = server.diskLimitMb * 1024 * 1024;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MeterBar(
          label: 'CPU',
          value: server.cpuLimitPct > 0
              ? '${formatPercent(cpu)}% / ${server.cpuLimitPct}%'
              : '${formatPercent(cpu)}%',
          ratio: server.cpuLimitPct > 0 ? cpu / server.cpuLimitPct : cpu / 100,
          color: Palette.accent,
        ),
        const SizedBox(height: 11),
        MeterBar(
          label: 'Memory',
          value: memoryLimitBytes > 0
              ? '${formatBytes(memoryBytes)} / ${formatMiB(server.memoryLimitMb)}'
              : formatBytes(memoryBytes),
          ratio: memoryLimitBytes > 0 ? memoryBytes / memoryLimitBytes : 0,
          color: Palette.green,
        ),
        const SizedBox(height: 11),
        MeterBar(
          label: 'Disk',
          value: diskLimitBytes > 0
              ? '${formatBytes(diskBytes)} / ${formatMiB(server.diskLimitMb)}'
              : formatBytes(diskBytes),
          ratio: diskLimitBytes > 0 ? diskBytes / diskLimitBytes : 0,
          color: Palette.warn,
        ),
      ],
    );
  }
}

/// Subtle aurora behind the app chrome. Static, low-opacity radial glows so
/// content cards stay readable; no blur pass and no animation cost.
class NebulaBackground extends StatelessWidget {
  const NebulaBackground({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        const Positioned.fill(child: ColoredBox(color: Palette.bg)),
        Positioned(
          top: -190,
          right: -130,
          child: _Glow(color: Palette.accent, size: 430, opacity: 0.17),
        ),
        Positioned(
          bottom: -230,
          left: -170,
          child: _Glow(color: Palette.violet, size: 470, opacity: 0.10),
        ),
        Positioned(
          top: 280,
          left: -190,
          child: _Glow(color: Palette.green, size: 330, opacity: 0.06),
        ),
        Positioned.fill(child: child),
      ],
    );
  }
}

class _Glow extends StatelessWidget {
  const _Glow({required this.color, required this.size, required this.opacity});

  final Color color;
  final double size;
  final double opacity;

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: RadialGradient(
            colors: [
              color.withValues(alpha: opacity),
              color.withValues(alpha: 0),
            ],
          ),
        ),
      ),
    );
  }
}

class Skeleton extends StatefulWidget {
  const Skeleton({
    super.key,
    this.width,
    required this.height,
    this.radius = 6,
  });

  final double? width;
  final double height;
  final double radius;

  @override
  State<Skeleton> createState() => _SkeletonState();
}

class _SkeletonState extends State<Skeleton>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: Tween<double>(
        begin: 0.45,
        end: 0.95,
      ).animate(CurvedAnimation(parent: _controller, curve: Curves.easeInOut)),
      child: Container(
        width: widget.width,
        height: widget.height,
        decoration: BoxDecoration(
          color: Palette.cardHigh,
          borderRadius: BorderRadius.circular(widget.radius),
        ),
      ),
    );
  }
}

/// Generic loading card for list/detail screens that don't need a bespoke
/// skeleton shape. Matches the tonal card geometry used across the app.
class CardSkeleton extends StatelessWidget {
  const CardSkeleton({super.key, this.lines = 2, this.leading = true});

  final int lines;
  final bool leading;

  @override
  Widget build(BuildContext context) {
    return PCard(
      padding: const EdgeInsets.fromLTRB(14, 13, 14, 13),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (leading) ...[
            const Skeleton(width: 36, height: 36, radius: 10),
            const SizedBox(width: 12),
          ],
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Skeleton(width: 140, height: 12),
                for (var index = 0; index < lines; index++) ...[
                  const SizedBox(height: 8),
                  const Skeleton(height: 9),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
