import 'package:flutter_test/flutter_test.dart';
import 'package:pteropocket/app_state.dart';
import 'package:pteropocket/format.dart';
import 'package:pteropocket/models.dart';

void main() {
  group('normalizeUrl', () {
    test('adds https and strips trailing slashes', () {
      expect(
        AppState.normalizeUrl('panel.example.com'),
        'https://panel.example.com',
      );
      expect(
        AppState.normalizeUrl('panel.example.com/'),
        'https://panel.example.com',
      );
      expect(
        AppState.normalizeUrl('  https://panel.example.com//  '),
        'https://panel.example.com',
      );
    });

    test('keeps an explicit scheme and port', () {
      expect(
        AppState.normalizeUrl('http://192.168.1.10:8080/'),
        'http://192.168.1.10:8080',
      );
    });

    test('drops an api suffix pasted from a browser', () {
      expect(
        AppState.normalizeUrl('https://panel.example.com/api/client'),
        'https://panel.example.com',
      );
      expect(
        AppState.normalizeUrl('https://host.tld/panel/api'),
        'https://host.tld/panel',
      );
    });

    test('rejects empty input', () {
      expect(AppState.normalizeUrl('   '), isNull);
    });
  });

  group('formatting', () {
    test('bytes scale into readable units', () {
      expect(formatBytes(0), '0 B');
      expect(formatBytes(512), '512 B');
      expect(formatBytes(1024), '1.0 KB');
      expect(formatBytes(1024 * 1024 * 250), '250 MB');
      expect(formatBytes(1024 * 1024 * 1024 * 1.5), '1.5 GB');
    });

    test('uptime reads naturally', () {
      expect(formatUptime(0), '—');
      expect(formatUptime(45 * 1000), '45s');
      expect(formatUptime(90 * 1000), '1m 30s');
      expect(formatUptime((3 * 3600 + 12 * 60) * 1000), '3h 12m');
      expect(formatUptime((2 * 86400 + 5 * 3600) * 1000), '2d 5h');
    });

    test('future times read as next-run', () {
      final now = DateTime.now();
      expect(formatUntil(null), '—');
      expect(formatUntil(now.subtract(const Duration(minutes: 1))), 'now');
      expect(
        formatUntil(now.add(const Duration(minutes: 5))),
        startsWith('in '),
      );
      expect(
        formatUntil(now.add(const Duration(days: 10))),
        isNot(contains('in ')),
      );
    });

    test('paths join and split like POSIX', () {
      expect(joinPath('/', 'plugins'), '/plugins');
      expect(joinPath('/', 'server.properties'), '/server.properties');
      expect(joinPath('/plugins', 'Essentials.jar'), '/plugins/Essentials.jar');
      expect(
        parentPath('/plugins/essentials/config.yml'),
        '/plugins/essentials',
      );
      expect(parentPath('/plugins'), '/');
      expect(pathSegments('/plugins/essentials/x.yml'), [
        'plugins',
        'essentials',
        'x.yml',
      ]);
    });
  });

  group('models', () {
    test(
      'server summary reads limits, relationships and the default allocation',
      () {
        final server = ServerSummary.fromJson({
          'object': 'server',
          'attributes': {
            'uuid': 'abc-123',
            'identifier': 'abc123',
            'name': 'Survival',
            'description': 'Main world',
            'status': null,
            'is_suspended': false,
            'limits': {'memory': 4096, 'disk': 10240, 'cpu': 200},
            'node': {'name': 'node-01'},
            'relationships': {
              'allocations': {
                'data': [
                  {
                    'object': 'allocation',
                    'attributes': {
                      'ip': '10.0.0.2',
                      'alias': 'play.example.com',
                      'port': 25565,
                      'is_default': false,
                    },
                  },
                  {
                    'object': 'allocation',
                    'attributes': {
                      'ip': '10.0.0.1',
                      'alias': null,
                      'port': 25566,
                      'is_default': true,
                    },
                  },
                ],
              },
            },
          },
        });

        expect(server.uuid, 'abc-123');
        expect(server.name, 'Survival');
        expect(server.status, 'offline');
        expect(server.memoryLimitMb, 4096);
        expect(server.cpuLimitPct, 200);
        expect(server.nodeName, 'node-01');
        expect(server.primaryAddress, '10.0.0.1:25566');
      },
    );

    test('oom killed servers still show as offline, not null', () {
      final server = ServerSummary.fromJson({
        'attributes': {'status': null},
      });
      expect(server.displayStatus, 'offline');
    });

    test('resource usage maps to stats', () {
      final stats = ResourceStats.fromResources({
        'current_state': 'running',
        'is_suspended': false,
        'resources': {
          'memory_bytes': 2048,
          'memory_limit_bytes': 4096,
          'disk_bytes': 100,
          'network_rx_bytes': 10,
          'network_tx_bytes': 20,
          'uptime': 123456,
          'cpu_absolute': 42.5,
        },
      });
      expect(stats.state, 'running');
      expect(stats.isRunning, isTrue);
      expect(stats.cpuPercent, 42.5);
      expect(stats.memoryBytes, 2048);
      expect(stats.rxBytes, 10);
    });

    test('socket stats accept both flattened and nested network fields', () {
      final flat = ResourceStats.fromSocket({
        'state': 'running',
        'memory_bytes': 5,
        'cpu_absolute': 7.5,
        'network_rx_bytes': 111,
        'network_tx_bytes': 222,
        'uptime': 9000,
      });
      expect(flat.rxBytes, 111);
      expect(flat.txBytes, 222);

      final nested = ResourceStats.fromSocket({
        'memory_bytes': 5,
        'network': {'rx_bytes': 333, 'tx_bytes': 444},
      });
      expect(nested.rxBytes, 333);
      expect(nested.state, 'running');
    });

    test('file entries decide editability from extension and mime type', () {
      final config = FileEntry.fromJson({
        'attributes': {
          'name': 'server.properties',
          'is_file': true,
          'size': 900,
          'mimetype': 'text/plain',
        },
      });
      expect(config.isEditable, isTrue);

      final folder = FileEntry.fromJson({
        'attributes': {'name': 'plugins', 'is_file': false, 'size': 0},
      });
      expect(folder.isEditable, isFalse);
      expect(folder.isArchive, isFalse);

      final archive = FileEntry.fromJson({
        'attributes': {
          'name': 'world-backup.tar.gz',
          'is_file': true,
          'size': 10,
        },
      });
      expect(archive.isArchive, isTrue);
      expect(archive.extension, 'gz');
    });

    test('account masks the key it shows in settings', () {
      const account = Account(
        id: '1',
        label: 'Panel',
        baseUrl: 'https://panel.example.com',
        apiKey: 'ptlc_abcdefghijklmnopqrstuvwxyz',
      );
      expect(account.host, 'panel.example.com');
      expect(account.maskedKey.contains('ptlc'), isFalse);
      expect(account.maskedKey.endsWith('wxyz'), isTrue);
      expect(account.maskedKey.contains(account.apiKey), isFalse);
      expect(account.maskedKey.length < account.apiKey.length, isTrue);
    });
  });
}
