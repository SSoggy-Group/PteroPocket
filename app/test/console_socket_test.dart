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
}
