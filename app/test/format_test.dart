import 'package:flutter_test/flutter_test.dart';
import 'package:pteropocket/format.dart';

void main() {
  group('bytes', () {
    test('scales between units and respects decimals', () {
      expect(formatBytes(0), '0 B');
      expect(formatBytes(-10), '0 B');
      expect(formatBytes(1023), '1023 B');
      expect(formatBytes(1024), '1.0 KB');
      expect(formatBytes(1024, decimals: 2), '1.00 KB');
      expect(formatBytes(100 * 1024), '100 KB');
      expect(formatBytes(1024 * 1024), '1.0 MB');
      expect(formatBytes(1024 * 1024 * 1024 * 1024), '1.0 TB');
    });

    test('formatMiB treats the input as mebibytes', () {
      expect(formatMiB(0), '0 B');
      expect(formatMiB(1), '1.0 MB');
      expect(formatMiB(512), '512 MB');
      expect(formatMiB(1536), '1.5 GB');
    });
  });

  group('percent and time', () {
    test('percent keeps one decimal below 100', () {
      expect(formatPercent(0), '0.0');
      expect(formatPercent(42.5), '42.5');
      expect(formatPercent(99.9), '99.9');
      expect(formatPercent(100), '100');
      expect(formatPercent(250), '250');
    });

    test('relative time picks the right bucket', () {
      final now = DateTime.now();
      expect(formatRelative(null), '—');
      expect(formatRelative(now), 'just now');
      expect(
        formatRelative(now.subtract(const Duration(seconds: 30))),
        'just now',
      );
      expect(
        formatRelative(now.subtract(const Duration(minutes: 5))),
        '5m ago',
      );
      expect(formatRelative(now.subtract(const Duration(hours: 2))), '2h ago');
      expect(formatRelative(now.subtract(const Duration(days: 3))), '3d ago');
      expect(
        formatRelative(now.subtract(const Duration(days: 10))),
        formatDate(now.subtract(const Duration(days: 10))),
      );
    });

    test('future times read until the next run', () {
      final now = DateTime.now();
      expect(formatUntil(null), '—');
      expect(formatUntil(now), 'now');
      expect(formatUntil(now.subtract(const Duration(minutes: 1))), 'now');
      expect(
        formatUntil(now.add(const Duration(seconds: 45))),
        matches(RegExp(r'^in \d+s$')),
      );
      expect(
        formatUntil(now.add(const Duration(minutes: 5))),
        matches(RegExp(r'^in [45]m$')),
      );
      expect(
        formatUntil(
          now.add(const Duration(hours: 2, minutes: 30, seconds: 30)),
        ),
        'in 2h 30m',
      );
      expect(
        formatUntil(now.add(const Duration(days: 3, hours: 1))),
        'in 3d',
      );
      expect(
        formatUntil(now.add(const Duration(days: 10))),
        formatDate(now.add(const Duration(days: 10))),
      );
    });

    test('dates and clocks are padded and readable', () {
      expect(formatDate(null), '—');
      expect(formatDate(DateTime(2024, 1, 2)), '2 Jan 2024');
      expect(formatDate(DateTime(2025, 12, 31)), '31 Dec 2025');
      expect(formatClock(DateTime(2024, 1, 2, 3, 4, 5)), '03:04:05');
      expect(formatClock(DateTime(2024, 1, 2, 23, 59, 58)), '23:59:58');
    });

    test('uptime handles each scale and non-positive input', () {
      expect(formatUptime(0), '—');
      expect(formatUptime(-1), '—');
      expect(formatUptime(999), '0s');
      expect(formatUptime(59999), '59s');
      expect(formatUptime(60000), '1m 0s');
      expect(formatUptime(3661000), '1h 1m');
      expect(formatUptime(90061000), '1d 1h');
    });
  });

  group('text and paths', () {
    test('capitalize leaves empty strings alone', () {
      expect(capitalize(''), '');
      expect(capitalize('server'), 'Server');
      expect(capitalize('Already'), 'Already');
    });

    test('joinPath handles roots, empty directories and trailing slashes', () {
      expect(joinPath('/', 'plugins'), '/plugins');
      expect(joinPath('', 'plugins'), '/plugins');
      expect(joinPath('/plugins', 'Essentials.jar'), '/plugins/Essentials.jar');
      expect(
        joinPath('/plugins/', 'Essentials.jar'),
        '/plugins/Essentials.jar',
      );
      expect(joinPath('/a/b', 'c'), '/a/b/c');
    });

    test('parentPath trims trailing slashes and stops at root', () {
      expect(parentPath('/'), '/');
      expect(parentPath(''), '/');
      expect(parentPath('/plugins'), '/');
      expect(parentPath('/plugins/'), '/');
      expect(parentPath('/plugins/essentials'), '/plugins');
      expect(parentPath('/plugins/essentials/'), '/plugins');
    });

    test('pathSegments drops empty segments', () {
      expect(pathSegments('/'), isEmpty);
      expect(pathSegments(''), isEmpty);
      expect(pathSegments('/plugins/essentials/x.yml'), [
        'plugins',
        'essentials',
        'x.yml',
      ]);
      expect(pathSegments('//plugins//x.yml/'), ['plugins', 'x.yml']);
    });
  });
}
