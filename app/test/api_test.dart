import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:pteropocket/api.dart';
import 'package:pteropocket/models.dart';

const _account = Account(
  id: 'account-1',
  label: 'Test panel',
  baseUrl: 'https://panel.example.com',
  apiKey: 'ptlc_secret_key',
);

http.Response _json(
  Object? body, {
  int status = 200,
  http.BaseRequest? request,
}) {
  return http.Response(
    body == null ? '' : jsonEncode(body),
    status,
    headers: {'content-type': 'application/json'},
    request: request,
  );
}

Map<String, dynamic> _serverRow(String uuid, {String name = 'Server'}) => {
  'object': 'server',
  'attributes': {
    'uuid': uuid,
    'identifier': uuid,
    'name': name,
    'status': 'offline',
  },
};

Map<String, dynamic> _baseServer(
  String uuid, {
  String name = 'Server',
  Map<String, dynamic>? meta,
}) => {..._serverRow(uuid, name: name), 'meta': ?meta};

Map<String, dynamic> _resources({
  String state = 'running',
  int cpu = 12,
  int memory = 2048,
}) => {
  'attributes': {
    'current_state': state,
    'is_suspended': false,
    'resources': {
      'memory_bytes': memory,
      'memory_limit_bytes': 4096,
      'disk_bytes': 4096,
      'network_rx_bytes': 100,
      'network_tx_bytes': 200,
      'uptime': 60000,
      'cpu_absolute': cpu,
    },
  },
};

Map<String, dynamic> jsonBody(http.Request request) =>
    jsonDecode(request.body) as Map<String, dynamic>;

Future<ApiException> _failureFrom(http.Response response) async {
  final api = PteroApi(_account, client: MockClient((_) async => response));
  try {
    await api.clientAccount();
    fail('expected an ApiException');
  } on ApiException catch (failure) {
    return failure;
  } finally {
    api.close();
  }
}

void main() {
  group('requests', () {
    test(
      'sends the client key and parses account and version responses',
      () async {
        final requests = <http.Request>[];
        final api = PteroApi(
          _account,
          client: MockClient((request) async {
            requests.add(request);
            if (request.url.path.endsWith('/version')) {
              return _json({'version': '1.11.11'});
            }
            return _json({
              'object': 'user',
              'attributes': {'id': 1, 'username': 'owner'},
            });
          }),
        );

        final account = await api.clientAccount();
        expect(account['object'], 'user');
        expect(await api.panelVersion(), '1.11.11');

        expect(requests.map((request) => request.url.toString()), [
          'https://panel.example.com/api/client/account',
          'https://panel.example.com/api/client/version',
        ]);
        for (final request in requests) {
          expect(request.headers['authorization'], 'Bearer ptlc_secret_key');
          expect(request.headers['accept'], 'application/json');
          expect(request.headers['user-agent'], 'Pteropocket/1.0');
        }
        api.close();
      },
    );

    test('empty success bodies parse to empty values', () async {
      final api = PteroApi(
        _account,
        client: MockClient((_) async => http.Response('', 204)),
      );

      expect(await api.clientAccount(), isEmpty);
      expect(await api.panelVersion(), '');
      api.close();
    });

    test('server list uses /api/client and follows pagination', () async {
      final requests = <http.Request>[];
      final api = PteroApi(
        _account,
        client: MockClient((request) async {
          requests.add(request);
          final page = request.url.queryParameters['page'];
          if (page == '1') {
            return _json({
              'data': [_serverRow('a', name: 'Alpha')],
              'meta': {
                'pagination': {'current_page': 1, 'last_page': 2},
              },
            });
          }
          return _json({
            'data': [_serverRow('b', name: 'Beta')],
            'meta': {
              'pagination': {'current_page': 2, 'last_page': 2},
            },
          });
        }),
      );

      final servers = await api.servers();

      expect(servers.map((server) => server.name), ['Alpha', 'Beta']);
      expect(
        requests.map((request) => request.url.path),
        everyElement('/api/client'),
      );
      expect(requests.map((request) => request.url.queryParameters['page']), [
        '1',
        '2',
      ]);
      api.close();
    });

    test('activity honours the maxPages safety limit', () async {
      final pages = <String?>[];
      final api = PteroApi(
        _account,
        client: MockClient((request) async {
          if (request.url.path == '/api/client/servers/uuid') {
            return _json(_baseServer('uuid'));
          }
          pages.add(request.url.queryParameters['page']);
          return _json({
            'data': [
              {
                'attributes': {
                  'event': 'activity',
                  'timestamp': '2024-01-01T00:00:00Z',
                },
              },
            ],
            'meta': {
              'pagination': {'last_page': 99},
            },
          });
        }),
      );

      final rows = await api.activity('uuid', maxPages: 2);

      expect(rows, hasLength(2));
      expect(pages, ['1', '2']);
      api.close();
    });
  });

  group('server routing', () {
    test(
      'daemonType prefixes routes and the resolved base is cached',
      () async {
        final paths = <String>[];
        final api = PteroApi(
          _account,
          client: MockClient((request) async {
            final path = request.url.path;
            paths.add(path);
            if (path == '/api/client/servers/uuid') {
              return _json({
                ..._baseServer(
                  'uuid',
                  name: 'Base payload',
                  meta: {'daemonType': 'hydrodactyl'},
                ),
              });
            }
            if (path == '/api/client/servers/hydrodactyl/uuid') {
              return _json({
                'attributes': {
                  'uuid': 'uuid',
                  'name': 'Hydro server',
                  'limits': {'memory': 2048, 'disk': 5120, 'cpu': 150},
                  'sftp_details': {
                    'ip': 'sftp.example.com',
                    'port': 2022,
                    'username': 'ptero',
                  },
                  'relationships': {
                    'allocations': {
                      'data': [
                        {
                          'attributes': {
                            'ip': '10.0.0.1',
                            'alias': 'play.example.com',
                            'port': 25565,
                            'is_default': true,
                          },
                        },
                      ],
                    },
                  },
                },
              });
            }
            if (path.endsWith('/resources')) {
              return _json(_resources());
            }
            return _json({
              'errors': [
                {'detail': 'unexpected $path'},
              ],
            }, status: 404);
          }),
        );

        final details = await api.serverDetails('uuid');
        expect(details.memoryLimitMb, 2048);
        expect(details.sftpAddress, 'sftp.example.com:2022');
        expect(details.primaryAddress, 'play.example.com:25565');

        final stats = await api.resources('uuid');
        expect(stats.state, 'running');
        expect(stats.cpuPercent, 12);

        expect(paths, [
          '/api/client/servers/uuid',
          '/api/client/servers/hydrodactyl/uuid',
          '/api/client/servers/hydrodactyl/uuid/resources',
        ]);
        api.close();
      },
    );

    test('a 404 falls back to the wings-prefixed routes', () async {
      final paths = <String>[];
      final api = PteroApi(
        _account,
        client: MockClient((request) async {
          final path = request.url.path;
          paths.add(path);
          if (path == '/api/client/servers/uuid') {
            return _json({
              'errors': [
                {'detail': 'Not Found'},
              ],
            }, status: 404);
          }
          if (path == '/api/client/servers/wings/uuid') {
            return _json(_baseServer('uuid', name: 'Wings server'));
          }
          if (path.endsWith('/resources')) {
            return _json(_resources(state: 'starting'));
          }
          return _json({
            'errors': [
              {'detail': 'unexpected $path'},
            ],
          }, status: 404);
        }),
      );

      final details = await api.serverDetails('uuid');
      expect(details.primaryAddress, isNull);

      final stats = await api.resources('uuid');
      expect(stats.state, 'starting');

      expect(paths, [
        '/api/client/servers/uuid',
        '/api/client/servers/wings/uuid',
        '/api/client/servers/wings/uuid/resources',
      ]);
      api.close();
    });

    test('a daemon detail failure keeps the base server payload', () async {
      final api = PteroApi(
        _account,
        client: MockClient((request) async {
          final path = request.url.path;
          if (path == '/api/client/servers/uuid') {
            return _json({
              'attributes': {
                'uuid': 'uuid',
                'name': 'Base survives',
                'limits': {'memory': 1024},
              },
              'meta': {'daemonType': 'hydrodactyl'},
            });
          }
          if (path == '/api/client/servers/hydrodactyl/uuid') {
            return _json({
              'errors': [
                {'detail': 'Daemon offline'},
              ],
            }, status: 500);
          }
          if (path.endsWith('/resources')) {
            return _json(_resources());
          }
          return _json({
            'errors': [
              {'detail': 'unexpected $path'},
            ],
          }, status: 404);
        }),
      );

      final details = await api.serverDetails('uuid');

      expect(details.memoryLimitMb, 1024);
      expect((await api.resources('uuid')).state, 'running');
      api.close();
    });

    test(
      'permissions are permissive when meta is missing and strict when present',
      () async {
        final api = PteroApi(
          _account,
          client: MockClient((request) async {
            final uuid = request.url.pathSegments.last;
            final meta = switch (uuid) {
              'limited' => {
                'user_permissions': ['websocket.connect'],
                'is_server_owner': false,
              },
              'owner' => {'is_server_owner': true},
              'wildcard' => {
                'user_permissions': ['*'],
                'is_server_owner': false,
              },
              _ => <String, dynamic>{},
            };
            return _json(_baseServer(uuid, meta: meta));
          }),
        );

        await api.serverDetails('limited');
        expect(api.isOwner('limited'), isFalse);
        expect(api.can('limited', 'websocket.connect'), isTrue);
        expect(api.can('limited', 'control.stop'), isFalse);

        await api.serverDetails('owner');
        expect(api.isOwner('owner'), isTrue);
        expect(api.can('owner', 'control.stop'), isTrue);

        await api.serverDetails('wildcard');
        expect(api.can('wildcard', 'control.stop'), isTrue);

        await api.serverDetails('open');
        expect(api.can('open', 'control.stop'), isTrue);
        api.close();
      },
    );

    test('websocket credentials unwrap the data envelope', () async {
      final api = PteroApi(
        _account,
        client: MockClient((request) async {
          if (request.url.path == '/api/client/servers/uuid') {
            return _json(_baseServer('uuid'));
          }
          if (request.url.path.endsWith('/websocket')) {
            return _json({
              'data': {
                'socket': 'wss://node.example.com:8080/ws',
                'token': 'signed-token',
              },
            });
          }
          return _json({
            'errors': [
              {'detail': 'unexpected ${request.url.path}'},
            ],
          }, status: 404);
        }),
      );

      final credentials = await api.websocketCredentials('uuid');

      expect(credentials, {
        'socket': 'wss://node.example.com:8080/ws',
        'token': 'signed-token',
      });
      api.close();
    });
  });

  group('errors', () {
    test('rejected keys and redirects explain what to fix', () async {
      var failure = await _failureFrom(_json({}, status: 401));
      expect(failure.status, 401);
      expect(failure.message, contains('API key was rejected'));

      final redirected = http.Response(
        jsonEncode({}),
        401,
        headers: {'content-type': 'application/json'},
        request: http.Request(
          'GET',
          Uri.parse('https://other.example.com/api/client/account'),
        ),
      );
      failure = await _failureFrom(redirected);
      expect(failure.status, 401);
      expect(failure.message, contains('https://other.example.com'));
      expect(failure.message, contains('Use that address instead'));
    });

    test('status codes map to useful messages', () async {
      expect(
        (await _failureFrom(_json({}, status: 403))).message,
        'Your panel account is not allowed to do that.',
      );
      expect(
        (await _failureFrom(_json({}, status: 404))).message,
        'The panel could not find that resource.',
      );
      expect(
        (await _failureFrom(_json({}, status: 422))).message,
        'The panel rejected that request.',
      );
      expect(
        (await _failureFrom(_json({}, status: 429))).message,
        'Rate limited by the panel. Try again in a moment.',
      );
      expect(
        (await _failureFrom(_json({}, status: 500))).message,
        'The panel hit a server error (HTTP 500).',
      );
      expect(
        (await _failureFrom(_json({}, status: 418))).message,
        'Request failed (HTTP 418).',
      );
      expect(
        (await _failureFrom(http.Response('not json', 503))).message,
        'The panel hit a server error (HTTP 503).',
      );
    });

    test('fractal error details win over the generic status message', () async {
      final failure = await _failureFrom(
        _json({
          'errors': [
            {'detail': 'The name has already been taken.'},
          ],
        }, status: 422),
      );

      expect(failure.status, 422);
      expect(failure.message, 'The name has already been taken.');
    });
  });

  group('files', () {
    test(
      'listFiles sorts folders first and ignores pagination metadata',
      () async {
        final requests = <http.Request>[];
        final api = PteroApi(
          _account,
          client: MockClient((request) async {
            requests.add(request);
            if (request.url.path == '/api/client/servers/uuid') {
              return _json(_baseServer('uuid'));
            }
            if (request.url.path.endsWith('/files/list')) {
              return _json({
                'data': [
                  {
                    'attributes': {'name': 'b.txt', 'is_file': true, 'size': 3},
                  },
                  {
                    'attributes': {'name': 'Zeta', 'is_file': false, 'size': 0},
                  },
                  {
                    'attributes': {'name': 'A.txt', 'is_file': true, 'size': 1},
                  },
                ],
                'meta': {
                  'pagination': {'last_page': 9},
                },
              });
            }
            return _json({
              'errors': [
                {'detail': 'unexpected'},
              ],
            }, status: 404);
          }),
        );

        final entries = await api.listFiles('uuid', '/plugins');

        expect(entries.map((entry) => entry.name), ['Zeta', 'A.txt', 'b.txt']);
        expect(requests.last.url.queryParameters, {'directory': '/plugins'});
        api.close();
      },
    );

    test('file contents stay raw and writes send plain text', () async {
      final requests = <http.Request>[];
      final api = PteroApi(
        _account,
        client: MockClient((request) async {
          requests.add(request);
          if (request.url.path == '/api/client/servers/uuid') {
            return _json(_baseServer('uuid'));
          }
          if (request.url.path.endsWith('/files/contents')) {
            return http.Response('line one\nline two', 200);
          }
          if (request.url.path.endsWith('/files/write')) {
            return http.Response('', 204);
          }
          return _json({
            'errors': [
              {'detail': 'unexpected'},
            ],
          }, status: 404);
        }),
      );

      final contents = await api.fileContents('uuid', '/server.properties');
      expect(contents, 'line one\nline two');
      expect(requests.last.url.queryParameters['file'], '/server.properties');

      await api.writeFile('uuid', '/server.properties', 'motd=hi\n');
      final write = requests.last;
      expect(write.method, 'POST');
      expect(write.body, 'motd=hi\n');
      expect(write.headers['content-type'], startsWith('text/plain'));
      expect(write.url.queryParameters['file'], '/server.properties');
      api.close();
    });

    test('uploads go to the signed node URL without the panel key', () async {
      final nodeRequests = <http.Request>[];
      final api = PteroApi(
        _account,
        client: MockClient((request) async {
          if (request.url.host == 'node.example.com') {
            nodeRequests.add(request);
            return http.Response('', 201);
          }
          if (request.url.path == '/api/client/servers/uuid') {
            return _json(_baseServer('uuid'));
          }
          if (request.url.path.endsWith('/files/upload')) {
            return _json({
              'attributes': {
                'url': 'https://node.example.com/upload?token=abc123',
              },
            });
          }
          return _json({
            'errors': [
              {'detail': 'unexpected'},
            ],
          }, status: 404);
        }),
      );

      await api.uploadFile(
        'uuid',
        '/plugins',
        'Essentials.jar',
        utf8.encode('jar bytes'),
      );

      expect(nodeRequests, hasLength(1));
      final upload = nodeRequests.single;
      expect(upload.method, 'POST');
      expect(upload.url.path, '/upload');
      expect(upload.url.queryParameters, {
        'token': 'abc123',
        'directory': '/plugins',
      });
      expect(upload.headers.containsKey('authorization'), isFalse);
      expect(upload.headers['content-type'], startsWith('multipart/form-data'));
      expect(upload.body, contains('Essentials.jar'));
      expect(upload.body, contains('jar bytes'));
      api.close();
    });

    test('invalid and failed uploads surface ApiExceptions', () async {
      Future<ApiException> uploadFailure(
        Future<http.Response> Function(http.Request request) handler,
      ) async {
        final api = PteroApi(
          _account,
          client: MockClient((request) async {
            if (request.url.path == '/api/client/servers/uuid') {
              return _json(_baseServer('uuid'));
            }
            return handler(request);
          }),
        );
        try {
          await api.uploadFile('uuid', '/', 'a.txt', [1]);
          fail('expected an ApiException');
        } on ApiException catch (failure) {
          return failure;
        } finally {
          api.close();
        }
      }

      var failure = await uploadFailure(
        (_) async => _json({
          'attributes': {'url': 'not a url'},
        }),
      );
      expect(failure.message, 'The panel did not return a valid upload URL.');

      failure = await uploadFailure((request) async {
        if (request.url.host == 'node.example.com') {
          return http.Response('too large', 413);
        }
        return _json({
          'attributes': {'url': 'https://node.example.com/upload'},
        });
      });
      expect(failure.status, 413);
      expect(failure.message, 'Upload failed (HTTP 413).');

      failure = await uploadFailure((request) async {
        if (request.url.host == 'node.example.com') {
          throw http.ClientException('connection reset');
        }
        return _json({
          'attributes': {'url': 'https://node.example.com/upload'},
        });
      });
      expect(failure.message, 'Upload failed: connection reset');
    });
  });

  group('request bodies', () {
    test(
      'power, rename and backup calls encode the expected payloads',
      () async {
        final requests = <http.Request>[];
        final api = PteroApi(
          _account,
          client: MockClient((request) async {
            requests.add(request);
            if (request.url.path == '/api/client/servers/uuid') {
              return _json(_baseServer('uuid'));
            }
            return _json({});
          }),
        );

        await api.power('uuid', 'restart');
        expect(requests.last.url.path, '/api/client/servers/uuid/power');
        expect(requests.last.method, 'POST');
        expect(requests.last.headers['content-type'], 'application/json');
        expect(jsonBody(requests.last), {'signal': 'restart'});

        await api.renameServer('uuid', name: 'New name', description: 'Notes');
        expect(
          requests.last.url.path,
          '/api/client/servers/uuid/settings/rename',
        );
        expect(jsonBody(requests.last), {
          'name': 'New name',
          'description': 'Notes',
        });

        await api.renameServer('uuid', name: 'Only name');
        expect(jsonBody(requests.last), {'name': 'Only name'});

        await api.createBackup('uuid', name: '  nightly  ', locked: true);
        expect(requests.last.url.path, '/api/client/servers/uuid/backups');
        expect(jsonBody(requests.last), {'name': 'nightly', 'is_locked': true});

        await api.createBackup('uuid');
        expect(jsonBody(requests.last), {'is_locked': false});

        await api.updateStartupVariable('uuid', 'JAVA_VERSION', '21');
        expect(
          requests.last.url.path,
          '/api/client/servers/uuid/startup/variable',
        );
        expect(requests.last.method, 'PUT');
        expect(jsonBody(requests.last), {'key': 'JAVA_VERSION', 'value': '21'});
        api.close();
      },
    );
  });
}
