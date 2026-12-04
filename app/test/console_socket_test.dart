import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:pteropocket/api.dart';
import 'package:pteropocket/console_socket.dart';
import 'package:pteropocket/models.dart';

class _FakeApi extends PteroApi {
  _FakeApi(super.account, this.socketUrl, this.token);

  final String socketUrl;
  final String token;

  @override
  Future<Map<String, dynamic>> websocketCredentials(String uuid) async {
    return {'socket': socketUrl, 'token': token};
  }

  @override
  bool can(String uuid, String permission) => true;
}

class _CredentialApi extends PteroApi {
  _CredentialApi(super.account, this.credentials);

  final List<Map<String, dynamic>> credentials;
  bool allowed = true;
  int credentialCalls = 0;

  @override
  Future<Map<String, dynamic>> websocketCredentials(String uuid) async {
    final index = credentialCalls < credentials.length
        ? credentialCalls
        : credentials.length - 1;
    credentialCalls++;
    return credentials[index];
  }

  @override
  bool can(String uuid, String permission) => allowed;

  @override
  void close() {}
}

const _panelAccount = Account(
  id: 'test',
  label: 'Test panel',
  baseUrl: 'https://panel.example.com',
  apiKey: 'not-a-real-key',
);

Future<void> _waitFor(
  bool Function() condition, {
  Duration timeout = const Duration(seconds: 5),
}) async {
  final deadline = DateTime.now().add(timeout);
  while (!condition()) {
    if (DateTime.now().isAfter(deadline)) {
      fail('Timed out waiting for the console condition');
    }
    await Future<void>.delayed(const Duration(milliseconds: 20));
  }
}

void main() {
  test('console sends Origin, authenticates and receives logs', () async {
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    final origin = Completer<String?>();
    final messages = <String>[];

    server.listen((request) async {
      if (!origin.isCompleted) {
        origin.complete(request.headers.value('origin'));
      }
      final socket = await WebSocketTransformer.upgrade(request);
      socket.listen((raw) {
        messages.add('$raw');
        final message = jsonDecode('$raw') as Map<String, dynamic>;
        switch (message['event']) {
          case 'auth':
            socket.add(jsonEncode({'event': 'auth success', 'args': []}));
          case 'send logs':
            socket.add(
              jsonEncode({
                'event': 'console output',
                'args': ['[Server] hello from the mock node'],
              }),
            );
          case 'send stats':
            socket.add(
              jsonEncode({
                'event': 'stats',
                'args': [
                  jsonEncode({
                    'state': 'running',
                    'cpu_absolute': 1.5,
                    'memory_bytes': 1024,
                    'disk_bytes': 2048,
                  }),
                ],
              }),
            );
        }
      });
    });

    const account = Account(
      id: 'test',
      label: 'Test panel',
      baseUrl: 'https://panel.example.com',
      apiKey: 'not-a-real-key',
    );
    final api = _FakeApi(
      account,
      'ws://127.0.0.1:${server.port}/ws',
      'test-token',
    );
    final console = ConsoleSocket(api: api, serverUuid: 'server-uuid');

    await console.connect();
    await Future<void>.delayed(const Duration(milliseconds: 400));

    expect(await origin.future, 'https://panel.example.com');
    expect(
      messages.any((message) => message.contains('"event":"auth"')),
      isTrue,
    );
    expect(console.connected, isTrue);
    expect(
      console.lines.any(
        (line) => line.text.contains('hello from the mock node'),
      ),
      isTrue,
    );
    expect(console.liveStats?.state, 'running');
    expect(console.liveStats?.cpuPercent, 1.5);

    console.dispose();
    await server.close(force: true);
  });

  test('console refuses to connect without the websocket permission', () async {
    final api = _CredentialApi(_panelAccount, [
      {'socket': 'not a url', 'token': 'token'},
    ])..allowed = false;
    final console = ConsoleSocket(api: api, serverUuid: 'server-uuid');

    await console.connect();

    expect(console.connected, isFalse);
    expect(console.error, contains('websocket.connect'));
    expect(console.diagnostic, contains('meta.user_permissions'));
    expect(api.credentialCalls, 0);

    // A denied key can be fixed in the panel; the next attempt must be able
    // to run instead of being stuck in the opening state.
    api.allowed = true;
    await console.connect();
    expect(api.credentialCalls, 1);
    expect(console.error, 'The node websocket URL is not valid.');

    console.dispose();
  });

  test('missing websocket credentials fail with a useful error', () async {
    final api = _CredentialApi(_panelAccount, [<String, dynamic>{}]);
    final console = ConsoleSocket(api: api, serverUuid: 'server-uuid');

    await console.connect();

    expect(console.connected, isFalse);
    expect(console.error, 'The panel did not return websocket credentials.');

    console.dispose();
  });

  test(
    'console handles logs, players, status, stats and token refresh',
    () async {
      final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
      final authTokens = <String>[];
      final commands = <List<dynamic>>[];

      server.listen((request) async {
        final socket = await WebSocketTransformer.upgrade(request);
        socket.listen((raw) {
          final message = jsonDecode('$raw') as Map<String, dynamic>;
          final event = message['event'];
          final args = message['args'] as List<dynamic>? ?? <dynamic>[];
          if (event == 'auth') {
            final token = '${args.first}';
            authTokens.add(token);
            socket.add(jsonEncode({'event': 'auth success', 'args': []}));
            if (authTokens.length == 1) {
              socket.add(
                jsonEncode({
                  'event': 'console output',
                  'args': ['\x1B[32mServer started\x1B[0m\r\n'],
                }),
              );
              socket.add(
                jsonEncode({
                  'event': 'console output',
                  'args': ['Steve joined the game'],
                }),
              );
              socket.add(
                jsonEncode({
                  'event': 'console output',
                  'args': ['Steve left the game'],
                }),
              );
              socket.add(
                jsonEncode({
                  'event': 'status',
                  'args': ['running'],
                }),
              );
              socket.add(
                jsonEncode({
                  'event': 'stats',
                  'args': [
                    jsonEncode({
                      'state': 'running',
                      'cpu_absolute': 3.5,
                      'memory_bytes': 1024,
                      'network': {'rx_bytes': 7, 'tx_bytes': 8},
                    }),
                  ],
                }),
              );
              socket.add(jsonEncode({'event': 'token expiring', 'args': []}));
            }
          } else if (event == 'send command') {
            commands.add(args);
          }
        });
      });

      final api = _CredentialApi(_panelAccount, [
        {'socket': 'ws://127.0.0.1:${server.port}/ws', 'token': 'token-1'},
        {'socket': 'ws://127.0.0.1:${server.port}/ws', 'token': 'token-2'},
      ]);
      final console = ConsoleSocket(api: api, serverUuid: 'server-uuid');

      await console.connect();
      await _waitFor(() => authTokens.length >= 2);
      await _waitFor(
        () => console.lines.any((line) => line.text == 'Server started'),
      );
      await _waitFor(() => console.liveStats?.cpuPercent == 3.5);

      expect(authTokens, ['token-1', 'token-2']);
      expect(console.connected, isTrue);
      expect(console.serverState, 'running');
      expect(console.onlinePlayers, isEmpty);
      expect(console.liveStats?.rxBytes, 7);
      expect(console.liveStats?.txBytes, 8);
      expect(
        console.lines.any(
          (line) =>
              line.text == 'server marked as running' &&
              line.kind == ConsoleKind.system,
        ),
        isTrue,
      );

      console.sendCommand('  say hi  ');
      expect(console.lines.last.text, '> say hi');
      await _waitFor(() => commands.isNotEmpty);
      expect(commands.single, ['say hi']);

      console.sendCommand('   ');
      expect(commands, hasLength(1));

      console.dispose();
      await server.close(force: true);
    },
  );

  test('a 4409 close marks the server as suspended', () async {
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    server.listen((request) async {
      final socket = await WebSocketTransformer.upgrade(request);
      socket.listen((raw) {
        final message = jsonDecode('$raw') as Map<String, dynamic>;
        if (message['event'] == 'auth') {
          socket.close(4409, 'suspended');
        }
      });
    });

    final api = _CredentialApi(_panelAccount, [
      {'socket': 'ws://127.0.0.1:${server.port}/ws', 'token': 'token'},
    ]);
    final console = ConsoleSocket(api: api, serverUuid: 'server-uuid');

    await console.connect();
    await _waitFor(() => console.error == 'Server is suspended.');

    expect(console.connected, isFalse);
    expect(console.error, 'Server is suspended.');

    console.dispose();
    await server.close(force: true);
  });
}
