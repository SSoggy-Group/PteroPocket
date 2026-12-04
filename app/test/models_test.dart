import 'package:flutter_test/flutter_test.dart';
import 'package:pteropocket/models.dart';

void main() {
  group('JSON coercion', () {
    test('asMap copies maps with non-string keys', () {
      final source = <Object, Object>{1: 'one', 'two': 2};
      expect(asMap(source), {'1': 'one', 'two': 2});
      expect(asMap(null), isEmpty);
      expect(asMap(<String, dynamic>{'a': 1}), {'a': 1});
    });

    test('asList only accepts lists', () {
      expect(asList([1, 2]), [1, 2]);
      expect(asList('nope'), isEmpty);
      expect(asList(null), isEmpty);
    });

    test('asString stringifies present values and falls back on null', () {
      expect(asString('text'), 'text');
      expect(asString(42), '42');
      expect(asString(null, 'fallback'), 'fallback');
    });

    test('asInt accepts ints, doubles and numeric strings', () {
      expect(asInt(7), 7);
      expect(asInt(7.6), 8);
      expect(asInt(7.4), 7);
      expect(asInt('12'), 12);
      expect(asInt('12.8'), 0);
      expect(asInt('bad', 5), 5);
      expect(asInt(null, 5), 5);
    });

    test('asDouble accepts ints, doubles and numeric strings', () {
      expect(asDouble(3), 3.0);
      expect(asDouble(3.5), 3.5);
      expect(asDouble('2.25'), 2.25);
      expect(asDouble('bad', 1.5), 1.5);
      expect(asDouble(null, 1.5), 1.5);
    });

    test('asBool understands bools, numbers and common strings', () {
      expect(asBool(true), isTrue);
      expect(asBool(false), isFalse);
      expect(asBool(1), isTrue);
      expect(asBool(0), isFalse);
      expect(asBool('true'), isTrue);
      expect(asBool('1'), isTrue);
      expect(asBool('false'), isFalse);
      expect(asBool('TRUE'), isFalse);
      expect(asBool(null, true), isTrue);
    });

    test('asDate parses ISO timestamps and rejects junk', () {
      final parsed = asDate('2024-03-04T05:06:07Z');
      expect(parsed, isNotNull);
      expect(parsed!.toUtc(), DateTime.utc(2024, 3, 4, 5, 6, 7));
      expect(asDate('not a date'), isNull);
      expect(asDate(''), isNull);
      expect(asDate(null), isNull);
    });

    test('unwrapAttributes only unwraps real attribute maps', () {
      expect(
        unwrapAttributes({
          'object': 'server',
          'attributes': {'name': 'Survival'},
        }),
        {'name': 'Survival'},
      );
      expect(unwrapAttributes({'attributes': 'not a map', 'name': 'plain'}), {
        'attributes': 'not a map',
        'name': 'plain',
      });
      expect(unwrapAttributes(null), isEmpty);
    });
  });

  group('Account', () {
    test('round-trips through JSON and copyWith', () {
      const original = Account(
        id: 'a1',
        label: 'Main',
        baseUrl: 'https://panel.example.com',
        apiKey: 'ptlc_abcdefghijklmnop',
      );

      final decoded = Account.fromJson(original.toJson());
      expect(decoded.id, 'a1');
      expect(decoded.label, 'Main');
      expect(decoded.baseUrl, 'https://panel.example.com');
      expect(decoded.apiKey, 'ptlc_abcdefghijklmnop');
      expect(decoded.host, 'panel.example.com');

      final changed = original.copyWith(label: 'Renamed', apiKey: 'new-key');
      expect(changed.id, original.id);
      expect(changed.label, 'Renamed');
      expect(changed.apiKey, 'new-key');
      expect(changed.baseUrl, original.baseUrl);
    });

    test('masks short keys completely', () {
      const account = Account(
        id: 'a1',
        label: 'Panel',
        baseUrl: 'https://panel.example.com',
        apiKey: 'short',
      );
      expect(account.maskedKey, '••••');
    });

    test('falls back to the raw base URL when it is not parseable', () {
      const account = Account(
        id: 'a1',
        label: 'Panel',
        baseUrl: 'not a url',
        apiKey: 'long-enough-key',
      );
      expect(account.host, 'not a url');
    });
  });

  group('ServerSummary', () {
    test('reads installation and transfer flags before status', () {
      final installing = ServerSummary.fromJson({
        'attributes': {
          'uuid': 'uuid',
          'status': 'offline',
          'is_installing': true,
        },
      });
      expect(installing.displayStatus, 'installing');

      final transferring = ServerSummary.fromJson({
        'attributes': {
          'uuid': 'uuid',
          'status': 'offline',
          'is_transferring': true,
        },
      });
      expect(transferring.displayStatus, 'transferring');

      final suspended = ServerSummary.fromJson({
        'attributes': {
          'uuid': 'uuid',
          'status': 'running',
          'is_suspended': true,
          'is_installing': true,
        },
      });
      expect(suspended.displayStatus, 'suspended');
    });

    test('defaults missing identity fields defensively', () {
      final server = ServerSummary.fromJson({
        'attributes': {'uuid': 'abc', 'description': null},
      });

      expect(server.name, 'Server');
      expect(server.identifier, 'abc');
      expect(server.description, '');
      expect(server.status, 'offline');
      expect(server.displayStatus, 'offline');
      expect(server.primaryAddress, isNull);
    });

    test('prefers the direct allocation and surfaces its alias and port', () {
      final server = ServerSummary.fromJson({
        'attributes': {
          'uuid': 'uuid',
          'allocation': {
            'ip': '10.0.0.5',
            'alias': 'mc.example.com',
            'port': 25565,
          },
        },
      });

      expect(server.primaryAddress, 'mc.example.com:25565');
    });

    test('uses the default allocation and falls back to the first one', () {
      final server = ServerSummary.fromJson({
        'attributes': {
          'uuid': 'uuid',
          'relationships': {
            'allocations': {
              'data': [
                {
                  'attributes': {
                    'ip': '10.0.0.1',
                    'port': 25565,
                    'is_default': false,
                  },
                },
                {
                  'attributes': {
                    'ip': '10.0.0.2',
                    'port': 25566,
                    'is_default': true,
                  },
                },
              ],
            },
          },
        },
      });
      expect(server.primaryAddress, '10.0.0.2:25566');

      final fallback = ServerSummary.fromJson({
        'attributes': {
          'uuid': 'uuid',
          'relationships': {
            'allocations': {
              'data': [
                {
                  'attributes': {'ip': '10.0.0.3', 'port': 25567},
                },
                {
                  'attributes': {'ip': '10.0.0.4', 'port': 25568},
                },
              ],
            },
          },
        },
      });
      expect(fallback.primaryAddress, '10.0.0.3:25567');
    });

    test('omits a missing port and ignores allocations without a host', () {
      final server = ServerSummary.fromJson({
        'attributes': {
          'uuid': 'uuid',
          'relationships': {
            'allocations': {
              'data': [
                {
                  'attributes': {'ip': '', 'port': 25565},
                },
                {
                  'attributes': {'ip': '10.0.0.9'},
                },
              ],
            },
          },
        },
      });

      expect(server.primaryAddress, '10.0.0.9');
    });
  });

  group('ResourceStats', () {
    test('isRunning and isActive distinguish transitional states', () {
      expect(const ResourceStats(state: 'running').isRunning, isTrue);
      expect(const ResourceStats(state: 'running').isActive, isTrue);
      expect(const ResourceStats(state: 'starting').isRunning, isFalse);
      expect(const ResourceStats(state: 'starting').isActive, isTrue);
      expect(const ResourceStats(state: 'stopping').isActive, isTrue);
      expect(const ResourceStats(state: 'offline').isActive, isFalse);
    });

    test('fromResources defaults and suspended fields', () {
      final defaults = ResourceStats.fromResources({});
      expect(defaults.state, 'offline');
      expect(defaults.suspended, isFalse);
      expect(defaults.memoryBytes, 0);

      final stats = ResourceStats.fromResources({
        'current_state': 'running',
        'is_suspended': 1,
        'resources': {
          'memory_bytes': '2048',
          'memory_limit_bytes': 4096.7,
          'disk_bytes': 100,
          'network_rx_bytes': 10,
          'network_tx_bytes': 20,
          'uptime': 9000,
          'cpu_absolute': '42.5',
        },
      });

      expect(stats.suspended, isTrue);
      expect(stats.memoryBytes, 2048);
      expect(stats.memoryLimitBytes, 4097);
      expect(stats.diskBytes, 100);
      expect(stats.rxBytes, 10);
      expect(stats.txBytes, 20);
      expect(stats.uptimeMs, 9000);
      expect(stats.cpuPercent, 42.5);
    });

    test(
      'fromSocket defaults to running and prefers nested network fields',
      () {
        final defaults = ResourceStats.fromSocket({});
        expect(defaults.state, 'running');

        final stats = ResourceStats.fromSocket({
          'memory_bytes': 5,
          'network': {'rx_bytes': 333, 'tx_bytes': 444},
          'network_rx_bytes': 111,
          'network_tx_bytes': 222,
          'cpu_absolute': 7.5,
        });
        expect(stats.rxBytes, 333);
        expect(stats.txBytes, 444);
        expect(stats.cpuPercent, 7.5);
      },
    );
  });

  group('ServerDetails', () {
    test('parses limits, sftp details and allocations', () {
      final details = ServerDetails.fromJson({
        'attributes': {
          'limits': {'memory': 1024, 'disk': 2048, 'cpu': 50, 'swap': 0},
          'sftp_details': {
            'ip': 'sftp.example.com',
            'port': 2022,
            'username': 'ptero',
          },
          'node': {'name': 'node-01'},
          'relationships': {
            'allocations': {
              'data': [
                {
                  'attributes': {
                    'ip': '10.0.0.1',
                    'port': 25565,
                    'is_default': false,
                  },
                },
                {
                  'attributes': {
                    'alias': 'play.example.com',
                    'port': 25566,
                    'is_default': true,
                  },
                },
              ],
            },
          },
        },
      });

      expect(details.memoryLimitMb, 1024);
      expect(details.diskLimitMb, 2048);
      expect(details.cpuLimitPct, 50);
      expect(details.swapMb, 0);
      expect(details.sftpAddress, 'sftp.example.com:2022');
      expect(details.nodeName, 'node-01');
      expect(details.allocations, ['10.0.0.1:25565', 'play.example.com:25566']);
      expect(details.primaryAddress, 'play.example.com:25566');
    });

    test('sftpAddress hides missing details', () {
      expect(const ServerDetails().sftpAddress, '—');
      expect(
        const ServerDetails(sftpHost: 'sftp.example.com').sftpAddress,
        'sftp.example.com',
      );
    });
  });

  group('FileEntry', () {
    test('extension handling is case-insensitive and ignores dotfiles', () {
      expect(
        FileEntry.fromJson({
          'attributes': {'name': 'server.properties'},
        }).extension,
        'properties',
      );
      expect(
        FileEntry.fromJson({
          'attributes': {'name': 'PLUGIN.JAR'},
        }).extension,
        'jar',
      );
      expect(
        FileEntry.fromJson({
          'attributes': {'name': '.bashrc'},
        }).extension,
        '',
      );
      expect(
        FileEntry.fromJson({
          'attributes': {'name': 'trailing.'},
        }).extension,
        '',
      );
    });

    test('detects archive formats', () {
      for (final name in [
        'backup.zip',
        'backup.tar',
        'backup.tar.gz',
        'backup.tgz',
        'backup.bz2',
        'backup.xz',
        'backup.rar',
        'backup.7z',
      ]) {
        final entry = FileEntry.fromJson({
          'attributes': {'name': name, 'is_file': true},
        });
        expect(entry.isArchive, isTrue, reason: name);
      }

      expect(
        FileEntry.fromJson({
          'attributes': {'name': 'server.jar', 'is_file': true},
        }).isArchive,
        isFalse,
      );
    });

    test('editable files are text, under 2 MiB and not directories', () {
      FileEntry file(
        String name, {
        bool isFile = true,
        int size = 10,
        String mimetype = '',
      }) {
        return FileEntry.fromJson({
          'attributes': {
            'name': name,
            'is_file': isFile,
            'size': size,
            'mimetype': mimetype,
          },
        });
      }

      expect(
        file('server.properties'),
        isA<FileEntry>().having((e) => e.isEditable, 'editable', isTrue),
      );
      expect(
        file('notes.md'),
        isA<FileEntry>().having((e) => e.isEditable, 'editable', isTrue),
      );
      expect(
        file('README'),
        isA<FileEntry>().having((e) => e.isEditable, 'editable', isFalse),
      );
      expect(
        file('README', mimetype: 'text/plain; charset=utf-8'),
        isA<FileEntry>().having((e) => e.isEditable, 'editable', isTrue),
      );
      expect(
        file('config', mimetype: 'application/json'),
        isA<FileEntry>().having((e) => e.isEditable, 'editable', isTrue),
      );
      expect(
        file('config', mimetype: 'application/xml'),
        isA<FileEntry>().having((e) => e.isEditable, 'editable', isTrue),
      );
      expect(
        file('app', mimetype: 'application/javascript'),
        isA<FileEntry>().having((e) => e.isEditable, 'editable', isTrue),
      );
      expect(
        file('world.dat', mimetype: 'application/octet-stream'),
        isA<FileEntry>().having((e) => e.isEditable, 'editable', isFalse),
      );
      expect(
        file('plugins', isFile: false),
        isA<FileEntry>().having((e) => e.isEditable, 'editable', isFalse),
      );
      expect(
        file('server.log', size: 2 * 1024 * 1024),
        isA<FileEntry>().having((e) => e.isEditable, 'editable', isTrue),
      );
      expect(
        file('server.log', size: 2 * 1024 * 1024 + 1),
        isA<FileEntry>().having((e) => e.isEditable, 'editable', isFalse),
      );
    });

    test('parses symlinks, modes and modified timestamps', () {
      final entry = FileEntry.fromJson({
        'attributes': {
          'name': 'latest.log',
          'is_file': true,
          'is_symlink': true,
          'mode': '-rw-r--r--',
          'modified_at': '2024-02-03T04:05:06Z',
        },
      });

      expect(entry.isSymlink, isTrue);
      expect(entry.mode, '-rw-r--r--');
      expect(entry.modifiedAt?.toUtc(), DateTime.utc(2024, 2, 3, 4, 5, 6));
    });
  });

  group('BackupEntry', () {
    test('pending backups have no completed timestamp', () {
      final pending = BackupEntry.fromJson({
        'attributes': {'uuid': 'b1', 'name': 'Nightly'},
      });
      expect(pending.isPending, isTrue);
      expect(pending.name, 'Nightly');
      expect(pending.successful, isFalse);
      expect(pending.locked, isFalse);

      final done = BackupEntry.fromJson({
        'attributes': {
          'uuid': 'b2',
          'is_successful': true,
          'is_locked': true,
          'bytes': 123,
          'created_at': '2024-01-01T00:00:00Z',
          'completed_at': '2024-01-01T00:05:00Z',
        },
      });
      expect(done.isPending, isFalse);
      expect(done.successful, isTrue);
      expect(done.locked, isTrue);
      expect(done.bytes, 123);
      expect(done.createdAt?.toUtc(), DateTime.utc(2024, 1, 1));
      expect(done.completedAt?.toUtc(), DateTime.utc(2024, 1, 1, 0, 5));
    });
  });

  group('Schedules', () {
    test('cron fills missing fields and preserves given ones', () {
      final schedule = ScheduleEntry.fromJson({
        'attributes': {
          'id': 7,
          'name': 'Restart',
          'minute': '0',
          'hour': '4',
          'day_of_week': '1',
        },
      });

      expect(schedule.cron, '0 4 * * 1');
      expect(schedule.isActive, isTrue);
      expect(schedule.onlyWhenOnline, isFalse);
      expect(schedule.tasks, isEmpty);
    });

    test('falls back to a nested cron object', () {
      final schedule = ScheduleEntry.fromJson({
        'attributes': {
          'id': 8,
          'name': 'Nested cron',
          'cron': {
            'minute': '5',
            'hour': '6',
            'day_of_month': '7',
            'month': '8',
            'day_of_week': '9',
          },
        },
      });

      expect(schedule.cron, '5 6 7 8 9');
    });

    test('reads relationships placed on the envelope or in attributes', () {
      Map<String, dynamic> row(String taskName) => {
        'object': 'server_schedule',
        'attributes': {
          'id': 1,
          'name': 'Nightly',
          'is_active': false,
          'only_when_online': true,
          'is_processing': true,
          'next_run_at': '2024-04-05T06:07:08Z',
          'last_run_at': '2024-04-04T06:07:08Z',
          'relationships': {
            'tasks': {
              'data': [
                {
                  'attributes': {
                    'action': taskName,
                    'payload': 'say hi',
                    'time_offset': 30,
                    'sequence': 2,
                    'continue_on_failure': true,
                  },
                },
              ],
            },
          },
        },
      };

      final wrapped = ScheduleEntry.fromJson(row('command'));
      expect(wrapped.isActive, isFalse);
      expect(wrapped.onlyWhenOnline, isTrue);
      expect(wrapped.isProcessing, isTrue);
      expect(wrapped.nextRunAt?.toUtc(), DateTime.utc(2024, 4, 5, 6, 7, 8));
      expect(wrapped.lastRunAt?.toUtc(), DateTime.utc(2024, 4, 4, 6, 7, 8));
      expect(wrapped.tasks.single.action, 'command');
      expect(wrapped.tasks.single.payload, 'say hi');
      expect(wrapped.tasks.single.timeOffset, 30);
      expect(wrapped.tasks.single.sequence, 2);
      expect(wrapped.tasks.single.continueOnFailure, isTrue);

      final outer = ScheduleEntry.fromJson({
        'attributes': {'id': 2, 'name': 'Outer'},
        'relationships': {
          'tasks': {
            'data': [
              {
                'attributes': {'action': 'power', 'payload': 'restart'},
              },
            ],
          },
        },
      });
      expect(outer.tasks.single.action, 'power');

      final defaults = ScheduleTask.fromJson({});
      expect(defaults.action, 'task');
      expect(defaults.payload, '');
      expect(defaults.timeOffset, 0);
      expect(defaults.sequence, 0);
      expect(defaults.continueOnFailure, isFalse);
    });

    test('accepts a cron object from forks', () {
      final schedule = ScheduleEntry.fromJson({
        'attributes': {
          'id': 9,
          'name': 'Nested',
          'cron': {
            'minute': '*/5',
            'hour': '*',
            'day_of_month': '*',
            'month': '*',
            'day_of_week': '*',
          },
        },
      });
      expect(schedule.cron, '*/5 * * * *');
    });
  });

  group('AllocationEntry', () {
    test('address prefers an alias and hides an empty host', () {
      final alias = AllocationEntry.fromJson({
        'attributes': {
          'id': 1,
          'ip': '10.0.0.1',
          'alias': 'play.example.com',
          'port': 25565,
        },
      });
      expect(alias.address, 'play.example.com:25565');

      final noPort = AllocationEntry.fromJson({
        'attributes': {'id': 2, 'ip': '10.0.0.2', 'port': 0},
      });
      expect(noPort.address, '10.0.0.2');

      final empty = AllocationEntry.fromJson({
        'attributes': {'id': 3},
      });
      expect(empty.address, '—');
      expect(empty.isDefault, isFalse);
    });
  });

  group('ActivityEntry', () {
    test('reads description and actor from panel relationships', () {
      final entry = ActivityEntry.fromJson({
        'attributes': {
          'event': 'server:start',
          'ip_address': '10.0.0.1',
          'timestamp': '2024-05-06T07:08:09Z',
          'relationships': {
            'actor': {
              'attributes': {'username': 'alice', 'email': 'alice@example.com'},
            },
          },
        },
      });

      expect(entry.event, 'server:start');
      expect(entry.description, '');
      expect(entry.actor, 'alice');
      expect(entry.ip, '10.0.0.1');
      expect(entry.at?.toUtc(), DateTime.utc(2024, 5, 6, 7, 8, 9));
    });

    test('falls back to properties description and actor email', () {
      final entry = ActivityEntry.fromJson({
        'attributes': {
          'properties': {'description': 'Started the server'},
          'relationships': {
            'actor': {
              'attributes': {'email': 'bob@example.com'},
            },
          },
        },
      });

      expect(entry.event, 'activity');
      expect(entry.description, 'Started the server');
      expect(entry.actor, 'bob@example.com');
    });

    test('prefers the description field over properties', () {
      final entry = ActivityEntry.fromJson({
        'attributes': {
          'description': 'Explicit description',
          'properties': {'description': 'Fallback description'},
        },
      });
      expect(entry.description, 'Explicit description');
    });
  });

  group('StartupConfig', () {
    test('parses variables, command and docker images', () {
      final config = StartupConfig.fromJson({
        'data': [
          {
            'attributes': {
              'name': 'Server jar',
              'env_variable': 'SERVER_JARFILE',
              'description': 'The jar to run',
              'default_value': 'server.jar',
              'server_value': 'paper.jar',
              'is_editable': false,
            },
          },
          {
            'attributes': {'env_variable': 'MEMORY', 'is_editable': true},
          },
        ],
        'meta': {
          'startup_command': 'java -jar {{SERVER_JARFILE}}',
          'docker_images': {'Java 21': 'eclipse-temurin:21', 'Java 17': null},
        },
      });

      expect(config.variables, hasLength(2));
      expect(config.variables.first.name, 'Server jar');
      expect(config.variables.first.envVariable, 'SERVER_JARFILE');
      expect(config.variables.first.description, 'The jar to run');
      expect(config.variables.first.defaultValue, 'server.jar');
      expect(config.variables.first.serverValue, 'paper.jar');
      expect(config.variables.first.isEditable, isFalse);
      expect(config.variables.last.name, 'MEMORY');
      expect(config.variables.last.isEditable, isTrue);
      expect(config.startupCommand, 'java -jar {{SERVER_JARFILE}}');
      expect(config.dockerImages, {
        'Java 21': 'eclipse-temurin:21',
        'Java 17': '',
      });
    });

    test('uses raw_startup_command and tolerates missing meta', () {
      final raw = StartupConfig.fromJson({
        'meta': {'raw_startup_command': 'bash start.sh'},
      });
      expect(raw.startupCommand, 'bash start.sh');
      expect(raw.variables, isEmpty);
      expect(raw.dockerImages, isEmpty);

      expect(StartupConfig.fromJson({}).startupCommand, '');
      expect(
        const StartupVariable(name: 'x', envVariable: 'X').isEditable,
        isTrue,
      );
    });
  });
}
